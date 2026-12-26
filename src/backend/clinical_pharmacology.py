"""
Translational pharmacology, clinical trials, openFDA drug labeling, and
medicinal-chemistry ADMET / drug-likeness service.

All external endpoints used here (Open Targets GraphQL v4, ClinicalTrials.gov
REST API v2, openFDA Drug Label API, and PubChem PUG-REST) work keyless out of
the box so self-hosted Docker, Desktop, and cloud deployments require zero
mandatory credentials. When `OPENFDA_API_KEY` or `FDA_API_KEY` is present in
the environment, openFDA requests automatically include it for higher daily
rate limits (120,000 req/day vs 1,000 req/day).
"""

import asyncio
import json
import os
import re
from itertools import islice
from typing import Any
from urllib.parse import quote

import httpx

from src.utils.logger import get_logger, sanitize_for_log

logger = get_logger()

OPEN_TARGETS_GRAPHQL_URL = "https://api.platform.opentargets.org/api/v4/graphql"
CLINICAL_TRIALS_V2_URL = "https://clinicaltrials.gov/api/v2/studies"
OPENFDA_LABEL_URL = "https://api.fda.gov/drug/label.json"
PUBCHEM_PUG_BASE_URL = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound"

_PUBCHEM_ADMET_PROPERTIES = (
    "MolecularWeight,XLogP,TPSA,HBondDonorCount,"
    "HBondAcceptorCount,RotatableBondCount,HeavyAtomCount"
)

_STAGE_RANK = {
    "APPROVAL": 6,
    "APPROVED": 6,
    "PHASE_4": 5,
    "PHASE_3": 4,
    "PHASE_2_3": 3,
    "PHASE_2": 3,
    "PHASE_1_2": 2,
    "PHASE_1": 2,
    "EARLY_PHASE_1": 1,
}

_STAGE_DISPLAY = {
    "APPROVAL": "Approved",
    "APPROVED": "Approved",
    "PHASE_4": "Phase IV",
    "PHASE_3": "Phase III",
    "PHASE_2_3": "Phase II/III",
    "PHASE_2": "Phase II",
    "PHASE_1_2": "Phase I/II",
    "PHASE_1": "Phase I",
    "EARLY_PHASE_1": "Early Phase I",
}


def _to_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_int(value: Any) -> int | None:
    if value is None:
        return None
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def _truncate_clean(text: str | None, max_chars: int) -> str | None:
    if not text:
        return None
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) <= max_chars:
        return cleaned
    return f"{cleaned[: max_chars - 1].rstrip()}…"


def _round_opt(value: float | None, digits: int) -> float | None:
    return round(value, digits) if value is not None else None


def _collect_lipinski_violations(
    mw: float | None,
    xlogp: float | None,
    hbd: int | None,
    hba: int | None,
) -> list[str]:
    checks = [
        (mw is not None and mw > 500.0, "MW > 500 Da"),
        (xlogp is not None and xlogp > 5.0, "XLogP > 5"),
        (hbd is not None and hbd > 5, "HBD > 5"),
        (hba is not None and hba > 10, "HBA > 10"),
    ]
    return [label for failed, label in checks if failed]


def evaluate_admet_rules(raw_props: dict[str, Any]) -> dict[str, Any] | None:
    """
    Computes deterministic medicinal-chemistry drug-likeness rules (Lipinski
    Rule of 5, Veber Oral Bioavailability, and physicochemical BOILED-Egg
    passive Blood-Brain Barrier estimate) from real PubChem descriptors.
    """
    mw = _to_float(raw_props.get("MolecularWeight"))
    tpsa = _to_float(raw_props.get("TPSA"))
    if mw is None and tpsa is None:
        return None

    xlogp = _to_float(raw_props.get("XLogP"))
    hbd = _to_int(raw_props.get("HBondDonorCount"))
    hba = _to_int(raw_props.get("HBondAcceptorCount"))
    rot_bonds = _to_int(raw_props.get("RotatableBondCount"))
    heavy_atoms = _to_int(raw_props.get("HeavyAtomCount"))

    violations = _collect_lipinski_violations(mw, xlogp, hbd, hba)
    veber_passes = bool(
        tpsa is not None and tpsa <= 140.0 and rot_bonds is not None and rot_bonds <= 10
    )

    return {
        "cid": raw_props.get("CID"),
        "molecular_weight": _round_opt(mw, 2),
        "xlogp": _round_opt(xlogp, 2),
        "tpsa": _round_opt(tpsa, 1),
        "hbond_donors": hbd,
        "hbond_acceptors": hba,
        "rotatable_bonds": rot_bonds,
        "heavy_atoms": heavy_atoms,
        "lipinski_passes": len(violations) <= 1,
        "lipinski_violations": len(violations),
        "lipinski_violation_details": violations,
        "veber_passes": veber_passes,
        "bbb_permeability": _estimate_bbb_permeability(mw, xlogp, tpsa),
    }


