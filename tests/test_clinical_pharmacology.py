"""Unit tests for ClinicalPharmacologyService and ADMET / trial parsers."""

from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from src.backend.clinical_pharmacology import (
    ClinicalPharmacologyService,
    _clean_drug_query_name,
    _estimate_bbb_permeability,
    _parse_clinical_trial_study,
    _parse_open_targets_candidates,
    evaluate_admet_rules,
)


class FakeCacheDB:
    def __init__(self):
        self.store: dict[str, str] = {}

    def get_annotation_cache(self, key: str, ttl_days: int) -> str | None:
        return self.store.get(key)

    def set_annotation_cache(self, key: str, service: str, payload: str) -> None:
        self.store[key] = payload


def _mock_response(status_code: int, json_body: dict) -> MagicMock:
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_body
    return resp


class TestAdmetAndHelpers:
    def test_evaluate_admet_rules_oral_cns_pass(self):
        admet = evaluate_admet_rules(
            {
                "CID": 2519,
                "MolecularWeight": "194.19",
                "XLogP": 0.5,
                "TPSA": 58.4,
                "HBondDonorCount": 0,
                "HBondAcceptorCount": 3,
                "RotatableBondCount": 0,
                "HeavyAtomCount": 14,
            }
        )
        assert admet is not None
        assert admet["molecular_weight"] == pytest.approx(194.19)
        assert admet["lipinski_passes"] is True
        assert admet["lipinski_violations"] == 0
        assert admet["veber_passes"] is True
        assert admet["bbb_permeability"] == "High"

    def test_evaluate_admet_rules_flags_violations_and_low_bbb(self):
        admet = evaluate_admet_rules(
            {
                "CID": 999,
                "MolecularWeight": "720.5",
                "XLogP": 6.4,
                "TPSA": 185.0,
                "HBondDonorCount": 7,
                "HBondAcceptorCount": 13,
                "RotatableBondCount": 14,
                "HeavyAtomCount": 50,
            }
        )
        assert admet is not None
        assert admet["lipinski_passes"] is False
        assert admet["lipinski_violations"] == 4
        assert admet["veber_passes"] is False
        assert admet["bbb_permeability"] == "Low"

    def test_evaluate_admet_rules_returns_none_when_empty_and_moderate_bbb(self):
        assert evaluate_admet_rules({}) is None
        assert _estimate_bbb_permeability(320.0, 0.1, 85.0) == "Moderate"
        assert _estimate_bbb_permeability(None, 1.0, 50.0) == "Unknown"

    def test_clean_drug_query_name_strips_salts_and_rejects_iupac_numbers(self):
        assert _clean_drug_query_name("GEFITINIB (FREE BASE)") == "GEFITINIB"
        assert (
            _clean_drug_query_name(
                "N-(3-chloro-4-fluorophenyl)-7-methoxy-6-(3-morpholin-4-ylpropoxy)quinazolin-4-amine 12345"
            )
            is None
        )
        assert _clean_drug_query_name("ab") is None
        assert _clean_drug_query_name(None) is None

    def test_parse_open_targets_candidates_deduplicates_and_null_guards(self):
        rows = [
            {
                "maxClinicalStage": "PHASE_2",
                "drug": {
                    "id": "CHEMBL939",
                    "name": "GEFITINIB",
                    "drugType": "Small molecule",
                    "mechanismsOfAction": {
                        "rows": [{"mechanismOfAction": "EGFR inhibitor"}]
                    },
                },
                "diseases": [
                    {"disease": None},
                    {"disease": {"id": "EFO_1", "name": "Glioma"}},
                ],
            },
            {
                "maxClinicalStage": "APPROVAL",
                "drug": {
                    "id": "CHEMBL939",
                    "name": "GEFITINIB",
                    "drugType": "Small molecule",
                },
                "diseases": [{"disease": {"id": "EFO_2", "name": "NSCLC"}}],
            },
        ]
        drugs, approved_count = _parse_open_targets_candidates(rows)
        assert len(drugs) == 1
        assert approved_count == 1
        assert drugs[0]["name"] == "Gefitinib"
        assert drugs[0]["stage"] == "Approved"
        assert drugs[0]["indications"] == ["Glioma", "NSCLC"]

    def test_parse_clinical_trial_study_formats_fields(self):
        parsed = _parse_clinical_trial_study(
            {
                "protocolSection": {
                    "identificationModule": {
                        "nctId": "NCT01234567",
                        "briefTitle": "EGFR Trial",
                    },
                    "statusModule": {"overallStatus": "RECRUITING"},
                    "designModule": {"phases": ["PHASE2", "PHASE3"]},
                    "conditionsModule": {"conditions": ["Lung Cancer"]},
                    "armsInterventionsModule": {
                        "interventions": [{"name": "Osimertinib"}]
                    },
                }
            }
        )
        assert parsed is not None
        assert parsed["nct_id"] == "NCT01234567"
        assert parsed["status"] == "Recruiting"
        assert parsed["phases"] == ["Phase 2", "Phase 3"]
        assert _parse_clinical_trial_study({}) is None


