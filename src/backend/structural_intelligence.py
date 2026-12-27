"""
3D active-site structural motif search (RCSB Search API v2 `strucmotif`),
contextual open-access / landmark scientific literature discovery (Europe PMC),
and quantitative 54-tissue baseline mRNA expression profiling (GTEx Portal v2).

All three upstream services are public and keyless out of the box, and results
are cached in StructScope's SQLite annotation cache.
"""

import asyncio
import json
import re
from itertools import islice
from typing import Any

import httpx

from src.utils.logger import get_logger, sanitize_for_log

logger = get_logger()

RCSB_GRAPHQL_URL = "https://data.rcsb.org/graphql"
RCSB_SEARCH_V2_URL = "https://search.rcsb.org/rcsbsearch/v2/query"
EUROPE_PMC_SEARCH_URL = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
GTEX_V2_BASE_URL = "https://gtexportal.org/api/v2"
GTEX_DATASET_ID = "gtex_v10"
GTEX_GENCODE_VERSION = "v39"

_RCSB_INSTANCE_MAP_QUERY = """
query($id: String!) {
  entry(entry_id: $id) {
    polymer_entities {
      polymer_entity_instances {
        rcsb_polymer_entity_instance_container_identifiers {
          asym_id
          auth_asym_id
          auth_to_entity_poly_seq_mapping
        }
      }
    }
  }
}
"""

_RCSB_BATCH_SUMMARY_QUERY = """
query($ids: [String!]!) {
  entries(entry_ids: $ids) {
    rcsb_id
    struct { title }
    exptl { method }
    rcsb_entry_info { resolution_combined }
  }
}
"""


def _format_tissue_display_name(tissue_id: str) -> str:
    return tissue_id.replace("_", " ").replace(" - ", " · ").strip()


def _sanitize_bibtex_field(value: str | None) -> str:
    if not value:
        return ""
    cleaned = re.sub(r"[{}]", "", str(value))
    return re.sub(r"\s+", " ", cleaned).strip()


def build_article_bibtex(article: dict[str, Any]) -> str:
    """Formats a normalized Europe PMC article dict into a clean `@article`
    BibTeX citation record ready for manuscript `.bib` files."""
    first_author = re.split(r"[,;\s]+", article.get("authors") or "Author")[0]
    safe_author = re.sub(r"[^A-Za-z0-9]", "", first_author) or "StructScope"
    year = _sanitize_bibtex_field(str(article.get("year") or "2026"))
    ident = re.sub(
        r"[^A-Za-z0-9]",
        "",
        str(article.get("pmid") or article.get("pmcid") or "ref"),
    )
    cite_key = f"{safe_author}{year}{ident}"

    lines = [
        f"@article{{{cite_key},",
        f"  title = {{{_sanitize_bibtex_field(article.get('title'))}}},",
        f"  author = {{{_sanitize_bibtex_field(article.get('authors'))}}},",
        f"  journal = {{{_sanitize_bibtex_field(article.get('journal'))}}},",
        f"  year = {{{year}}},",
    ]
    if article.get("doi"):
        lines.append(f"  doi = {{{_sanitize_bibtex_field(article.get('doi'))}}},")
    if article.get("pmid"):
        lines.append(f"  pmid = {{{_sanitize_bibtex_field(article.get('pmid'))}}},")
    if article.get("url"):
        lines.append(f"  url = {{{article['url']}}},")
    lines.append("}")
    return "\n".join(lines)


def _resolve_article_url(raw: dict[str, Any]) -> str:
    doi = raw.get("doi")
    if doi:
        return f"https://doi.org/{doi}"
    pmcid = raw.get("pmcid")
    if pmcid:
        return f"https://europepmc.org/article/PMC/{pmcid}"
    pmid = raw.get("pmid")
    if pmid:
        return f"https://europepmc.org/article/MED/{pmid}"
    source = raw.get("source") or "EXT"
    ext_id = raw.get("id") or ""
    return f"https://europepmc.org/article/{source}/{ext_id}"


