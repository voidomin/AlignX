"""
Whole-protein clinical variant landscape aggregation (EBI Proteins Variation /
ClinVar) and smart clinical variant query resolution (dbSNP rsID, 3-letter
HGVS p.Glu6Val, and 1-letter E6V shorthand with initiator-Met mature-peptide
offset detection).

All external endpoints (EBI Proteins API and MyVariant.info) are public and
keyless out of the box.
"""

import json
import re
from collections import Counter
from typing import Any
from urllib.parse import quote

import httpx

from src.utils.logger import get_logger, sanitize_for_log

logger = get_logger()

EBI_VARIATION_BASE_URL = "https://www.ebi.ac.uk/proteins/api/variation"
MYVARIANT_QUERY_URL = "https://myvariant.info/v1/query"

_AA_THREE_TO_ONE = {
    "ALA": "A",
    "ARG": "R",
    "ASN": "N",
    "ASP": "D",
    "CYS": "C",
    "GLN": "Q",
    "GLU": "E",
    "GLY": "G",
    "HIS": "H",
    "ILE": "I",
    "LEU": "L",
    "LYS": "K",
    "MET": "M",
    "PHE": "F",
    "PRO": "P",
    "SER": "S",
    "THR": "T",
    "TRP": "W",
    "TYR": "Y",
    "VAL": "V",
}
_STANDARD_AA_SET = set(_AA_THREE_TO_ONE.values())

_RSID_PATTERN = re.compile(r"^(rs\d+)$", re.IGNORECASE)
_HGVS_THREE_PATTERN = re.compile(
    r"^(?:[A-Za-z0-9_.-]+:)?p\.?\(?([A-Za-z]{3})(\d+)([A-Za-z]{3}|\*|=)\)?$"
)
_SHORTHAND_ONE_PATTERN = re.compile(
    r"^(?:[A-Za-z0-9_.-]+[\s:]+)?([A-Za-z])(\d+)([A-Za-z\*])$"
)
_EMBEDDED_HGVSP_PATTERN = re.compile(r"p\.?\(?([A-Za-z]{3})(\d+)([A-Za-z]{3})\)?")

_TIER_PRIORITY = {
    "pathogenic": 3,
    "vus": 2,
    "benign": 1,
    "unclassified": 0,
}


def _parse_int(value: Any) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _extract_sig_types(items: Any) -> list[str]:
    if not isinstance(items, list):
        return []
    return [
        str(item["type"])
        for item in items
        if isinstance(item, dict) and item.get("type")
    ]


def _collect_significance_labels(feature: dict[str, Any]) -> list[str]:
    labels = _extract_sig_types(feature.get("clinicalSignificances"))
    for assoc in feature.get("association") or []:
        if isinstance(assoc, dict):
            labels.extend(_extract_sig_types(assoc.get("clinicalSignificances")))
    return labels


def _classify_single_label(raw_label: str) -> str:
    lowered = raw_label.lower()
    if "conflicting" in lowered or "uncertain" in lowered or "vus" in lowered:
        return "vus"
    if (
        "pathogenic" in lowered or "disease" in lowered or "risk factor" in lowered
    ) and "benign" not in lowered:
        return "pathogenic"
    if "benign" in lowered or "protective" in lowered:
        return "benign"
    return "unclassified"


def classify_variant_tier(feature: dict[str, Any]) -> str:
    """Maps an EBI Proteins variation record to its highest-severity clinical
    significance tier: `pathogenic`, `vus`, `benign`, or `unclassified`."""
    best_tier = "unclassified"
    for label in _collect_significance_labels(feature):
        tier = _classify_single_label(label)
        if _TIER_PRIORITY[tier] > _TIER_PRIORITY[best_tier]:
            best_tier = tier

    if best_tier != "unclassified":
        return best_tier

    for assoc in feature.get("association") or []:
        if isinstance(assoc, dict) and assoc.get("disease") is True:
            return "pathogenic"
    return "unclassified"


def _extract_feature_diseases(feature: dict[str, Any]) -> list[str]:
    diseases: list[str] = []
    for assoc in feature.get("association") or []:
        if not isinstance(assoc, dict):
            continue
        name = assoc.get("name")
        if name and assoc.get("disease") is not False and name not in diseases:
            diseases.append(str(name))
    return diseases


