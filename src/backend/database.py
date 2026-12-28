import json
import logging
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Any, ClassVar

from src.utils.logger import sanitize_for_log

logger = logging.getLogger(__name__)


class HistoryDatabase:
    """
    Manages a SQLite database to store and retrieve analysis history.
    """

    # Both DiscoveryCoordinator and AnalysisCoordinator construct their own
    # HistoryDatabase() per job rather than sharing api.py's module-level
    # instance, so under concurrent job submissions this constructor runs
    # once per in-flight job. Retrying the CREATE TABLE/ALTER TABLE
    # migration every single time - each needing its own SQLite write lock
    # - measurably serializes concurrent job startup once run_history.db
    # has grown large (found via a real concurrency test hitting a ~170MB
    # dev database: a handful of concurrent job submissions took minutes
    # instead of seconds). Once a given db_path has been migrated in this
    # process, every later HistoryDatabase() for that same path can skip
    # straight through without re-running the migration attempt.
    _migrated_db_paths: ClassVar[set] = set()

    def __init__(self, db_path: str = "run_history.db"):
        """
        Initialize the database connection.

        Args:
            db_path: Path to the SQLite database file
        """
        self.db_path = db_path
        if db_path not in HistoryDatabase._migrated_db_paths:
            self._init_db()
            HistoryDatabase._migrated_db_paths.add(db_path)

    def _init_db(self):
        """Create the runs table if it doesn't exist."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS runs (
                        id TEXT PRIMARY KEY,
                        timestamp TEXT NOT NULL,
                        name TEXT,
                        pdb_ids TEXT NOT NULL,
                        status TEXT,
                        result_path TEXT,
                        metadata TEXT,
                        session_id TEXT
                    )
                """)
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS pdb_cache (
                        id TEXT PRIMARY KEY,
                        path TEXT NOT NULL,
                        size_bytes INTEGER NOT NULL,
                        last_accessed TEXT NOT NULL
                    )
                """)
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS annotation_cache (
                        cache_key TEXT PRIMARY KEY,
                        service TEXT NOT NULL,
                        payload TEXT NOT NULL,
                        cached_at TEXT NOT NULL
                    )
                """)
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS run_results_blobs (
                        run_id TEXT PRIMARY KEY,
                        results_json TEXT NOT NULL
                    )
                """)
                # Migration: add session_id and pinned columns if missing (existing DBs)
                for col_sql in (
                    "ALTER TABLE runs ADD COLUMN session_id TEXT",
                    "ALTER TABLE runs ADD COLUMN pinned INTEGER DEFAULT 0",
                ):
                    try:
                        cursor.execute(col_sql)
                    except sqlite3.OperationalError:
                        pass  # Column already exists
                conn.commit()
        except Exception:
            logger.exception("Failed to initialize database")

    def save_run(
        self,
        run_id: str,
        name: str,
        pdb_ids: list[str],
        result_path: Path,
        status: str = "completed",
        metadata: dict | None = None,
        session_id: str | None = None,
    ) -> bool:
        """
        Save a new run to the database.

        Args:
            run_id: Unique identifier for the run
            name: Human-readable name (e.g., "GPCR Analysis")
            pdb_ids: List of PDB IDs analyzed
            result_path: Path to the results directory
            status: Status of the run (completed, failed)
            metadata: Additional JSON serializable metadata
            session_id: Session ID for multi-user isolation

        Returns:
            True if successful, False otherwise
        """
        try:
            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            pdb_ids_json = json.dumps(pdb_ids)
            slim_meta = dict(metadata or {})
            results_payload = slim_meta.pop("results", None)
            if (
                isinstance(results_payload, dict)
                and "stats" in results_payload
                and "stats" not in slim_meta
            ):
                slim_meta["stats"] = results_payload["stats"]
            metadata_json = json.dumps(slim_meta)

            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT pinned FROM runs WHERE id = ?", (run_id,))
                existing_row = cursor.fetchone()
                pinned_val = (
                    int(existing_row[0]) if existing_row and existing_row[0] else 0
                )

                cursor.execute(
                    """
                    INSERT OR REPLACE INTO runs (id, timestamp, name, pdb_ids, status, result_path, metadata, session_id, pinned)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                    (
                        run_id,
                        timestamp,
                        name,
                        pdb_ids_json,
                        status,
                        str(result_path),
                        metadata_json,
                        session_id,
                        pinned_val,
                    ),
                )
                if results_payload is not None:
                    cursor.execute(
                        """
                        INSERT OR REPLACE INTO run_results_blobs (run_id, results_json)
                        VALUES (?, ?)
                        """,
                        (run_id, json.dumps(results_payload)),
                    )
                conn.commit()

            logger.info(
                f"Saved run {sanitize_for_log(run_id)} to history "
                f"(session: {sanitize_for_log(session_id)})"
            )
            return True
        except Exception:
            logger.exception(f"Failed to save run {sanitize_for_log(run_id)}")
            return False

    def get_all_runs(
        self,
        limit: int | None = None,
        session_id: str | None = None,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        """
        Retrieve saved runs, sorted by timestamp (newest first).

        Args:
            limit: Maximum number of runs to return (None for all)
            session_id: If provided, only return runs for this session
            offset: Number of runs to skip (for pagination), ignored if limit is None

        Returns:
            List of run dictionaries
        """
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()

                if session_id:
                    query = "SELECT * FROM runs WHERE session_id = ? ORDER BY COALESCE(pinned, 0) DESC, timestamp DESC, rowid DESC"
                    params: tuple[Any, ...] = (session_id,)
                else:
                    query = "SELECT * FROM runs ORDER BY COALESCE(pinned, 0) DESC, timestamp DESC, rowid DESC"
                    params = ()

                if limit:
                    query += " LIMIT ? OFFSET ?"
                    params = params + (limit, offset)

                cursor.execute(query, params)
                rows = cursor.fetchall()

                return [self._hydrate_run_row(row) for row in rows]
        except Exception:
            logger.exception("Failed to retrieve runs")
            return []

    def count_runs(self, session_id: str | None = None) -> int:
        """
        Count total saved runs, optionally scoped to a session. Used for
        pagination metadata alongside get_all_runs.
        """
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                if session_id:
                    cursor.execute(
                        "SELECT COUNT(*) FROM runs WHERE session_id = ?",
                        (session_id,),
                    )
                else:
                    cursor.execute("SELECT COUNT(*) FROM runs")
                return cursor.fetchone()[0]
        except Exception:
            logger.exception("Failed to count runs")
            return 0

    def get_aggregate_stats(self, session_id: str | None = None) -> dict[str, Any]:
        """
        Compute dashboard-level totals across all runs: total run count and
        total proteins analyzed (summed pdb_ids length per run). Computed in
        Python over get_all_runs() rather than SQL, since pdb_ids is stored
        as a JSON string column and run volume here is personal-scale.
        """
        runs = self.get_all_runs(session_id=session_id)
        return {
            "total_runs": len(runs),
            "total_proteins_analyzed": sum(len(r["pdb_ids"]) for r in runs),
            "cache_size_mb": round(self.get_total_cache_size() / (1024 * 1024), 2),
        }

    @staticmethod
    def _hydrate_run_row(
        row: sqlite3.Row, results_json: str | None = None
    ) -> dict[str, Any]:
        run = dict(row)
        run.pop("results_json", None)
        run["pdb_ids"] = json.loads(run["pdb_ids"])
        run["pinned"] = bool(run.get("pinned"))
        meta = json.loads(run["metadata"]) if run.get("metadata") else {}
        if results_json is not None and "results" not in meta:
            meta["results"] = json.loads(results_json)
        run["metadata"] = meta
        return run

    def get_run(self, run_id: str) -> dict[str, Any] | None:
        """
        Retrieve a specific run by ID, re-attaching its heavy results blob
        from `run_results_blobs` when stored separately.
        """
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute(
                    """
                    SELECT r.*, b.results_json
                    FROM runs r
                    LEFT JOIN run_results_blobs b ON r.id = b.run_id
                    WHERE r.id = ?
                    """,
                    (run_id,),
                )
                row = cursor.fetchone()
                if row:
                    return self._hydrate_run_row(row, row["results_json"])
                return None
        except Exception:
            logger.exception(f"Failed to retrieve run {sanitize_for_log(run_id)}")
            return None

    def set_run_pinned(self, run_id: str, pinned: bool) -> bool:
        """Pin or unpin a saved run so important reference runs stay at the
        top of History lists."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE runs SET pinned = ? WHERE id = ?",
                    (1 if pinned else 0, run_id),
                )
                conn.commit()
                return cursor.rowcount > 0
        except Exception:
            logger.exception(
                f"Failed to update pinned flag for run {sanitize_for_log(run_id)}"
            )
            return False

    def update_run_notes(
        self,
        run_id: str,
        notes: str | None = None,
        tags: list[str] | None = None,
    ) -> bool:
        """
        Adds/updates a run's free-text notes and/or tags in its existing
        metadata JSON blob - no schema change needed, runs.metadata
        already stores arbitrary JSON (results, stats, etc.). Only the
        keys explicitly passed (not None) are touched; everything else
        already in metadata is preserved untouched. Pass notes="" to
        clear an existing note, or tags=[] to clear existing tags -
        that's different from passing None, which leaves the field alone.
        Returns False if run_id doesn't exist.
        """
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT metadata FROM runs WHERE id = ?", (run_id,))
                row = cursor.fetchone()
                if row is None:
                    return False

                metadata = json.loads(row["metadata"]) if row["metadata"] else {}
                if notes is not None:
                    metadata["notes"] = notes
                if tags is not None:
                    metadata["tags"] = tags

                cursor.execute(
                    "UPDATE runs SET metadata = ? WHERE id = ?",
                    (json.dumps(metadata), run_id),
                )
                conn.commit()
            return True
        except Exception:
            logger.exception(
                f"Failed to update notes for run {sanitize_for_log(run_id)}"
            )
            return False

    def delete_run(self, run_id: str) -> bool:
        """Delete a run and its detached results blob from the database."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "DELETE FROM run_results_blobs WHERE run_id = ?", (run_id,)
                )
                cursor.execute("DELETE FROM runs WHERE id = ?", (run_id,))
                conn.commit()
            return True
        except Exception:
            logger.exception(f"Failed to delete run {sanitize_for_log(run_id)}")
            return False

    def get_latest_run(self, session_id: str | None = None) -> dict[str, Any] | None:
        """
        Retrieve the most recent successful run.

        Args:
            session_id: If provided, only return runs for this session
        """
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()

                if session_id:
                    cursor.execute(
                        """
                        SELECT r.*, b.results_json
                        FROM runs r
                        LEFT JOIN run_results_blobs b ON r.id = b.run_id
                        WHERE r.status = 'completed' AND r.session_id = ?
                        ORDER BY r.timestamp DESC, r.rowid DESC LIMIT 1
                        """,
                        (session_id,),
                    )
                else:
                    cursor.execute("""
                        SELECT r.*, b.results_json
                        FROM runs r
                        LEFT JOIN run_results_blobs b ON r.id = b.run_id
                        WHERE r.status = 'completed'
                        ORDER BY r.timestamp DESC, r.rowid DESC LIMIT 1
                        """)

                row = cursor.fetchone()
                if row:
                    return self._hydrate_run_row(row, row["results_json"])
                return None
        except Exception:
            logger.exception("Failed to retrieve latest run")
            return None

    def clear_all_runs(self) -> bool:
        """Clear all runs and detached results blobs from the database."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute("DELETE FROM run_results_blobs")
                cursor.execute("DELETE FROM runs")
                conn.commit()
            return True
        except Exception:
            logger.exception("Failed to clear all runs")
            return False

    def clear_runs_for_session(self, session_id: str) -> bool:
        """Clear only the runs belonging to one session - unlike
        clear_all_runs (a global wipe, appropriate for a single-user
        deployment), a shared multi-user deployment's "clear my history"
        action must not delete every other user's runs too."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "DELETE FROM run_results_blobs WHERE run_id IN (SELECT id FROM runs WHERE session_id = ?)",
                    (session_id,),
                )
                cursor.execute("DELETE FROM runs WHERE session_id = ?", (session_id,))
                conn.commit()
            return True
        except Exception:
            logger.exception(
                f"Failed to clear runs for session {sanitize_for_log(session_id)}"
            )
            return False

    # -------------------------------------------------------------------------
    # CACHE MANAGEMENT METHODS
    # -------------------------------------------------------------------------

    def register_cache_item(self, item_id: str, path: str, size_bytes: int) -> bool:
        """Register or update a PDB file in the cache table."""
        try:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO pdb_cache (id, path, size_bytes, last_accessed)
                    VALUES (?, ?, ?, ?)
                """,
                    (item_id, path, size_bytes, now),
                )
                conn.commit()
            return True
        except Exception:
            logger.exception(f"Failed to register cache item {item_id}")
            return False

    def update_cache_access(self, item_id: str) -> bool:
        """Update the last accessed timestamp for a cache item."""
        try:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE pdb_cache SET last_accessed = ? WHERE id = ?",
                    (now, item_id),
                )
                conn.commit()
            return True
        except Exception:
            logger.exception(f"Failed to update cache access for {item_id}")
            return False

    def get_oldest_cache_items(self) -> list[dict[str, Any]]:
        """Retrieve cache items ordered by last accessed (oldest first)."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM pdb_cache ORDER BY last_accessed ASC")
                rows = cursor.fetchall()
                return [dict(row) for row in rows]
        except Exception:
            logger.exception("Failed to retrieve oldest cache items")
            return []

    def remove_cache_item(self, item_id: str) -> bool:
        """Remove an item from the cache database."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute("DELETE FROM pdb_cache WHERE id = ?", (item_id,))
                conn.commit()
            return True
        except Exception:
            logger.exception(f"Failed to remove cache item {item_id}")
            return False

    def get_total_cache_size(self) -> int:
        """Get the total size of all items in the cache (bytes)."""
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT SUM(size_bytes) FROM pdb_cache")
                result = cursor.fetchone()
                return result[0] if result and result[0] else 0
        except Exception:
            logger.exception("Failed to get total cache size")
            return 0

    def get_annotation_cache(
        self, cache_key: str, max_age_days: int = 30
    ) -> str | None:
        """
        Retrieve a cached annotation API response (raw JSON string) if
        present and not older than max_age_days. Used by AnnotationAggregator
        to avoid refetching InterPro/QuickGO/SIFTS/STRING/Reactome data for
        an accession/entry someone already looked up recently - this data
        changes rarely, so a multi-week TTL is appropriate.

        Returns None on a cache miss OR an expired entry (the caller is
        expected to refetch and call set_annotation_cache() either way).
        """
        try:
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT payload, cached_at FROM annotation_cache WHERE cache_key = ?",
                    (cache_key,),
                )
                row = cursor.fetchone()
                if not row:
                    return None
                payload, cached_at = row
                age_days = (
                    datetime.now() - datetime.strptime(cached_at, "%Y-%m-%d %H:%M:%S")
                ).total_seconds() / 86400
                if age_days > max_age_days:
                    return None
                return payload
        except Exception:
            logger.exception(
                f"Failed to read annotation cache for {sanitize_for_log(cache_key)}"
            )
            return None

    def set_annotation_cache(self, cache_key: str, service: str, payload: str) -> bool:
        """Stores a raw JSON string response under cache_key. `service` is
        purely descriptive (e.g. "interpro", "sifts") for debugging/cache
        inspection - lookups are always by cache_key alone."""
        try:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with sqlite3.connect(self.db_path, timeout=30) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO annotation_cache (cache_key, service, payload, cached_at)
                    VALUES (?, ?, ?, ?)
                """,
                    (cache_key, service, payload, now),
                )
                conn.commit()
            return True
        except Exception:
            logger.exception(
                f"Failed to write annotation cache for {sanitize_for_log(cache_key)}"
            )
            return False