def _normalize_epmc_article(raw: dict[str, Any], bucket: str) -> dict[str, Any] | None:
    title = (raw.get("title") or "").strip().rstrip(".")
    if not title:
        return None
    source = str(raw.get("source") or "")
    is_preprint = source == "PPR" or raw.get("pubType") == "preprint"
    journal = (
        raw.get("journalTitle")
        or (raw.get("bookOrReportDetails") or {}).get("publisher")
        or ("Preprint Server" if is_preprint else "Scientific Literature")
    )
    article = {
        "id": str(raw.get("id") or raw.get("pmid") or title),
        "title": title,
        "authors": raw.get("authorString") or "Unknown authors",
        "journal": journal,
        "year": str(raw.get("pubYear") or ""),
        "cited_by_count": int(raw.get("citedByCount") or 0),
        "is_open_access": raw.get("isOpenAccess") == "Y",
        "is_preprint": is_preprint,
        "pmid": raw.get("pmid"),
        "pmcid": raw.get("pmcid"),
        "doi": raw.get("doi"),
        "category": bucket,
        "url": _resolve_article_url(raw),
    }
    article["bibtex"] = build_article_bibtex(article)
    return article


def _merge_deduplicated_articles(
    landmark: list[dict[str, Any]],
    recent: list[dict[str, Any]],
    max_results: int,
) -> list[dict[str, Any]]:
    seen_keys: set[str] = set()
    merged: list[dict[str, Any]] = []
    for raw, bucket in [
        *((r, "landmark") for r in landmark),
        *((r, "recent_oa") for r in recent),
    ]:
        if not isinstance(raw, dict):
            continue
        norm = _normalize_epmc_article(raw, bucket)
        if norm is None:
            continue
        dedupe_key = (norm.get("doi") or norm["id"]).lower()
        if dedupe_key in seen_keys:
            continue
        seen_keys.add(dedupe_key)
        merged.append(norm)
        if len(merged) >= max_results:
            break
    return merged


def _instance_matches_auth_chain(
    inst: dict[str, Any], target_auth_chain: str
) -> tuple[str, dict[str, int]] | None:
    ids = inst.get("rcsb_polymer_entity_instance_container_identifiers") or {}
    if ids.get("auth_asym_id") != target_auth_chain:
        return None
    asym_id = ids.get("asym_id")
    seq_map = ids.get("auth_to_entity_poly_seq_mapping") or []
    if not asym_id or not seq_map:
        return None
    lookup = {str(auth_val).strip(): idx + 1 for idx, auth_val in enumerate(seq_map)}
    return str(asym_id), lookup


def _extract_auth_to_label_map(
    gql_data: dict[str, Any], target_auth_chain: str
) -> tuple[str, dict[str, int]] | None:
    entry = (gql_data.get("data") or {}).get("entry") or {}
    for entity in entry.get("polymer_entities") or []:
        for inst in entity.get("polymer_entity_instances") or []:
            matched = _instance_matches_auth_chain(inst, target_auth_chain)
            if matched is not None:
                return matched
    return None


def _parse_batch_entry_metadata(gql_data: dict[str, Any]) -> dict[str, dict[str, Any]]:
    entries = (gql_data.get("data") or {}).get("entries") or []
    by_id: dict[str, dict[str, Any]] = {}
    for item in entries:
        if not isinstance(item, dict) or not item.get("rcsb_id"):
            continue
        exptl_list = item.get("exptl") or []
        first_exptl = next(iter(exptl_list), None)
        res_list = (item.get("rcsb_entry_info") or {}).get("resolution_combined") or []
        first_res = next(iter(res_list), None)
        by_id[str(item["rcsb_id"]).upper()] = {
            "title": (item.get("struct") or {}).get("title") or item["rcsb_id"],
            "method": (
                first_exptl.get("method") if isinstance(first_exptl, dict) else None
            ),
            "resolution": round(float(first_res), 2) if first_res is not None else None,
        }
    return by_id