@pytest.mark.asyncio
class TestClinicalPharmacologyService:
    async def test_fetch_target_clinical_landscape_end_to_end_and_caching(
        self, monkeypatch
    ):
        monkeypatch.setenv("OPENFDA_API_KEY", "test-fda-key")
        cache = FakeCacheDB()
        svc = ClinicalPharmacologyService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)

        client.post.side_effect = [
            _mock_response(
                200, {"data": {"search": {"hits": [{"id": "ENSG00000146648"}]}}}
            ),
            _mock_response(
                200,
                {
                    "data": {
                        "target": {
                            "approvedSymbol": "EGFR",
                            "drugAndClinicalCandidates": {
                                "count": 1,
                                "rows": [
                                    {
                                        "maxClinicalStage": "APPROVAL",
                                        "drug": {
                                            "id": "CHEMBL939",
                                            "name": "GEFITINIB",
                                            "drugType": "Small molecule",
                                            "mechanismsOfAction": {
                                                "rows": [
                                                    {
                                                        "mechanismOfAction": "EGFR inhibitor"
                                                    }
                                                ]
                                            },
                                        },
                                        "diseases": [
                                            {"disease": {"id": "M1", "name": "NSCLC"}}
                                        ],
                                    }
                                ],
                            },
                        }
                    }
                },
            ),
        ]
        client.get.side_effect = [
            _mock_response(
                200,
                {
                    "totalCount": 12,
                    "studies": [
                        {
                            "protocolSection": {
                                "identificationModule": {
                                    "nctId": "NCT0001",
                                    "briefTitle": "Study 1",
                                },
                                "statusModule": {
                                    "overallStatus": "ACTIVE_NOT_RECRUITING"
                                },
                            }
                        }
                    ],
                },
            ),
            _mock_response(
                200,
                {
                    "results": [
                        {
                            "openfda": {
                                "brand_name": ["IRESSA"],
                                "generic_name": ["GEFITINIB"],
                            },
                            "boxed_warning": ["SEVERE HEPATOTOXICITY"],
                            "indications_and_usage": [
                                "Indicated for metastatic NSCLC."
                            ],
                        }
                    ]
                },
            ),
        ]

        landscape = await svc.fetch_target_clinical_landscape("P00533", None, client)
        assert landscape["gene_symbol"] == "EGFR"
        assert landscape["approved_count"] == 1
        assert landscape["lead_fda_label"]["has_boxed_warning"] is True
        assert landscape["clinical_trials"]["total_count"] == 12

        # Second call hits SQLite annotation cache without making HTTP calls
        client.post.reset_mock()
        client.get.reset_mock()
        cached_landscape = await svc.fetch_target_clinical_landscape(
            "P00533", "EGFR", client
        )
        assert cached_landscape["approved_count"] == 1
        client.post.assert_not_called()
        client.get.assert_not_called()

    async def test_fetch_ligand_pharmacology_handles_pubchem_fda_404_and_empty(self):
        cache = FakeCacheDB()
        svc = ClinicalPharmacologyService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)

        empty = await svc.fetch_ligand_pharmacology(None, client)
        assert empty["admet"] is None

        client.get.side_effect = [
            _mock_response(
                200,
                {
                    "PropertyTable": {
                        "Properties": [
                            {
                                "CID": 176870,
                                "MolecularWeight": "393.4",
                                "XLogP": 3.2,
                                "TPSA": 74.7,
                                "HBondDonorCount": 1,
                                "HBondAcceptorCount": 7,
                                "RotatableBondCount": 7,
                            }
                        ]
                    }
                },
            ),
            _mock_response(404, {}),
            _mock_response(200, {"totalCount": 0, "studies": []}),
        ]

        result = await svc.fetch_ligand_pharmacology(
            {
                "name": "Erlotinib",
                "inchi_key": "AAKJLRGGTJKAMG-UHFFFAOYSA-N",
                "smiles": "COCCOC1=CC2=C",
            },
            client,
        )
        assert result["admet"]["lipinski_passes"] is True
        assert result["openfda_label"] is None
        assert result["clinical_trials"]["studies"] == []

    async def test_graceful_fallbacks_on_network_errors(self):
        svc = ClinicalPharmacologyService({})
        client = AsyncMock(spec=httpx.AsyncClient)
        client.post.side_effect = httpx.ConnectError("offline")
        client.get.side_effect = httpx.ConnectError("offline")

        ot = await svc.fetch_open_targets_drugs("P00533", client)
        assert ot["drugs"] == []
        trials = await svc.fetch_clinical_trials(term="EGFR", client=client)
        assert trials["studies"] == []
        admet = await svc.fetch_pubchem_admet(None, "CCO", client)
        assert admet is None
        fda = await svc.fetch_openfda_drug_label("Aspirin", client)
        assert fda is None
