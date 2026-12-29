"""Unit tests for VariantLandscapeService and clinical variant query resolution."""

from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from src.backend.variant_landscape import (
    VariantLandscapeService,
    classify_variant_tier,
    parse_direct_variant_token,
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


class TestVariantParsingAndTiers:
    def test_classify_variant_tier_prioritizes_worst_significance(self):
        assert (
            classify_variant_tier(
                {"clinicalSignificances": [{"type": "Benign"}, {"type": "Pathogenic"}]}
            )
            == "pathogenic"
        )
        assert (
            classify_variant_tier(
                {"clinicalSignificances": [{"type": "Uncertain significance"}]}
            )
            == "vus"
        )
        assert (
            classify_variant_tier(
                {"clinicalSignificances": [{"type": "Likely benign"}]}
            )
            == "benign"
        )
        assert (
            classify_variant_tier(
                {"association": [{"name": "Sickle cell disease", "disease": True}]}
            )
            == "pathogenic"
        )
        assert classify_variant_tier({}) == "unclassified"

    def test_parse_direct_variant_token_supports_hgvs_and_shorthand(self):
        assert parse_direct_variant_token("p.Glu6Val") == ("E", 6, "V")
        assert parse_direct_variant_token("NP_000509.1:p.(Arg175His)") == (
            "R",
            175,
            "H",
        )
        assert parse_direct_variant_token("E6V") == ("E", 6, "V")
        assert parse_direct_variant_token("HBB E6V") == ("E", 6, "V")
        assert parse_direct_variant_token("BRAF:v600e") == ("V", 600, "E")
        assert parse_direct_variant_token("rs334") is None

        with pytest.raises(ValueError, match="Stop or synonymous"):
            parse_direct_variant_token("p.Arg196Ter")
        with pytest.raises(ValueError, match="Nonsense"):
            parse_direct_variant_token("R196*")


@pytest.mark.asyncio
class TestVariantLandscapeService:
    async def test_aggregate_variant_landscape_maps_pdb_sifts_and_diseases(self):
        cache = FakeCacheDB()
        svc = VariantLandscapeService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)
        agg = MagicMock()
        agg._resolve_structure_accession = AsyncMock(return_value="P68871")
        agg.resolve_uniprot_residue_mapping = AsyncMock(
            return_value={7: 6, 27: 26, 10: 9}
        )

        client.get.return_value = _mock_response(
            200,
            {
                "features": [
                    {
                        "begin": "7",
                        "end": "7",
                        "wildType": "E",
                        "mutatedType": "V",
                        "clinicalSignificances": [{"type": "Pathogenic"}],
                        "association": [
                            {"name": "Sickle cell disease", "disease": True}
                        ],
                        "xrefs": [{"name": "dbSNP", "id": "rs334"}],
                    },
                    {
                        "begin": "27",
                        "end": "27",
                        "wildType": "E",
                        "mutatedType": "K",
                        "clinicalSignificances": [{"type": "Uncertain significance"}],
                    },
                    {
                        "begin": "10",
                        "end": "10",
                        "wildType": "S",
                        "mutatedType": "T",
                        "clinicalSignificances": [{"type": "Benign"}],
                    },
                    {
                        "begin": "99",
                        "end": "99",
                        "wildType": "A",
                        "mutatedType": "G",
                        "clinicalSignificances": [{"type": "Pathogenic"}],
                    },
                ]
            },
        )

        res = await svc.aggregate_variant_landscape("4HHB", "B", "pdb", agg, client)
        assert res["accession"] == "P68871"
        assert res["summary"]["total_variants"] == 4
        assert res["summary"]["mapped_variants"] == 3
        assert res["highlight_tiers"] == {"pathogenic": [6], "vus": [26], "benign": [9]}
        assert res["per_residue"]["6"]["tier"] == "pathogenic"
        assert res["per_residue"]["6"]["top_variants"][0]["rsid"] == "rs334"

    async def test_resolve_variant_query_handles_mature_peptide_offset_and_rsid(self):
        cache = FakeCacheDB()
        svc = VariantLandscapeService({}, cache_db=cache)
        client = AsyncMock(spec=httpx.AsyncClient)
        agg = MagicMock()
        agg._resolve_structure_accession = AsyncMock(return_value="P68871")
        # Canonical HBB starts with MVHLTPEEKS... -> index 0='M', index 6 (pos 7)='E'
        agg.fetch_uniprot_gene_and_sequence = AsyncMock(
            return_value={"gene": "HBB", "sequence": "MVHLTPEEKSAVTALWGKVN"}
        )
        agg.resolve_uniprot_residue_mapping = AsyncMock(
            return_value={i + 1: i for i in range(1, 20)}
        )

        # 1. Mature-peptide E6V -> shifts to canonical UniProt E7V -> PDB resi 6
        mature = await svc.resolve_variant_query("E6V", "4HHB", "B", "pdb", agg, client)
        assert mature["resi"] == 6
        assert mature["uniprot_position"] == 7
        assert mature["mature_peptide_offset"] is True
        assert "mature-peptide -Met1 offset" in mature["resolution_note"]

        # 2. rs334 resolved directly from EBI variation xrefs
        client.get.return_value = _mock_response(
            200,
            {
                "features": [
                    {
                        "begin": "7",
                        "end": "7",
                        "wildType": "E",
                        "mutatedType": "V",
                        "clinicalSignificances": [{"type": "Pathogenic"}],
                        "xrefs": [{"id": "rs334"}],
                    }
                ]
            },
        )
        rs_resolved = await svc.resolve_variant_query(
            "rs334", "4HHB", "B", "pdb", agg, client
        )
        assert rs_resolved["resi"] == 6
        assert rs_resolved["mutant_residue"] == "V"
        assert "rs334" in rs_resolved["resolution_note"]

    async def test_resolve_variant_query_myvariant_fallback_and_errors(self):
        svc = VariantLandscapeService({})
        client = AsyncMock(spec=httpx.AsyncClient)
        agg = MagicMock()
        agg._resolve_structure_accession = AsyncMock(return_value="P15056")
        agg.fetch_uniprot_gene_and_sequence = AsyncMock(
            return_value={"gene": "BRAF", "sequence": "M" + "A" * 598 + "V" + "A" * 20}
        )

        client.get.side_effect = [
            _mock_response(200, {"features": []}),
            _mock_response(
                200,
                {
                    "hits": [
                        {
                            "clinvar": {
                                "hgvs": {"protein": ["NP_004324.2:p.Val600Glu"]},
                                "rcv": {"clinical_significance": "Pathogenic"},
                            },
                            "dbnsfp": {
                                "uniprot": {"acc": "P15056"},
                                "hgvsp": "p.Val600Glu",
                            },
                        }
                    ]
                },
            ),
        ]

        res = await svc.resolve_variant_query(
            "rs113488022", "AF-P15056-F1", "A", "alphafold", agg, client
        )
        assert res["resi"] == 600
        assert res["uniprot_position"] == 600
        assert res["mutant_residue"] == "E"

        with pytest.raises(ValueError, match="Unrecognized variant format"):
            await svc.resolve_variant_query(
                "not-a-variant!!", "AF-P15056-F1", "A", "alphafold", agg, client
            )

        agg.resolve_uniprot_residue_mapping = AsyncMock(return_value={1: 1})
        agg.resolve_pdb_chain_accessions = AsyncMock(return_value={"A": "P15056"})
        with pytest.raises(LookupError, match="not crystallized"):
            await svc.resolve_variant_query("V600E", "4HHB", "A", "pdb", agg, client)

    async def test_prefers_disease_rich_allele_and_auto_matches_sibling_pdb_chain(self):
        svc = VariantLandscapeService({})
        client = AsyncMock(spec=httpx.AsyncClient)
        agg = MagicMock()
        agg._resolve_structure_accession = AsyncMock(return_value="P69905")
        agg.resolve_pdb_chain_accessions = AsyncMock(
            return_value={"A": "P69905", "B": "P68871"}
        )
        agg.fetch_uniprot_gene_and_sequence = AsyncMock(
            side_effect=lambda acc, _c: {
                "P69905": {"gene": "HBA1", "sequence": "MVLSPADKTNVKAAWGKVGA"},
                "P68871": {"gene": "HBB", "sequence": "MVHLTPEEKSAVTALWGKVN"},
            }[acc]
        )
        agg.resolve_uniprot_residue_mapping = AsyncMock(
            return_value={i + 1: i for i in range(1, 20)}
        )

        # Chain A (P69905) returns no EBI/MyVariant hit for rs334;
        # Chain B (P68871) has tri-allelic rs334 (E7A vs disease-rich E7V)
        client.get.side_effect = [
            _mock_response(200, {"features": []}),
            _mock_response(
                200,
                {
                    "hits": [
                        {
                            "clinvar": {"hgvs": {"protein": "NP_000509.1:p.Glu7Val"}},
                            "dbnsfp": {"uniprot": {"acc": "P68871"}},
                        }
                    ]
                },
            ),
            _mock_response(
                200,
                {
                    "features": [
                        {
                            "begin": "7",
                            "end": "7",
                            "wildType": "E",
                            "mutatedType": "A",
                            "clinicalSignificances": [{"type": "Pathogenic"}],
                            "xrefs": [{"name": "dbSNP", "id": "rs334"}],
                        },
                        {
                            "begin": "7",
                            "end": "7",
                            "wildType": "E",
                            "mutatedType": "V",
                            "clinicalSignificances": [{"type": "Pathogenic"}],
                            "association": [
                                {"name": "Sickle cell disease", "disease": True}
                            ],
                            "xrefs": [
                                {"name": "dbSNP", "id": "rs334"},
                                {"name": "ClinVar", "id": "RCV000016286"},
                            ],
                        },
                    ]
                },
            ),
        ]

        res = await svc.resolve_variant_query("rs334", "4HHB", "A", "pdb", agg, client)
        assert res["chain"] == "B"
        assert res["accession"] == "P68871"
        assert res["resi"] == 6
        assert res["mutant_residue"] == "V"
        assert "Auto-matched to 4HHB chain B" in res["resolution_note"]