class StructuralIntelligenceService:
    """Provides RCSB 3D structural motif discovery, Europe PMC contextual
    literature search, and GTEx v2 54-tissue expression baselines."""

    def __init__(self, config: dict[str, Any], cache_db: Any = None):
        self.config = config
        self.cache_db = cache_db
        self.cache_ttl_days = config.get("annotation", {}).get("cache_ttl_days", 30)

    def _read_cache(self, cache_key: str) -> Any | None:
        if not self.cache_db:
            return None
        try:
            raw = self.cache_db.get_annotation_cache(cache_key, self.cache_ttl_days)
            return json.loads(raw) if raw is not None else None
        except Exception as e:
            logger.warning(
                f"Intelligence cache read failed ({sanitize_for_log(cache_key)}): {e}"
            )
            return None

    def _write_cache(self, cache_key: str, service: str, payload: Any) -> None:
        if not self.cache_db:
            return
        try:
            self.cache_db.set_annotation_cache(cache_key, service, json.dumps(payload))
        except Exception as e:
            logger.warning(
                f"Intelligence cache write failed ({sanitize_for_log(cache_key)}): {e}"
            )

    async def fetch_literature(
        self,
        query: str,
        client: httpx.AsyncClient,
        max_results: int = 8,
    ) -> dict[str, Any]:
        cleaned = re.sub(r"\s+", " ", (query or "")).strip()
        if not cleaned:
            return {"query": "", "total_count": 0, "articles": []}

        cache_key = f"epmc_lit:{cleaned.lower()}:{max_results}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        landmark_task = self._query_epmc(
            cleaned, sort="CITED desc", page_size=5, client=client
        )
        oa_query = f"({cleaned}) AND (OPEN_ACCESS:y OR SRC:PPR)"
        recent_task = self._query_epmc(
            oa_query, sort="P_PDATE_D desc", page_size=5, client=client
        )
        (hit_count, landmark_rows), (_, recent_rows) = await asyncio.gather(
            landmark_task, recent_task
        )

        articles = _merge_deduplicated_articles(landmark_rows, recent_rows, max_results)
        result = {
            "query": cleaned,
            "total_count": hit_count,
            "source_attribution": "Europe PMC (https://europepmc.org/)",
            "articles": articles,
        }
        self._write_cache(cache_key, "europe_pmc", result)
        return result

    @staticmethod
    async def _query_epmc(
        query: str,
        *,
        sort: str,
        page_size: int,
        client: httpx.AsyncClient,
    ) -> tuple[int, list[dict[str, Any]]]:
        try:
            resp = await client.get(
                EUROPE_PMC_SEARCH_URL,
                params={
                    "query": query,
                    "format": "json",
                    "pageSize": page_size,
                    "resultType": "lite",
                    "sort": sort,
                },
            )
            if resp.status_code != 200:
                return 0, []
            body = resp.json()
            rows = (body.get("resultList") or {}).get("result") or []
            return int(body.get("hitCount") or len(rows)), rows
        except Exception as e:
            logger.warning(f"Europe PMC query failed ({sanitize_for_log(query)}): {e}")
            return 0, []

    async def fetch_gtex_expression(
        self,
        gene_symbol: str | None,
        client: httpx.AsyncClient,
        top_n: int = 12,
    ) -> dict[str, Any]:
        cleaned_gene = (gene_symbol or "").strip().upper()
        empty = {
            "gene_symbol": cleaned_gene or None,
            "gencode_id": None,
            "dataset_id": GTEX_DATASET_ID,
            "tissue_count": 0,
            "top_tissues": [],
        }
        if not cleaned_gene:
            return empty

        cache_key = f"gtex_v10:{cleaned_gene}:{top_n}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        try:
            gencode_id = await self._resolve_gtex_gencode_id(cleaned_gene, client)
            if not gencode_id:
                self._write_cache(cache_key, "gtex_expression", empty)
                return empty

            resp = await client.get(
                f"{GTEX_V2_BASE_URL}/expression/medianGeneExpression",
                params={
                    "gencodeId": gencode_id,
                    "datasetId": GTEX_DATASET_ID,
                    "itemsPerPage": 100,
                },
            )
            if resp.status_code != 200:
                return empty

            rows = resp.json().get("data") or []
            formatted = self._format_gtex_tissues(rows, top_n)
            result = {
                "gene_symbol": cleaned_gene,
                "gencode_id": gencode_id,
                "dataset_id": GTEX_DATASET_ID,
                "source_attribution": "GTEx Portal API V2 (https://gtexportal.org/)",
                "tissue_count": len(rows),
                "top_tissues": formatted,
            }
            self._write_cache(cache_key, "gtex_expression", result)
            return result
        except Exception as e:
            logger.warning(
                f"GTEx expression lookup failed for {sanitize_for_log(cleaned_gene)}: {e}"
            )
            return empty

    @staticmethod
    async def _resolve_gtex_gencode_id(
        gene_symbol: str, client: httpx.AsyncClient
    ) -> str | None:
        resp = await client.get(
            f"{GTEX_V2_BASE_URL}/reference/gene",
            params={"geneId": gene_symbol, "gencodeVersion": GTEX_GENCODE_VERSION},
        )
        if resp.status_code != 200:
            return None
        rows = resp.json().get("data") or []
        if not rows:
            return None
        for row in rows:
            if str(row.get("geneSymbol") or "").upper() == gene_symbol:
                return row.get("gencodeId")
        first = next(iter(rows), None)
        return first.get("gencodeId") if isinstance(first, dict) else None

    @staticmethod
    def _format_gtex_tissues(
        rows: list[dict[str, Any]], top_n: int
    ) -> list[dict[str, Any]]:
        valid = [
            {
                "tissue_id": str(r.get("tissueSiteDetailId") or ""),
                "tissue_name": _format_tissue_display_name(
                    str(r.get("tissueSiteDetailId") or "")
                ),
                "median_tpm": round(float(r.get("median") or 0.0), 2),
            }
            for r in rows
            if isinstance(r, dict) and r.get("tissueSiteDetailId")
        ]
        valid.sort(key=lambda item: -item["median_tpm"])
        return list(islice(valid, top_n))

    async def search_strucmotif(
        self,
        pdb_id: str,
        chain: str,
        residues: list[int],
        client: httpx.AsyncClient,
        rmsd_cutoff: float = 1.5,
    ) -> dict[str, Any]:
        """Searches RCSB PDB for structures sharing the 3D active-site / pocket
        sidechain geometry of 2-10 query residues (`service: "strucmotif"`).
        Raises `ValueError` for invalid inputs (e.g. non-4-char PDB ID or < 2
        residues) and `LookupError` when residues cannot be mapped to PDB
        `label_seq_id` coordinates."""
        clean_pdb = (pdb_id or "").strip().upper()
        if not re.match(r"^\d[A-Z0-9]{3}$", clean_pdb):
            raise ValueError(
                "RCSB 3D Structural Motif Search requires an experimentally solved 4-character PDB ID."
            )
        unique_resi = sorted({int(r) for r in residues if int(r) > 0})
        if len(unique_resi) < 2 or len(unique_resi) > 10:
            raise ValueError(
                "Select between 2 and 10 motif residues (e.g. 57, 102, 195)."
            )

        cache_key = f"strucmotif:{clean_pdb}:{chain}:{','.join(map(str, unique_resi))}:{rmsd_cutoff:.1f}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        label_motif = await self._map_author_residues_to_label_ids(
            clean_pdb, chain, unique_resi, client
        )
        total_count, raw_hits = await self._execute_strucmotif_post(
            clean_pdb, label_motif, rmsd_cutoff, client
        )
        matches = await self._enrich_strucmotif_hits(clean_pdb, raw_hits, client)

        result = {
            "pdb_id": clean_pdb,
            "chain": chain,
            "residues": unique_resi,
            "rmsd_cutoff": rmsd_cutoff,
            "total_count": total_count,
            "source_attribution": "RCSB PDB Search API v2 (https://www.rcsb.org/)",
            "matches": matches,
        }
        self._write_cache(cache_key, "rcsb_strucmotif", result)
        return result

    @staticmethod
    async def _map_author_residues_to_label_ids(
        pdb_id: str,
        chain: str,
        residues: list[int],
        client: httpx.AsyncClient,
    ) -> list[dict[str, Any]]:
        resp = await client.post(
            RCSB_GRAPHQL_URL,
            json={"query": _RCSB_INSTANCE_MAP_QUERY, "variables": {"id": pdb_id}},
        )
        if resp.status_code != 200:
            raise LookupError(f"Could not fetch RCSB chain mapping for {pdb_id}.")

        resolved = _extract_auth_to_label_map(resp.json(), chain)
        if resolved is None:
            raise LookupError(f"Chain '{chain}' was not found in RCSB entry {pdb_id}.")

        label_asym_id, auth_to_label = resolved
        motif: list[dict[str, Any]] = []
        missing: list[int] = []
        for resi in residues:
            label_seq = auth_to_label.get(str(resi))
            if label_seq is None:
                missing.append(resi)
            else:
                motif.append(
                    {
                        "label_asym_id": label_asym_id,
                        "struct_oper_id": "1",
                        "label_seq_id": label_seq,
                    }
                )
        if missing:
            raise LookupError(
                f"Residue(s) {', '.join(map(str, missing))} not found on {pdb_id} chain {chain}."
            )
        return motif

    @staticmethod
    async def _execute_strucmotif_post(
        pdb_id: str,
        residue_ids: list[dict[str, Any]],
        rmsd_cutoff: float,
        client: httpx.AsyncClient,
    ) -> tuple[int, list[dict[str, Any]]]:
        payload = {
            "query": {
                "type": "terminal",
                "service": "strucmotif",
                "parameters": {
                    "value": {"entry_id": pdb_id, "residue_ids": residue_ids},
                    "rmsd_cutoff": rmsd_cutoff,
                    "atom_pairing_scheme": "SIDE_CHAIN",
                },
            },
            "return_type": "assembly",
            "request_options": {"paginate": {"start": 0, "rows": 16}},
        }
        resp = await client.post(RCSB_SEARCH_V2_URL, json=payload)
        if resp.status_code == 204:
            return 0, []
        if resp.status_code != 200:
            return 0, []
        body = resp.json()
        return int(body.get("total_count") or 0), body.get("result_set") or []

    @staticmethod
    def _select_distinct_hit_ids(
        query_pdb_id: str, raw_hits: list[dict[str, Any]], limit: int = 8
    ) -> list[tuple[str, float]]:
        picked: list[tuple[str, float]] = []
        seen = {query_pdb_id}
        for item in raw_hits:
            if not isinstance(item, dict):
                continue
            ident = str(item.get("identifier") or "").split("-")[0].upper()
            if len(ident) == 4 and ident not in seen:
                seen.add(ident)
                picked.append((ident, round(float(item.get("score") or 0.0), 3)))
                if len(picked) >= limit:
                    break
        return picked

    @classmethod
    async def _enrich_strucmotif_hits(
        cls,
        query_pdb_id: str,
        raw_hits: list[dict[str, Any]],
        client: httpx.AsyncClient,
    ) -> list[dict[str, Any]]:
        picked = cls._select_distinct_hit_ids(query_pdb_id, raw_hits)
        if not picked:
            return []

        meta_by_id: dict[str, dict[str, Any]] = {}
        try:
            resp = await client.post(
                RCSB_GRAPHQL_URL,
                json={
                    "query": _RCSB_BATCH_SUMMARY_QUERY,
                    "variables": {"ids": [pid for pid, _ in picked]},
                },
            )
            if resp.status_code == 200:
                meta_by_id = _parse_batch_entry_metadata(resp.json())
        except Exception as e:
            logger.warning(f"RCSB StrucMotif metadata enrichment failed: {e}")

        return [
            {
                "pdb_id": pid,
                "score": score,
                "title": (meta_by_id.get(pid) or {}).get("title") or pid,
                "method": (meta_by_id.get(pid) or {}).get("method"),
                "resolution": (meta_by_id.get(pid) or {}).get("resolution"),
            }
            for pid, score in picked
        ]
