import { describe, it, expect } from 'vitest';
import { parseFoldseekTarget, collectComparableFoldseekHits } from './foldseekTargetParser.js';

describe('foldseekTargetParser', () => {
    it('parses AlphaFold, PDB, CATH, and ESM Foldseek hit targets', () => {
        expect(parseFoldseekTarget('AF-P68871-F1-model_v4 Hemoglobin subunit beta')).toEqual({
            pdbId: 'AF-P68871-F1',
            chain: null,
        });
        expect(parseFoldseekTarget('4hhb-assembly1.cif.gz_B')).toEqual({
            pdbId: '4HHB',
            chain: 'B',
        });
        expect(parseFoldseekTarget('1crn.cif.gz_A')).toEqual({
            pdbId: '1CRN',
            chain: 'A',
        });
        expect(parseFoldseekTarget('cath|4_3_0|1a0jA00/1-220')).toEqual({
            pdbId: '1A0J',
            chain: 'A',
        });
        expect(parseFoldseekTarget('cath|4_3_0|1a0j000')).toEqual({
            pdbId: '1A0J',
            chain: null,
        });
        expect(parseFoldseekTarget('1a3nB01')).toEqual({
            pdbId: '1A3N',
            chain: 'B',
        });
        expect(parseFoldseekTarget('MGYP002537940442.pdb.gz')).toEqual({
            pdbId: 'ESM-MGYP002537940442',
            chain: null,
        });
    });

    it('returns null for unresolvable or malformed targets', () => {
        expect(parseFoldseekTarget('')).toBeNull();
        expect(parseFoldseekTarget(null)).toBeNull();
        expect(parseFoldseekTarget('GMGC10.052_000_123.UNKNOWN')).toBeNull();
    });

    it('collectComparableFoldseekHits excludes the query itself, deduplicates, and caps length', () => {
        const hits = [
            { target: '4hhb_A' },
            { target: '4hhb_B' },
            { target: 'AF-P68871-F1-model_v4' },
            { target: 'GMGC10.001_999' },
            { target: '1a3n_B' },
            { target: '2hhb_A' },
        ];
        expect(collectComparableFoldseekHits(hits, '4HHB', 2)).toEqual([
            { pdbId: 'AF-P68871-F1', chain: null },
            { pdbId: '1A3N', chain: 'B' },
        ]);
        expect(collectComparableFoldseekHits(null, '4HHB')).toEqual([]);
    });
});
