import { describe, it, expect, vi } from 'vitest';
import {
    encodeViewStateParam,
    decodeViewStateParam,
    buildViewPermalink,
    serializeSessionBundle,
    parseSessionBundle,
    downloadSessionBundleFile,
} from './sessionBundle.js';

describe('sessionBundle utility', () => {
    it('round-trips 3D view state and custom Unicode story tours through URL base64url parameters', () => {
        const state = {
            pdbs: ['4HHB', 'AF-P68871-F1'],
            chains: { '4HHB': 'B' },
            style: 'ballstick',
            colorScheme: 'clinical-variants',
            surface: true,
            surfaceType: 'SES',
            surfaceColor: 'charge',
            bg: '#1E293B',
            camera: [1.23456, -2.5, 10, 0],
            hiddenKeys: ['chain:A'],
            customTour: {
                id: 'custom-4hhb',
                title: 'β-Globin 3.2 Å Pocket → Val6 Tour',
                pdbId: '4HHB',
                chapters: [{ title: '1. Heme Pocket', kidStory: 'Iron oxygen ring!' }],
            },
        };

        const token = encodeViewStateParam(state);
        expect(token).toBeTruthy();
        const decoded = decodeViewStateParam(token);
        expect(decoded.pdbs).toEqual(['4HHB', 'AF-P68871-F1']);
        expect(decoded.style).toBe('ballstick');
        expect(decoded.camera).toEqual([1.235, -2.5, 10, 0]);
        expect(decoded.customTour.title).toContain('β-Globin 3.2 Å');

        const link = buildViewPermalink(state, 'run_42');
        expect(link).toContain('shared_run=run_42');
        expect(link).toContain('view=');

        expect(decodeViewStateParam('')).toBeNull();
        expect(decodeViewStateParam('not-valid-base64-json!!')).toBeNull();
    });

    it('serializes, parses, validates, and downloads .structscope.json session bundles', () => {
        const json = serializeSessionBundle({
            selectedPDBs: ['4RLT', '3UG9'],
            chainSelections: { '4RLT': 'A', '3UG9': 'A' },
            currentRunId: 'run_10',
            viewerState: { style: 'cartoon', camera: [0, 0, 50] },
            notes: 'EGFR kinase comparison',
        });

        const parsed = parseSessionBundle(json);
        expect(parsed.selectedPDBs).toEqual(['4RLT', '3UG9']);
        expect(parsed.currentRunId).toBe('run_10');
        expect(parsed.notes).toBe('EGFR kinase comparison');

        expect(() => parseSessionBundle('{bad')).toThrow('Invalid JSON');
        expect(() => parseSessionBundle('{"schema":"wrong"}')).toThrow('Unrecognized bundle');
        expect(() => parseSessionBundle('{"schema":"structscope.session.v1","selectedPDBs":[]}')).toThrow('no valid PDB');

        global.URL.createObjectURL = vi.fn(() => 'blob:mock');
        global.URL.revokeObjectURL = vi.fn();
        downloadSessionBundleFile(json, '4RLT');
        expect(global.URL.createObjectURL).toHaveBeenCalled();
    });
});