def _estimate_bbb_permeability(
    mw: float | None, xlogp: float | None, tpsa: float | None
) -> str:
    """Rule-based passive BBB permeability estimate (Egan BOILED-Egg bounds)."""
    if mw is None or xlogp is None or tpsa is None:
        return "Unknown"
    if tpsa < 79.0 and 0.4 <= xlogp <= 6.0 and mw <= 450.0:
        return "High"
    if tpsa <= 90.0 and -0.4 <= xlogp <= 6.0 and mw <= 500.0:
        return "Moderate"
    return "Low"


def _clean_drug_query_name(raw_name: str | None) -> str | None:
    """Strips parenthetical salt/stereo annotations from RCSB chemical names
    so openFDA and ClinicalTrials.gov searches match clinical nomenclature."""
    if not raw_name:
        return None
    cleaned = re.sub(r"\([^)]*\)", " ", raw_name)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,;-")
    if len(cleaned) < 3 or len(cleaned) > 80:
        return None
    # Systematic IUPAC strings with many locants/brackets don't match clinical names
    if sum(ch.isdigit() for ch in cleaned) > 6:
        return None
    return cleaned


def _extract_drug_mechanisms(drug_obj: dict[str, Any]) -> list[str]:
    moa_rows = (drug_obj.get("mechanismsOfAction") or {}).get("rows") or []
    seen: list[str] = []
    for row in moa_rows:
        text = row.get("mechanismOfAction")
        if text and text not in seen:
            seen.append(text)
            if len(seen) >= 3:
                break
    return seen


def _extract_drug_diseases(disease_entries: list[dict[str, Any]]) -> list[str]:
    names: list[str] = []
    for item in disease_entries:
        dis = (item or {}).get("disease")
        name = dis.get("name") if isinstance(dis, dict) else None
        if name and name not in names:
            names.append(name)
            if len(names) >= 4:
                break
    return names


def _stage_label(raw_stage: str) -> str:
    return _STAGE_DISPLAY.get(raw_stage, raw_stage.replace("_", " ").title())


def _build_drug_entry(
    drug: dict[str, Any],
    drug_id: str,
    name: str,
    raw_stage: str,
    rank: int,
    diseases: list[str],
) -> dict[str, Any]:
    return {
        "drug_id": drug_id,
        "name": name.title() if name.isupper() else name,
        "drug_type": drug.get("drugType") or "Unknown",
        "stage": _stage_label(raw_stage),
        "is_approved": rank >= 6,
        "_rank": rank,
        "mechanisms": _extract_drug_mechanisms(drug),
        "indications": diseases,
        "url": f"https://www.ebi.ac.uk/chembl/compound_report_card/{drug_id}/",
    }


def _merge_drug_entry(
    existing: dict[str, Any],
    raw_stage: str,
    rank: int,
    diseases: list[str],
) -> None:
    if rank > existing["_rank"]:
        existing["_rank"] = rank
        existing["stage"] = _stage_label(raw_stage)
        existing["is_approved"] = rank >= 6
    for dis_name in diseases:
        if dis_name not in existing["indications"] and len(existing["indications"]) < 4:
            existing["indications"].append(dis_name)