def _extract_mutant_aa(feature: dict[str, Any]) -> str:
    mut = feature.get("mutatedType") or feature.get("alternativeSequence") or ""
    return str(mut).strip()


def _extract_rsid_from_xrefs(feature: dict[str, Any]) -> str | None:
    for xref in feature.get("xrefs") or []:
        if not isinstance(xref, dict):
            continue
        xid = str(xref.get("id") or "")
        if xid.lower().startswith("rs") and xid[2:].isdigit():
            return xid.lower()
    return None


def parse_direct_variant_token(query: str) -> tuple[str, int, str] | None:
    """Parses 3-letter HGVS (`p.Glu6Val`) or 1-letter shorthand (`E6V`,
    `HBB E6V`) into `(wildtype_1letter, position, mutant_1letter)`. Returns
    `None` if `query` is an rsID or unrecognized format; raises `ValueError`
    when a recognized HGVS/shorthand encodes a non-missense stop/synonymous
    change that cannot be evaluated as a 20-AA substitution."""
    cleaned = query.strip()
    hgvs_match = _HGVS_THREE_PATTERN.match(cleaned)
    if hgvs_match:
        wt_3, pos_str, mut_3 = hgvs_match.groups()
        wt = _AA_THREE_TO_ONE.get(wt_3.upper())
        if mut_3 in ("*", "=") or mut_3.upper() == "TER":
            raise ValueError(
                f"Stop or synonymous variant '{cleaned}' is not a single amino-acid substitution."
            )
        mut = _AA_THREE_TO_ONE.get(mut_3.upper())
        if not wt or not mut:
            raise ValueError(f"Unrecognized amino-acid code in '{cleaned}'.")
        return wt, int(pos_str), mut

    short_match = _SHORTHAND_ONE_PATTERN.match(cleaned)
    if short_match:
        wt_1, pos_str, mut_1 = short_match.groups()
        wt = wt_1.upper()
        mut = mut_1.upper()
        if mut == "*":
            raise ValueError(
                f"Nonsense stop variant '{cleaned}' is not a missense substitution."
            )
        if wt in _STANDARD_AA_SET and mut in _STANDARD_AA_SET:
            return wt, int(pos_str), mut
    return None


def _match_ebi_feature_by_rsid(
    features: list[dict[str, Any]], rsid_lower: str
) -> tuple[str, int, str] | None:
    candidates: list[tuple[int, int, int, str, int, str]] = []
    for feat in features:
        xrefs = feat.get("xrefs") or []
        has_rsid = any(
            isinstance(x, dict) and str(x.get("id") or "").lower() == rsid_lower
            for x in xrefs
        )
        if not has_rsid:
            continue
        pos = _parse_int(feat.get("begin"))
        wt = str(feat.get("wildType") or "").strip().upper()
        mut = _extract_mutant_aa(feat).upper()
        if (
            pos
            and len(wt) == 1
            and len(mut) == 1
            and wt in _STANDARD_AA_SET
            and mut in _STANDARD_AA_SET
        ):
            tier = classify_variant_tier(feat)
            disease_count = len(_extract_feature_diseases(feat))
            clinvar_count = sum(
                1
                for x in xrefs
                if isinstance(x, dict) and str(x.get("name") or "").lower() == "clinvar"
            )
            candidates.append(
                (_TIER_PRIORITY[tier], disease_count, clinvar_count, wt, pos, mut)
            )

    if not candidates:
        return None
    candidates.sort(key=lambda item: (-item[0], -item[1], -item[2]))
    _, _, _, wt, pos, mut = candidates[0]
    return wt, pos, mut


def _extract_hgvsp_strings_from_hit(
    hit: dict[str, Any], target_accession: str | None
) -> list[str]:
    dbnsfp = hit.get("dbnsfp") or {}
    if isinstance(dbnsfp, dict) and _dbnsfp_mismatches_accession(
        dbnsfp, target_accession
    ):
        return []

    strings: list[str] = []
    clinvar = hit.get("clinvar") or {}
    if isinstance(clinvar, dict):
        hgvs = clinvar.get("hgvs") or {}
        coding_p = hgvs.get("protein") if isinstance(hgvs, dict) else None
        if isinstance(coding_p, list):
            strings.extend(str(s) for s in coding_p)
        elif isinstance(coding_p, str):
            strings.append(coding_p)

    if isinstance(dbnsfp, dict):
        hgvsp = dbnsfp.get("hgvsp")
        if isinstance(hgvsp, list):
            strings.extend(str(s) for s in hgvsp)
        elif isinstance(hgvsp, str):
            strings.append(hgvsp)
    return strings


