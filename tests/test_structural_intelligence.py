"""Unit tests for StructuralIntelligenceService (Europe PMC, GTEx v2, RCSB StrucMotif)."""

from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from src.backend.structural_intelligence import (
    StructuralIntelligenceService,
    build_article_bibtex,
)


class FakeCacheDB:
    def __init__(self):
        self.store: dict[str, str] = {}

    def get_annotation_cache(self, key: str, ttl_days: int) -> str | None:
        return self.store.get(key)

    def set_annotation_cache(self, key: str, service: str, payload: str) -> None:
        self.store[key] = payload


def _mock_response(status_code: int, json_body: dict | None = None) -> MagicMock:
    resp = MagicMock()
    resp.status_code = status_code
    if json_body is not None:
        resp.json.return_value = json_body
    return resp


def test_build_article_bibtex_formats_clean_record():
    bib = build_article_bibtex(
        {
            "title": "Highly accurate protein structure prediction with {AlphaFold}",
            "authors": "Jumper J, Evans R, Pritzel A",
            "journal": "Nature",
            "year": "2021",
            "doi": "10.1038/s41586-021-03819-2",
            "pmid": "34265844",
            "url": "https://doi.org/10.1038/s41586-021-03819-2",
        }
    )
    assert "@article{Jumper202134265844," in bib
    assert "doi = {10.1038/s41586-021-03819-2}" in bib
    assert "pmid = {34265844}" in bib


@pytest.mark.asyncio
class TestStructuralIntelligenceService:
    async def test_fetch_literature_merges_landmark_and_recent_with_caching(self):
        cache = FakeCacheDB()
        svc = StructuralIntelligenceService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)

        assert (await svc.fetch_literature("   ", client))["articles"] == []

        client.get.side_effect = [
            _mock_response(
                200,
                {
                    "hitCount": 420,
                    "resultList": {
                        "result": [
                            {
                                "id": "34265844",
                                "pmid": "34265844",
                                "doi": "10.1038/af2",
                                "title": "Landmark AlphaFold Study.",
                                "authorString": "Jumper J",
                                "journalTitle": "Nature",
                                "pubYear": "2021",
                                "citedByCount": 18000,
                                "isOpenAccess": "Y",
                            }
                        ]
                    },
                },
            ),
            _mock_response(
                200,
                {
                    "hitCount": 80,
                    "resultList": {
                        "result": [
                            {
                                "id": "34265844",
                                "doi": "10.1038/af2",
                                "title": "Landmark AlphaFold Study.",
                            },
                            {
                                "id": "PPR999",
                                "source": "PPR",
                                "title": "Recent bioRxiv Preprint",
                                "authorString": "Doe J",
                                "pubYear": "2026",
                                "citedByCount": 2,
                                "isOpenAccess": "Y",
                            },
                        ]
                    },
                },
            ),
        ]

        res = await svc.fetch_literature("EGFR inhibitor", client)
        assert res["total_count"] == 420
        assert len(res["articles"]) == 2
        assert res["articles"][0]["category"] == "landmark"
        assert res["articles"][1]["is_preprint"] is True
        assert "@article{" in res["articles"][0]["bibtex"]

        client.get.reset_mock()
        cached = await svc.fetch_literature("EGFR inhibitor", client)
        assert len(cached["articles"]) == 2
        client.get.assert_not_called()

    async def test_fetch_gtex_expression_resolves_gencode_and_sorts_tissues(self):
        cache = FakeCacheDB()
        svc = StructuralIntelligenceService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)

        assert (await svc.fetch_gtex_expression("", client))["top_tissues"] == []

        client.get.side_effect = [
            _mock_response(
                200,
                {
                    "data": [
                        {"geneSymbol": "EGFR-AS1", "gencodeId": "ENSG00001.1"},
                        {"geneSymbol": "EGFR", "gencodeId": "ENSG00000146648.20"},
                    ]
                },
            ),
            _mock_response(
                200,
                {
                    "data": [
                        {"tissueSiteDetailId": "Whole_Blood", "median": 0.42},
                        {"tissueSiteDetailId": "Skin_Sun_Exposed", "median": 79.56},
                        {"tissueSiteDetailId": "Lung", "median": 31.4},
                    ]
                },
            ),
        ]

        expr = await svc.fetch_gtex_expression("egfr", client, top_n=2)
        assert expr["gencode_id"] == "ENSG00000146648.20"
        assert expr["tissue_count"] == 3
        assert len(expr["top_tissues"]) == 2
        assert expr["top_tissues"][0]["tissue_name"] == "Skin Sun Exposed"
        assert expr["top_tissues"][0]["median_tpm"] == pytest.approx(79.56)

    async def test_search_strucmotif_maps_auth_to_label_and_enriches_hits(self):
        cache = FakeCacheDB()
        svc = StructuralIntelligenceService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)

        with pytest.raises(ValueError, match="4-character PDB ID"):
            await svc.search_strucmotif("AF-P00533-F1", "A", [57, 102, 195], client)

        with pytest.raises(ValueError, match="between 2 and 10"):
            await svc.search_strucmotif("1ACB", "E", [57], client)

        seq_map = [str(i) for i in range(1, 220)]
        client.post.side_effect = [
            _mock_response(
                200,
                {
                    "data": {
                        "entry": {
                            "polymer_entities": [
                                {
                                    "polymer_entity_instances": [
                                        {
                                            "rcsb_polymer_entity_instance_container_identifiers": {
                                                "asym_id": "A",
                                                "auth_asym_id": "E",
                                                "auth_to_entity_poly_seq_mapping": seq_map,
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    }
                },
            ),
            _mock_response(
                200,
                {
                    "total_count": 512,
                    "result_set": [
                        {"identifier": "1ACB-1", "score": 1.0},
                        {"identifier": "1QRW-1", "score": 0.942},
                    ],
                },
            ),
            _mock_response(
                200,
                {
                    "data": {
                        "entries": [
                            {
                                "rcsb_id": "1QRW",
                                "struct": {"title": "Bovine Chymotrypsin Complex"},
                                "exptl": [{"method": "X-RAY DIFFRACTION"}],
                                "rcsb_entry_info": {"resolution_combined": [1.75]},
                            }
                        ]
                    }
                },
            ),
        ]

        res = await svc.search_strucmotif("1ACB", "E", [57, 102, 195], client)
        assert res["total_count"] == 512
        assert len(res["matches"]) == 1
        assert res["matches"][0]["pdb_id"] == "1QRW"
        assert res["matches"][0]["title"] == "Bovine Chymotrypsin Complex"
        assert res["matches"][0]["resolution"] == pytest.approx(1.75)

        # Missing chain raises LookupError
        client.post.side_effect = [
            _mock_response(200, {"data": {"entry": {"polymer_entities": []}}})
        ]
        with pytest.raises(LookupError, match="Chain 'Z'"):
            await svc.search_strucmotif("1ACB", "Z", [57, 102], client)