def _parse_open_targets_candidates(
    rows: list[dict[str, Any]], max_items: int = 12
) -> tuple[list[dict[str, Any]], int]:
    """Deduplicates Open Targets `drugAndClinicalCandidates` rows by drug ID,
    keeping each drug's highest clinical stage and aggregating indications."""
    by_drug: dict[str, dict[str, Any]] = {}
    for row in rows:
        drug = row.get("drug") or {}
        drug_id = drug.get("id")
        name = drug.get("name")
        if not drug_id or not name:
            continue
        raw_stage = str(row.get("maxClinicalStage") or "UNKNOWN").upper()
        rank = _STAGE_RANK.get(raw_stage, 0)
        diseases = _extract_drug_diseases(row.get("diseases") or [])

        existing = by_drug.get(drug_id)
        if existing is None:
            by_drug[drug_id] = _build_drug_entry(
                drug, drug_id, name, raw_stage, rank, diseases
            )
        else:
            _merge_drug_entry(existing, raw_stage, rank, diseases)

    sorted_drugs = sorted(
        by_drug.values(), key=lambda d: (-d["_rank"], d["name"].lower())
    )
    approved_count = sum(1 for d in sorted_drugs if d["is_approved"])
    for item in sorted_drugs:
        item.pop("_rank", None)
    return list(islice(sorted_drugs, max_items)), approved_count


def _parse_clinical_trial_study(study: dict[str, Any]) -> dict[str, Any] | None:
    proto = study.get("protocolSection") or {}
    ident = proto.get("identificationModule") or {}
    nct_id = ident.get("nctId")
    if not nct_id:
        return None
    status_mod = proto.get("statusModule") or {}
    design_mod = proto.get("designModule") or {}
    cond_mod = proto.get("conditionsModule") or {}
    arms_mod = proto.get("armsInterventionsModule") or {}

    phases = [
        p.replace("EARLY_PHASE1", "Early Phase 1").replace("PHASE", "Phase ")
        for p in (design_mod.get("phases") or [])
        if p and p != "NA"
    ]
    interventions = [
        iv.get("name")
        for iv in (arms_mod.get("interventions") or [])
        if isinstance(iv, dict) and iv.get("name")
    ]
    raw_status = str(status_mod.get("overallStatus") or "UNKNOWN")
    raw_conditions = cond_mod.get("conditions") or ()
    return {
        "nct_id": nct_id,
        "title": ident.get("briefTitle") or nct_id,
        "status": raw_status.replace("_", " ").title(),
        "phases": phases or ["Not Applicable"],
        "conditions": list(islice(raw_conditions, 3)),
        "interventions": list(islice(interventions, 3)),
        "url": f"https://clinicaltrials.gov/study/{nct_id}",
    }


def _format_openfda_label_record(
    cleaned_name: str, rec: dict[str, Any]
) -> dict[str, Any]:
    openfda_meta = rec.get("openfda") or {}
    boxed_list = rec.get("boxed_warning") or []
    indications_list = rec.get("indications_and_usage") or []
    first_boxed = next(iter(boxed_list), None)
    first_indication = next(iter(indications_list), None)

    return {
        "query_name": cleaned_name,
        "brand_names": list(islice(openfda_meta.get("brand_name") or (), 4)),
        "generic_names": list(islice(openfda_meta.get("generic_name") or (), 3)),
        "pharmacologic_class": list(
            islice(openfda_meta.get("pharm_class_epc") or (), 3)
        ),
        "route": list(islice(openfda_meta.get("route") or (), 3)),
        "has_boxed_warning": bool(boxed_list),
        "boxed_warning_summary": _truncate_clean(first_boxed, 320),
        "indications_summary": _truncate_clean(first_indication, 420),
    }