def _coerce_dict_list(raw: Any) -> list[dict[str, Any]]:
    if isinstance(raw, list):
        return [item for item in raw if isinstance(item, dict)]
    if isinstance(raw, dict):
        return [raw]
    return []


def _dbnsfp_mismatches_accession(
    dbnsfp: dict[str, Any], target_accession: str | None
) -> bool:
    if not target_accession:
        return False
    entries = _coerce_dict_list(dbnsfp.get("uniprot"))
    accs = {
        str(e.get("acc") or "").split("-")[0].upper() for e in entries if e.get("acc")
    }
    return bool(accs) and target_accession.upper() not in accs


def _parse_hgvsp_substitution(hgvsp: str) -> tuple[str, int, str] | None:
    match = _EMBEDDED_HGVSP_PATTERN.search(hgvsp)
    if not match:
        return None
    wt = _AA_THREE_TO_ONE.get(match.group(1).upper())
    pos = int(match.group(2))
    mut = _AA_THREE_TO_ONE.get(match.group(3).upper())
    if wt and mut and wt != mut:
        return wt, pos, mut
    return None


def _parse_myvariant_hits(
    hits: list[dict[str, Any]], target_accession: str | None
) -> tuple[str, int, str] | None:
    scored: list[tuple[int, str, int, str]] = []
    for hit in hits:
        if not isinstance(hit, dict):
            continue
        rank = 2 if "pathogenic" in json.dumps(hit.get("clinvar") or {}).lower() else 1
        for hgvsp in _extract_hgvsp_strings_from_hit(hit, target_accession):
            parsed = _parse_hgvsp_substitution(hgvsp)
            if parsed is not None:
                scored.append((rank, *parsed))

    if not scored:
        return None
    scored.sort(key=lambda item: -item[0])
    _, wt, pos, mut = scored[0]
    return wt, pos, mut


def _build_residue_bucket(uniprot_pos: int, wildtype: str) -> dict[str, Any]:
    return {
        "tier": "unclassified",
        "uniprot_pos": uniprot_pos,
        "wildtype": wildtype,
        "total_count": 0,
        "pathogenic_count": 0,
        "vus_count": 0,
        "benign_count": 0,
        "top_variants": [],
    }


def _record_variant_in_bucket(
    bucket: dict[str, Any],
    tier: str,
    wt: str,
    uniprot_pos: int,
    mut: str,
    diseases: list[str],
    rsid: str | None,
) -> None:
    bucket["total_count"] += 1
    if tier == "pathogenic":
        bucket["pathogenic_count"] += 1
    elif tier == "vus":
        bucket["vus_count"] += 1
    elif tier == "benign":
        bucket["benign_count"] += 1

    if _TIER_PRIORITY[tier] > _TIER_PRIORITY[bucket["tier"]]:
        bucket["tier"] = tier

    bucket["top_variants"].append(
        {
            "label": f"{wt}{uniprot_pos}{mut}" if mut else f"{wt}{uniprot_pos}",
            "tier": tier,
            "diseases": diseases[:2],
            "rsid": rsid,
            "_priority": _TIER_PRIORITY[tier],
        }
    )


def _finalize_per_residue(
    per_residue: dict[str, dict[str, Any]],
) -> dict[str, list[int]]:
    highlight_tiers: dict[str, list[int]] = {
        "pathogenic": [],
        "vus": [],
        "benign": [],
    }
    for resi_key, bucket in per_residue.items():
        variants = sorted(
            bucket["top_variants"],
            key=lambda v: (-v["_priority"], v["label"]),
        )[:4]
        for v in variants:
            v.pop("_priority", None)
        bucket["top_variants"] = variants

        tier = bucket["tier"]
        if tier in highlight_tiers:
            highlight_tiers[tier].append(int(resi_key))

    for residues in highlight_tiers.values():
        residues.sort()
    return highlight_tiers