class ClinicalPharmacologyService:
    """Fetches and caches target/ligand drug candidates, FDA labels, clinical
    trials, and PubChem ADMET profiles."""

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
            logger.warning(f"Pharmacology cache read failed ({cache_key}): {e}")
            return None

    def _write_cache(self, cache_key: str, service: str, payload: Any) -> None:
        if not self.cache_db:
            return
        try:
            self.cache_db.set_annotation_cache(cache_key, service, json.dumps(payload))
        except Exception as e:
            logger.warning(f"Pharmacology cache write failed ({cache_key}): {e}")

    async def fetch_open_targets_drugs(
        self, accession: str, client: httpx.AsyncClient
    ) -> dict[str, Any]:
        cache_key = f"ot_drugs:{accession}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        empty = {
            "gene_symbol": None,
            "ensembl_id": None,
            "total_candidates": 0,
            "approved_count": 0,
            "drugs": [],
        }
        try:
            ensembl_id = await self._resolve_open_targets_ensembl_id(accession, client)
            if not ensembl_id:
                self._write_cache(cache_key, "open_targets_drugs", empty)
                return empty

            resp = await client.post(
                OPEN_TARGETS_GRAPHQL_URL,
                json={
                    "query": (
                        "query($id: String!) { target(ensemblId: $id) { "
                        "approvedSymbol drugAndClinicalCandidates { count rows { "
                        "maxClinicalStage drug { id name drugType "
                        "mechanismsOfAction { rows { mechanismOfAction } } } "
                        "diseases { disease { id name } } } } } }"
                    ),
                    "variables": {"id": ensembl_id},
                },
            )
            if resp.status_code != 200:
                return empty

            target = (resp.json().get("data") or {}).get("target") or {}
            cand_block = target.get("drugAndClinicalCandidates") or {}
            rows = cand_block.get("rows") or []
            drugs, approved_count = _parse_open_targets_candidates(rows)
            result = {
                "gene_symbol": target.get("approvedSymbol"),
                "ensembl_id": ensembl_id,
                "total_candidates": len(
                    {
                        (r.get("drug") or {}).get("id")
                        for r in rows
                        if (r.get("drug") or {}).get("id")
                    }
                ),
                "approved_count": approved_count,
                "drugs": drugs,
            }
            self._write_cache(cache_key, "open_targets_drugs", result)
            return result
        except Exception as e:
            logger.warning(
                f"Open Targets drug lookup failed for {sanitize_for_log(accession)}: {e}"
            )
            return empty

    @staticmethod
    async def _resolve_open_targets_ensembl_id(
        accession: str, client: httpx.AsyncClient
    ) -> str | None:
        resp = await client.post(
            OPEN_TARGETS_GRAPHQL_URL,
            json={
                "query": (
                    "query($q: String!) { search(queryString: $q, "
                    'entityNames: ["target"]) { hits { id } } }'
                ),
                "variables": {"q": accession},
            },
        )
        if resp.status_code != 200:
            return None
        hits = ((resp.json().get("data") or {}).get("search") or {}).get("hits") or []
        if len(hits) != 1:
            return None
        ensembl_id = hits[0].get("id")
        return ensembl_id if ensembl_id and ensembl_id.startswith("ENSG") else None

    async def fetch_clinical_trials(
        self,
        *,
        term: str | None = None,
        intervention: str | None = None,
        max_studies: int = 8,
        client: httpx.AsyncClient,
    ) -> dict[str, Any]:
        query_label = f"intr:{intervention}" if intervention else f"term:{term}"
        if not term and not intervention:
            return {"total_count": 0, "studies": []}

        cache_key = f"ctgov_v2:{query_label.lower()}:{max_studies}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        params: dict[str, Any] = {
            "pageSize": max_studies,
            "countTotal": "true",
            "fields": "NCTId,BriefTitle,OverallStatus,Phase,Condition,InterventionName",
        }
        if intervention:
            params["query.intr"] = intervention
        elif term:
            params["query.term"] = term

        try:
            resp = await client.get(CLINICAL_TRIALS_V2_URL, params=params)
            if resp.status_code != 200:
                return {"total_count": 0, "studies": []}
            body = resp.json()
            studies = [
                parsed
                for raw in (body.get("studies") or [])
                if (parsed := _parse_clinical_trial_study(raw)) is not None
            ]
            result = {
                "total_count": int(body.get("totalCount") or len(studies)),
                "studies": studies,
            }
            self._write_cache(cache_key, "clinical_trials", result)
            return result
        except Exception as e:
            logger.warning(
                f"ClinicalTrials.gov lookup failed for {sanitize_for_log(query_label)}: {e}"
            )
            return {"total_count": 0, "studies": []}

    async def fetch_pubchem_admet(
        self,
        inchi_key: str | None,
        smiles: str | None,
        client: httpx.AsyncClient,
    ) -> dict[str, Any] | None:
        identifier = inchi_key or smiles
        if not identifier:
            return None

        cache_key = f"pubchem_admet:{identifier}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        try:
            if inchi_key:
                safe_ik = quote(inchi_key.strip(), safe="")
                url = f"{PUBCHEM_PUG_BASE_URL}/inchikey/{safe_ik}/property/{_PUBCHEM_ADMET_PROPERTIES}/JSON"
                resp = await client.get(url)
            else:
                url = f"{PUBCHEM_PUG_BASE_URL}/smiles/property/{_PUBCHEM_ADMET_PROPERTIES}/JSON"
                resp = await client.get(url, params={"smiles": smiles})

            if resp.status_code != 200:
                return None

            props_list = (resp.json().get("PropertyTable") or {}).get(
                "Properties"
            ) or []
            if not props_list:
                return None

            admet = evaluate_admet_rules(props_list[0])
            if admet is not None:
                self._write_cache(cache_key, "pubchem_admet", admet)
            return admet
        except Exception as e:
            logger.warning(f"PubChem ADMET lookup failed: {e}")
            return None

    async def fetch_openfda_drug_label(
        self,
        drug_name: str | None,
        client: httpx.AsyncClient,
    ) -> dict[str, Any] | None:
        cleaned_name = _clean_drug_query_name(drug_name)
        if not cleaned_name:
            return None

        cache_key = f"openfda_label:{cleaned_name.lower()}"
        cached = self._read_cache(cache_key)
        if cached is not None:
            return cached

        escaped = cleaned_name.replace('"', "")
        params: dict[str, Any] = {
            "search": f'openfda.generic_name:"{escaped}"+OR+openfda.substance_name:"{escaped.upper()}"',
            "limit": 1,
        }
        api_key = os.environ.get("OPENFDA_API_KEY") or os.environ.get("FDA_API_KEY")
        if api_key:
            params["api_key"] = api_key

        try:
            resp = await client.get(OPENFDA_LABEL_URL, params=params)
            if resp.status_code == 404:
                self._write_cache(cache_key, "openfda_label", {})
                return None
            if resp.status_code != 200:
                return None

            results = resp.json().get("results") or []
            first_rec = next(iter(results), None)
            if not isinstance(first_rec, dict):
                return None

            payload = _format_openfda_label_record(cleaned_name, first_rec)
            self._write_cache(cache_key, "openfda_label", payload)
            return payload
        except Exception as e:
            logger.warning(
                f"openFDA label lookup failed for {sanitize_for_log(cleaned_name)}: {e}"
            )
            return None

    async def fetch_target_clinical_landscape(
        self,
        accession: str,
        gene_symbol: str | None,
        client: httpx.AsyncClient,
    ) -> dict[str, Any]:
        ot_drugs = await self.fetch_open_targets_drugs(accession, client)
        effective_gene = gene_symbol or ot_drugs.get("gene_symbol")

        top_approved = next(
            (d["name"] for d in ot_drugs.get("drugs", []) if d.get("is_approved")),
            None,
        )
        trial_term = effective_gene or accession
        trials_task = self.fetch_clinical_trials(
            term=trial_term, max_studies=8, client=client
        )
        fda_task = (
            self.fetch_openfda_drug_label(top_approved, client)
            if top_approved
            else asyncio.sleep(0, result=None)
        )
        trials, lead_fda_label = await asyncio.gather(trials_task, fda_task)
        if isinstance(lead_fda_label, dict) and not lead_fda_label:
            lead_fda_label = None

        return {
            "accession": accession,
            "gene_symbol": effective_gene,
            "ensembl_id": ot_drugs.get("ensembl_id"),
            "total_candidates": ot_drugs.get("total_candidates", 0),
            "approved_count": ot_drugs.get("approved_count", 0),
            "drugs": ot_drugs.get("drugs", []),
            "lead_fda_label": lead_fda_label,
            "clinical_trials": trials,
        }

    async def fetch_ligand_pharmacology(
        self,
        chemistry: dict[str, Any] | None,
        client: httpx.AsyncClient,
    ) -> dict[str, Any]:
        if not chemistry:
            return {
                "admet": None,
                "openfda_label": None,
                "clinical_trials": {"total_count": 0, "studies": []},
            }

        name = chemistry.get("name")
        clean_name = _clean_drug_query_name(name)
        admet_task = self.fetch_pubchem_admet(
            chemistry.get("inchi_key"), chemistry.get("smiles"), client
        )
        fda_task = self.fetch_openfda_drug_label(name, client)
        trials_task = (
            self.fetch_clinical_trials(
                intervention=clean_name, max_studies=6, client=client
            )
            if clean_name
            else asyncio.sleep(0, result={"total_count": 0, "studies": []})
        )
        admet, fda_label, trials = await asyncio.gather(
            admet_task, fda_task, trials_task
        )
        if isinstance(fda_label, dict) and not fda_label:
            fda_label = None

        return {
            "admet": admet,
            "openfda_label": fda_label,
            "clinical_trials": trials,
        }