class VariantLandscapeService:
    """Aggregates whole-protein clinical variant hotspots and resolves rsID /
    HGVS / shorthand queries onto structure author residue numbering."""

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
            logger.warning(f"Variant cache read failed ({cache_key}): {e}")
            return None

    def _write_cache(self, cache_key: str, service: str, payload: Any) -> None:
        if not self.cache_db:
            return
        try:
            self.cache_db.set_annotation_cache(cache_key, service, json.dumps(payload))
        except Exception as e:
            logger.warning(f"Variant cache write failed ({cache_key}): {e}")

    async def fetch_ebi_variation(
        self, accession: str, client: httpx.AsyncClient
    ) -> list[dict[str, Any]]:
        cache_key = f"ebi_variation:{accession}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        safe_acc = quote(accession.strip(), safe="")
        try:
            resp = await client.get(
                f"{EBI_VARIATION_BASE_URL}/{safe_acc}",
                headers={"Accept": "application/json"},
            )
            if resp.status_code == 404:
                self._write_cache(cache_key, "ebi_variation", [])
                return []
            if resp.status_code != 200:
                return []
            features = resp.json().get("features") or []
            if isinstance(features, list):
                self._write_cache(cache_key, "ebi_variation", features)
                return features
            return []
        except Exception as e:
            logger.warning(
                f"EBI variation lookup failed for {sanitize_for_log(accession)}: {e}"
            )
            return []

    async def fetch_myvariant_rsid(
        self,
        rsid: str,
        target_accession: str | None,
        client: httpx.AsyncClient,
    ) -> tuple[str, int, str] | None:
        rsid_lower = rsid.strip().lower()
        cache_key = f"myvariant_rsid:{rsid_lower}:{target_accession or 'any'}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return tuple(cached) if cached else None

        try:
            resp = await client.get(
                MYVARIANT_QUERY_URL,
                params={
                    "q": rsid_lower,
                    "fields": "clinvar,dbnsfp.uniprot,dbnsfp.hgvsp",
                    "size": 10,
                },
            )
            if resp.status_code != 200:
                return None
            hits = resp.json().get("hits") or []
            parsed = _parse_myvariant_hits(hits, target_accession)
            self._write_cache(
                cache_key, "myvariant_rsid", list(parsed) if parsed else []
            )
            return parsed
        except Exception as e:
            logger.warning(
                f"MyVariant.info lookup failed for {sanitize_for_log(rsid_lower)}: {e}"
            )
            return None

    async def aggregate_variant_landscape(
        self,
        pdb_id: str,
        chain: str | None,
        source: str,
        annotation_aggregator: Any,
        client: httpx.AsyncClient,
    ) -> dict[str, Any]:
        effective_chain = chain or ("A" if source == "pdb" else None)
        accession = await annotation_aggregator._resolve_structure_accession(
            pdb_id, effective_chain, source, client, None
        )
        empty = {
            "accession": accession,
            "chain": effective_chain,
            "summary": {
                "total_variants": 0,
                "mapped_variants": 0,
                "pathogenic_residues": 0,
                "vus_residues": 0,
                "benign_residues": 0,
                "top_diseases": [],
            },
            "per_residue": {},
            "highlight_tiers": {"pathogenic": [], "vus": [], "benign": []},
        }
        if not accession:
            return empty

        features = await self.fetch_ebi_variation(accession, client)
        if not features:
            return empty

        residue_map: dict[int, int] | None = None
        if source == "pdb" and effective_chain:
            residue_map = await annotation_aggregator.resolve_uniprot_residue_mapping(
                pdb_id, effective_chain, client
            )

        per_residue, disease_counts, mapped_count = self._bucket_features(
            features, residue_map
        )
        highlight_tiers = _finalize_per_residue(per_residue)

        return {
            "accession": accession,
            "chain": effective_chain,
            "summary": {
                "total_variants": len(features),
                "mapped_variants": mapped_count,
                "pathogenic_residues": len(highlight_tiers["pathogenic"]),
                "vus_residues": len(highlight_tiers["vus"]),
                "benign_residues": len(highlight_tiers["benign"]),
                "top_diseases": [
                    {"name": name, "count": count}
                    for name, count in disease_counts.most_common(8)
                ],
            },
            "per_residue": per_residue,
            "highlight_tiers": highlight_tiers,
        }

    @staticmethod
    def _bucket_features(
        features: list[dict[str, Any]],
        residue_map: dict[int, int] | None,
    ) -> tuple[dict[str, dict[str, Any]], Counter[str], int]:
        per_residue: dict[str, dict[str, Any]] = {}
        disease_counts: Counter[str] = Counter()
        mapped_count = 0

        for feat in features:
            begin = _parse_int(feat.get("begin"))
            end = _parse_int(feat.get("end")) or begin
            if begin is None or end is None or (end - begin) > 3:
                continue

            author_resi = begin if residue_map is None else residue_map.get(begin)
            if author_resi is None:
                continue

            mapped_count += 1
            tier = classify_variant_tier(feat)
            diseases = _extract_feature_diseases(feat)
            for dis in diseases:
                disease_counts[dis] += 1

            wt = str(feat.get("wildType") or "").strip()[:1].upper()
            mut = _extract_mutant_aa(feat)[:3]
            rsid = _extract_rsid_from_xrefs(feat)

            key = str(author_resi)
            if key not in per_residue:
                per_residue[key] = _build_residue_bucket(begin, wt)
            _record_variant_in_bucket(
                per_residue[key], tier, wt, begin, mut, diseases, rsid
            )

        return per_residue, disease_counts, mapped_count

    async def _resolve_on_chain(
        self,
        cleaned: str,
        pdb_id: str,
        chain: str,
        accession: str,
        source: str,
        annotation_aggregator: Any,
        client: httpx.AsyncClient,
    ) -> dict[str, Any]:
        wt, raw_pos, mut, from_rsid = await self._parse_or_fetch_substitution(
            cleaned, accession, client
        )
        summary = await annotation_aggregator.fetch_uniprot_gene_and_sequence(
            accession, client
        )
        sequence = (summary.get("sequence") or "").upper()
        residue_map = (
            await annotation_aggregator.resolve_uniprot_residue_mapping(
                pdb_id, chain, client
            )
            if source == "pdb"
            else None
        )

        author_resi, uniprot_pos, mature_offset, note = self._align_position(
            wt=wt,
            raw_pos=raw_pos,
            mut=mut,
            sequence=sequence,
            residue_map=residue_map,
            pdb_id=pdb_id,
            chain=chain,
            from_rsid=from_rsid,
        )
        return {
            "accession": accession,
            "chain": chain,
            "resi": author_resi,
            "uniprot_position": uniprot_pos,
            "wildtype_residue": wt,
            "mutant_residue": mut,
            "mature_peptide_offset": mature_offset,
            "resolution_note": note,
        }

    async def _try_sibling_pdb_chains(
        self,
        cleaned: str,
        pdb_id: str,
        original_chain: str,
        original_accession: str,
        annotation_aggregator: Any,
        client: httpx.AsyncClient,
    ) -> dict[str, Any] | None:
        if not hasattr(annotation_aggregator, "resolve_pdb_chain_accessions"):
            return None
        chain_map = await annotation_aggregator.resolve_pdb_chain_accessions(
            pdb_id, client
        )
        seen_accessions = {original_accession.upper()}
        for sib_chain, sib_acc in chain_map.items():
            if not sib_acc or sib_acc.upper() in seen_accessions:
                continue
            seen_accessions.add(sib_acc.upper())
            try:
                resolved = await self._resolve_on_chain(
                    cleaned,
                    pdb_id,
                    sib_chain,
                    sib_acc,
                    "pdb",
                    annotation_aggregator,
                    client,
                )
            except LookupError:
                continue
            resolved["resolution_note"] = (
                f"Auto-matched to {pdb_id} chain {sib_chain} ({sib_acc}) — "
                f"chain {original_chain} is {original_accession}. "
                f"{resolved['resolution_note']}"
            )
            return resolved
        return None

    async def resolve_variant_query(
        self,
        query: str,
        pdb_id: str,
        chain: str,
        source: str,
        annotation_aggregator: Any,
        client: httpx.AsyncClient,
    ) -> dict[str, Any]:
        """Resolves a clinical variant string (`rs334`, `p.Glu6Val`, `E6V`)
        onto `(chain, author_resi, mutant_residue, uniprot_position)` for
        `pdb_id`. If a multi-chain PDB entry's requested chain doesn't carry
        the variant (e.g. `rs334` queried on `4HHB` chain `A` when `HBB` is
        chain `B`), automatically checks sibling chains in the same PDB entry."""
        cleaned = (query or "").strip()
        if not cleaned or len(cleaned) > 80:
            raise ValueError("Enter a variant such as rs334, p.Glu6Val, or E6V.")

        accession = await annotation_aggregator._resolve_structure_accession(
            pdb_id, chain, source, client, None
        )
        if not accession:
            raise LookupError(
                f"Could not resolve a UniProt accession for {pdb_id} chain {chain}."
            )

        try:
            return await self._resolve_on_chain(
                cleaned, pdb_id, chain, accession, source, annotation_aggregator, client
            )
        except LookupError:
            if source == "pdb":
                sib = await self._try_sibling_pdb_chains(
                    cleaned, pdb_id, chain, accession, annotation_aggregator, client
                )
                if sib is not None:
                    return sib
            raise

    async def _parse_or_fetch_substitution(
        self,
        cleaned: str,
        accession: str,
        client: httpx.AsyncClient,
    ) -> tuple[str, int, str, str | None]:
        rs_match = _RSID_PATTERN.match(cleaned)
        if rs_match:
            rsid = rs_match.group(1).lower()
            ebi_features = await self.fetch_ebi_variation(accession, client)
            hit = _match_ebi_feature_by_rsid(ebi_features, rsid)
            if hit is None:
                hit = await self.fetch_myvariant_rsid(rsid, accession, client)
            if hit is None:
                raise LookupError(
                    f"Could not resolve dbSNP '{rsid}' to a missense substitution on UniProt {accession}."
                )
            wt, pos, mut = hit
            return wt, pos, mut, rsid

        parsed = parse_direct_variant_token(cleaned)
        if parsed is None:
            raise ValueError(
                f"Unrecognized variant format '{cleaned}'. Try rs334, p.Glu6Val, or E6V."
            )
        wt, pos, mut = parsed
        return wt, pos, mut, None

    @staticmethod
    def _match_uniprot_position_in_sequence(
        wt: str,
        raw_pos: int,
        sequence: str,
        residue_map: dict[int, int] | None,
    ) -> tuple[int | None, bool]:
        if 1 <= raw_pos <= len(sequence) and sequence[raw_pos - 1] == wt:
            return raw_pos, False
        if (
            sequence.startswith("M")
            and 1 <= raw_pos + 1 <= len(sequence)
            and sequence[raw_pos] == wt
        ):
            return raw_pos + 1, True
        if residue_map:
            inv_map = {auth: up for up, auth in residue_map.items()}
            cand_up = inv_map.get(raw_pos)
            if (
                cand_up
                and 1 <= cand_up <= len(sequence)
                and sequence[cand_up - 1] == wt
            ):
                return cand_up, False
        return None, False

    @classmethod
    def _align_position(
        cls,
        *,
        wt: str,
        raw_pos: int,
        mut: str,
        sequence: str,
        residue_map: dict[int, int] | None,
        pdb_id: str,
        chain: str,
        from_rsid: str | None,
    ) -> tuple[int, int, bool, str]:
        uniprot_pos = raw_pos
        mature_offset = False
        prefix = f"Resolved {from_rsid} → " if from_rsid else "Resolved "

        if sequence:
            matched_pos, mature_offset = cls._match_uniprot_position_in_sequence(
                wt, raw_pos, sequence, residue_map
            )
            if matched_pos is None:
                raise LookupError(
                    f"Wildtype residue {wt} at position {raw_pos} does not match {pdb_id} chain {chain}."
                )
            uniprot_pos = matched_pos

        author_resi = (
            uniprot_pos if residue_map is None else residue_map.get(uniprot_pos)
        )
        if author_resi is None:
            raise LookupError(
                f"UniProt position {uniprot_pos} ({wt}{uniprot_pos}{mut}) is not crystallized in {pdb_id} chain {chain}."
            )

        offset_clause = (
            f" (mature-peptide -Met1 offset: clinical {wt}{raw_pos}{mut} = canonical UniProt {wt}{uniprot_pos}{mut})"
            if mature_offset
            else ""
        )
        note = f"{prefix}{wt}{uniprot_pos}{mut} → {pdb_id} chain {chain} residue {author_resi}{offset_clause}."
        return author_resi, uniprot_pos, mature_offset, note
