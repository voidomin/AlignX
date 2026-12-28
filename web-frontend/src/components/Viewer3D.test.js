import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Viewer3D } from './Viewer3D.js';

vi.mock('../api.js', () => ({
    getAlignmentPdbUrl: vi.fn((runId) => `http://mock/results/${runId}/alignment.pdb`),
    getReportZipUrl: vi.fn((runId) => `http://mock/api/report/zip?run_id=${runId}`),
    getStructureFileUrl: vi.fn((pdbId) => `http://mock/api/structure-file?pdb_id=${pdbId}`),
    getMorphFramesUrl: vi.fn((runId, a, b, n) => `http://mock/api/morph?run_id=${runId}&pdb_id_a=${a}&pdb_id_b=${b}&num_frames=${n}`),
    fetchMutationTolerance: vi.fn(),
    fetchAnnotations: vi.fn(),
    fetchDisorderPrediction: vi.fn(),
    fetchFlexibility: vi.fn(),
    fetchPaeDomains: vi.fn(),
    fetchVariantLandscape: vi.fn(),
}));

import { fetchMutationTolerance, fetchAnnotations, getMorphFramesUrl, fetchDisorderPrediction, fetchFlexibility, fetchPaeDomains, fetchVariantLandscape } from '../api.js';

function makeMockViewer() {
    return {
        setStyle: vi.fn(),
        addStyle: vi.fn(),
        setBackgroundColor: vi.fn(),
        addModel: vi.fn(),
        clear: vi.fn(),
        render: vi.fn(),
        resize: vi.fn(),
        zoomTo: vi.fn(),
        spin: vi.fn(),
        rotate: vi.fn(),
        pngURI: vi.fn(() => 'data:image/png;base64,mock'),
        setClickable: vi.fn(),
        addLabel: vi.fn(() => ({ id: Math.random() })),
        removeLabel: vi.fn(),
        removeAllLabels: vi.fn(),
        addLine: vi.fn(() => ({ id: Math.random() })),
        removeAllShapes: vi.fn(),
        addSurface: vi.fn(),
        removeAllSurfaces: vi.fn(),
        getModel: vi.fn(() => ({ selectedAtoms: vi.fn(() => []) })),
        addModelsAsFrames: vi.fn(),
        addModels: vi.fn(),
        setFrame: vi.fn(),
        animate: vi.fn(),
        stopAnimate: vi.fn(),
        getView: vi.fn(() => [10, 20, 30, 1, 0, 0, 0, 1]),
        setView: vi.fn(),
    };
}

let mockViewer;

beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => 'MOCK PDB DATA' });
    fetchMutationTolerance.mockResolvedValue({ tolerance: { accession: null, per_residue_average: {} } });
    fetchAnnotations.mockResolvedValue({ annotation: { domains: [] } });
    fetchDisorderPrediction.mockResolvedValue({ disorder: { accession: null, per_residue_score: {}, consensus_regions: [] } });
    fetchFlexibility.mockResolvedValue({ flexibility: { residue_numbers: [], flexibility: [], b_factor: null } });
    fetchPaeDomains.mockResolvedValue({ domains: [] });
    fetchVariantLandscape.mockResolvedValue({ variants: { per_residue: {} } });
    window.$3Dmol = {
        createViewer: vi.fn(() => {
            mockViewer = makeMockViewer();
            return mockViewer;
        }),
        rasmolElementColors: {},
        SurfaceType: { SAS: 'SAS' },
    };
    HTMLElement.prototype.requestFullscreen = vi.fn();
    document.exitFullscreen = vi.fn();
});

afterEach(() => {
    delete window.$3Dmol;
    vi.restoreAllMocks();
    vi.useRealTimers();
});

function makeViewer() {
    const v = new Viewer3D();
    v.render();
    v.init3Dmol();
    return v;
}

async function loadTwoStructures(v) {
    await v.loadSuperposition('run_1', ['4RLT', '3UG9'], { '4RLT': 'A', '3UG9': 'B' }, null);
}

describe('Viewer3D', () => {
    it('renders all expected control ids', () => {
        const v = makeViewer();
        [
            '#viewer-style-picker', '#viewer-colorscheme-picker', '#btn-toggle-surface', '#btn-reset-view',
            '#btn-toggle-spin', '#btn-toggle-morph', '#btn-toggle-fullscreen', '#btn-toggle-measure', '#btn-screenshot',
            '#btn-download-pdb', '#btn-download-zip',
            '#viewer-canvas-3dmol', '#ambient-placeholder', '#hud-structure-legend', '#hud-rmsd-container',
        ].forEach(sel => {
            expect(v.element.querySelector(sel), `missing ${sel}`).toBeTruthy();
        });
    });

    describe('3Dmol CDN failure fallback', () => {
        it('does not throw and shows a clear inline message when $3Dmol is undefined (CDN unreachable)', () => {
            const v = new Viewer3D();
            v.render();
            delete window.$3Dmol;

            expect(() => v.init3Dmol()).not.toThrow();
            expect(v.viewer).toBeNull();
            expect(v.element.querySelector('#viewer-canvas-3dmol').textContent).toContain('3D viewer failed to load');
        });

        it('does not throw and shows the same fallback message when createViewer itself throws', () => {
            window.$3Dmol.createViewer = vi.fn(() => { throw new Error('WebGL context creation failed'); });
            const v = new Viewer3D();
            v.render();

            expect(() => v.init3Dmol()).not.toThrow();
            expect(v.viewer).toBeNull();
            expect(v.element.querySelector('#viewer-canvas-3dmol').textContent).toContain('3D viewer failed to load');
        });

        it('leaves every viewer control usable (no throw) after a failed init', () => {
            delete window.$3Dmol;
            const v = new Viewer3D();
            v.render();
            v.init3Dmol();

            expect(() => v.setColorScheme('secondary')).not.toThrow();
            expect(() => v.setStyleRepresentation('stick')).not.toThrow();
            expect(() => v.toggleSpin()).not.toThrow();
            expect(() => v.toggleMeasureMode()).not.toThrow();
            expect(() => v.downloadScreenshot()).not.toThrow();
            expect(() => v.stopMorph()).not.toThrow();
        });
    });

    it('init3Dmol passes preserveDrawingBuffer: true', () => {
        makeViewer();
        expect(window.$3Dmol.createViewer).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ preserveDrawingBuffer: true })
        );
    });

    describe('loadSuperposition / loadSingleStructure regression', () => {
        it('builds structures, loads the model, and styles each chain', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            expect(v.structures).toHaveLength(2);
            expect(mockViewer.addModel).toHaveBeenCalledWith('MOCK PDB DATA', 'pdb');
            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, expect.objectContaining({ cartoon: expect.any(Object) }));
            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'B' }, expect.objectContaining({ cartoon: expect.any(Object) }));
            expect(mockViewer.zoomTo).toHaveBeenCalled();
            expect(mockViewer.render).toHaveBeenCalled();
        });

        it('loadSingleStructure uses an empty (whole-model) selector', async () => {
            const v = makeViewer();
            await v.loadSingleStructure('4RLT');

            expect(v.structures).toEqual([expect.objectContaining({ pdbId: '4RLT', mustangChain: null })]);
            expect(mockViewer.setStyle).toHaveBeenCalledWith({}, expect.objectContaining({ cartoon: expect.any(Object) }));
        });

        it('loadSingleStructure adds the model as "pdb" format for real PDB text', async () => {
            global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => 'HEADER\nATOM      1  N   MET A   1\n' });
            const v = makeViewer();
            await v.loadSingleStructure('4RLT');

            expect(mockViewer.addModel).toHaveBeenCalledWith(expect.stringContaining('ATOM'), 'pdb');
        });

        it('loadSingleStructure adds the model as "cif" format for a real mmCIF file (AlphaFold-sourced structures)', async () => {
            global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => 'data_AF-P69905-F1\n#\n_entry.id AF-P69905-F1\n' });
            const v = makeViewer();
            await v.loadSingleStructure('AF-P69905-F1');

            expect(mockViewer.addModel).toHaveBeenCalledWith(expect.stringContaining('data_'), 'cif');
        });
    });

    describe('style switcher', () => {
        it('renders 6 options and defaults to cartoon active', () => {
            const v = makeViewer();
            const options = v.element.querySelectorAll('.viewer-style-option');
            expect(options).toHaveLength(6);
            const cartoonBtn = v.element.querySelector('.viewer-style-option[data-style="cartoon"]');
            expect(cartoonBtn.classList.contains('bg-surface-raised')).toBe(true);
        });

        it('selecting a style updates currentStyle, re-applies to every loaded structure, and closes the popover', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.setStyle.mockClear();

            const details = v.element.querySelector('#viewer-style-picker');
            details.open = true;
            v.element.querySelector('.viewer-style-option[data-style="stick"]').click();

            expect(v.currentStyle).toBe('stick');
            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, expect.objectContaining({ stick: expect.any(Object) }));
            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'B' }, expect.objectContaining({ stick: expect.any(Object) }));
            expect(details.open).toBe(false);
        });
    });

    describe('color schemes', () => {
        it('selecting secondary structure sets colorscheme: ssPyMOL', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.setStyle.mockClear();

            v.element.querySelector('.viewer-colorscheme-option[data-scheme="secondary"]').click();

            expect(v.currentColorScheme).toBe('secondary');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(expect.anything(), { cartoon: expect.objectContaining({ colorscheme: 'ssPyMOL' }) });
        });

        it('selecting spectrum sets colorscheme: spectrum', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            v.element.querySelector('.viewer-colorscheme-option[data-scheme="spectrum"]').click();

            expect(v.currentColorScheme).toBe('spectrum');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(expect.anything(), { cartoon: expect.objectContaining({ colorscheme: 'spectrum' }) });
        });

        it('the confidence option is disabled with no pLDDT structures, and clicking it while disabled has no effect', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            const confBtn = v.element.querySelector('.viewer-colorscheme-option[data-scheme="confidence"]');
            expect(confBtn.disabled).toBe(true);
            confBtn.click();
            expect(v.currentColorScheme).toBe('chain');
        });

        it('the confidence option is enabled once an AF- structure is loaded', async () => {
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            const confBtn = v.element.querySelector('.viewer-colorscheme-option[data-scheme="confidence"]');
            expect(confBtn.disabled).toBe(false);
        });
    });

    describe('auto-spin', () => {
        it('toggles viewer.spin("y") / spin(false) and active-state classes', () => {
            const v = makeViewer();
            const btn = v.element.querySelector('#btn-toggle-spin');

            btn.click();
            expect(mockViewer.spin).toHaveBeenCalledWith('y');
            expect(v.isSpinning).toBe(true);
            expect(btn.classList.contains('bg-surface-raised')).toBe(true);

            btn.click();
            expect(mockViewer.spin).toHaveBeenCalledWith(false);
            expect(v.isSpinning).toBe(false);
            expect(btn.classList.contains('bg-surface-raised')).toBe(false);
        });
    });

    describe('morph animation', () => {
        it('is disabled until exactly 2 structures are loaded in a real run', async () => {
            const v = makeViewer();
            const btn = v.element.querySelector('#btn-toggle-morph');
            expect(btn.disabled).toBe(true);

            await loadTwoStructures(v);
            expect(btn.disabled).toBe(false);
        });

        it('stays disabled for a single (Discover-mode) structure', async () => {
            const v = makeViewer();
            await v.loadSingleStructure('4RLT');

            expect(v.element.querySelector('#btn-toggle-morph').disabled).toBe(true);
        });

        it('clicking plays the morph: fetches frames, addModelsAsFrames + animate, marks isMorphing', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            global.fetch.mockResolvedValue({ ok: true, text: async () => 'MORPH FRAMES PDB' });

            v.element.querySelector('#btn-toggle-morph').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(getMorphFramesUrl).toHaveBeenCalledWith('run_1', '4RLT', '3UG9', 20);
            expect(mockViewer.addModelsAsFrames).toHaveBeenCalledWith('MORPH FRAMES PDB', 'pdb');
            expect(mockViewer.animate).toHaveBeenCalledWith(expect.objectContaining({ loop: 'forward' }));
            expect(v.isMorphing).toBe(true);
            expect(v.element.querySelector('#btn-toggle-morph').classList.contains('bg-surface-raised')).toBe(true);
        });

        it('clicking again stops the animation and restores the superposition view', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            global.fetch.mockResolvedValue({ ok: true, text: async () => 'MORPH FRAMES PDB' });
            const btn = v.element.querySelector('#btn-toggle-morph');

            btn.click();
            await Promise.resolve();
            await Promise.resolve();

            global.fetch.mockResolvedValue({ ok: true, text: async () => 'MOCK PDB DATA' });
            btn.click();
            await Promise.resolve();
            await Promise.resolve();

            expect(mockViewer.stopAnimate).toHaveBeenCalled();
            expect(v.isMorphing).toBe(false);
            expect(mockViewer.addModel).toHaveBeenCalledWith('MOCK PDB DATA', 'pdb');
        });

        it('logs an error and leaves isMorphing false when the frame fetch fails', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            global.fetch.mockResolvedValue({ ok: false, statusText: 'Not Found' });

            v.element.querySelector('#btn-toggle-morph').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(v.isMorphing).toBe(false);
            expect(consoleSpy).toHaveBeenCalled();
        });
    });

    describe('fullscreen', () => {
        it('clicking the button calls requestFullscreen when not already fullscreen', () => {
            const v = makeViewer();
            v.element.querySelector('#btn-toggle-fullscreen').click();
            expect(v.element.requestFullscreen).toHaveBeenCalled();
        });

        it('a fullscreenchange event flips the icon/state and triggers a resize', async () => {
            vi.useFakeTimers();
            const v = makeViewer();
            Object.defineProperty(document, 'fullscreenElement', { value: v.element, configurable: true });

            v.element.dispatchEvent(new Event('fullscreenchange'));
            const btn = v.element.querySelector('#btn-toggle-fullscreen');
            expect(btn.querySelector('.material-symbols-outlined').textContent).toBe('fullscreen_exit');
            expect(btn.classList.contains('bg-surface-raised')).toBe(true);

            await vi.runAllTimersAsync();
            expect(mockViewer.resize).toHaveBeenCalled();

            Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });
        });
    });

    describe('click-to-inspect', () => {
        it('registers setClickable after loading a structure', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            expect(mockViewer.setClickable).toHaveBeenCalledWith({}, true, expect.any(Function));
        });

        it('invoking the click callback in inspect mode (default) adds exactly one label with residue identity', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            const callback = mockViewer.setClickable.mock.calls.at(-1)[2];
            callback({ resn: 'ALA', resi: 12, chain: 'A', x: 1, y: 2, z: 3 });

            expect(mockViewer.addLabel).toHaveBeenCalledWith(
                expect.stringContaining('ALA'),
                expect.objectContaining({ position: { x: 1, y: 2, z: 3 } })
            );
            expect(mockViewer.addLabel.mock.calls[0][0]).toContain('12');
            expect(mockViewer.addLabel.mock.calls[0][0]).toContain('A');
        });

        it('a second click removes the previous label instead of stacking', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const callback = mockViewer.setClickable.mock.calls.at(-1)[2];

            callback({ resn: 'ALA', resi: 12, chain: 'A', x: 1, y: 2, z: 3 });
            callback({ resn: 'GLY', resi: 45, chain: 'B', x: 4, y: 5, z: 6 });

            expect(mockViewer.removeLabel).toHaveBeenCalledTimes(1);
            expect(mockViewer.addLabel).toHaveBeenCalledTimes(2);
        });
    });

    describe('screenshot', () => {
        it('clicking the button calls pngURI() and triggers a download with the expected filename', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

            v.element.querySelector('#btn-screenshot').click();

            expect(mockViewer.pngURI).toHaveBeenCalled();
            expect(clickSpy).toHaveBeenCalled();
            clickSpy.mockRestore();
        });
    });

    describe('camera presets', () => {
        it('rotates to top view (90 deg x) and renders', () => {
            const v = makeViewer();
            v.setCameraPreset('top');
            expect(mockViewer.zoomTo).toHaveBeenCalled();
            expect(mockViewer.rotate).toHaveBeenCalledWith(90, 'x');
            expect(mockViewer.render).toHaveBeenCalled();
        });

        it('rotates to side view (90 deg y) and renders', () => {
            const v = makeViewer();
            v.setCameraPreset('side');
            expect(mockViewer.zoomTo).toHaveBeenCalled();
            expect(mockViewer.rotate).toHaveBeenCalledWith(90, 'y');
            expect(mockViewer.render).toHaveBeenCalled();
        });

        it('centers and zooms to front view', () => {
            const v = makeViewer();
            v.setCameraPreset('front');
            expect(mockViewer.zoomTo).toHaveBeenCalled();
            expect(mockViewer.render).toHaveBeenCalled();
        });

        it('clicking a camera preset button calls setCameraPreset', () => {
            const v = makeViewer();
            const spy = vi.spyOn(v, 'setCameraPreset');
            const topBtn = v.element.querySelector('[data-camera-preset="top"]');
            topBtn.click();
            expect(spy).toHaveBeenCalledWith('top');
        });
    });

    describe('download buttons', () => {
        it('disables download buttons when no run is loaded and enables when run is loaded', async () => {
            const v = makeViewer();
            const pdbBtn = v.element.querySelector('#btn-download-pdb');
            const zipBtn = v.element.querySelector('#btn-download-zip');
            expect(pdbBtn.disabled).toBe(true);
            expect(zipBtn.disabled).toBe(true);

            await loadTwoStructures(v);
            expect(pdbBtn.disabled).toBe(false);
            expect(zipBtn.disabled).toBe(false);
        });

        it('triggers window.open with correct URLs when clicked', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

            v.element.querySelector('#btn-download-pdb').click();
            expect(openSpy).toHaveBeenCalledWith('http://mock/results/run_1/alignment.pdb', '_blank');

            v.element.querySelector('#btn-download-zip').click();
            expect(openSpy).toHaveBeenCalledWith('http://mock/api/report/zip?run_id=run_1', '_blank');

            openSpy.mockRestore();
        });
    });

    describe('measurement tool', () => {
        function getClickCallback() {
            return mockViewer.setClickable.mock.calls.at(-1)[2];
        }

        it('toggling the button sets interactionMode to measure', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.element.querySelector('#btn-toggle-measure').click();
            expect(v.interactionMode).toBe('measure');
        });

        it('first click stores a marker and does not draw a line yet', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.element.querySelector('#btn-toggle-measure').click();
            const callback = getClickCallback();

            callback({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });

            expect(v.measurePoints).toHaveLength(1);
            expect(mockViewer.addLabel).toHaveBeenCalledWith('A', expect.any(Object));
            expect(mockViewer.addLine).not.toHaveBeenCalled();
        });

        it('second click computes the correct distance and draws a connector + midpoint label', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.element.querySelector('#btn-toggle-measure').click();
            const callback = getClickCallback();

            callback({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
            callback({ resn: 'GLY', resi: 2, chain: 'A', x: 3, y: 4, z: 0 });

            expect(v.measurePoints).toHaveLength(2);
            expect(mockViewer.addLine).toHaveBeenCalledTimes(1);
            const distanceLabelText = mockViewer.addLabel.mock.calls.find(c => c[0].includes('Å'))[0];
            expect(distanceLabelText).toContain('5.00');
        });

        it('a third click clears the completed pair and starts a fresh measurement', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.element.querySelector('#btn-toggle-measure').click();
            const callback = getClickCallback();

            callback({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
            callback({ resn: 'GLY', resi: 2, chain: 'A', x: 3, y: 4, z: 0 });
            mockViewer.removeAllLabels.mockClear();
            mockViewer.removeAllShapes.mockClear();

            callback({ resn: 'SER', resi: 3, chain: 'A', x: 9, y: 9, z: 9 });

            expect(mockViewer.removeAllLabels).toHaveBeenCalled();
            expect(mockViewer.removeAllShapes).toHaveBeenCalled();
            expect(v.measurePoints).toHaveLength(1);
            expect(v.measurePoints[0].resi).toBe(3);
        });

        it('toggling measure mode off clears in-progress measurement state', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const measureBtn = v.element.querySelector('#btn-toggle-measure');
            measureBtn.click();
            getClickCallback()({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
            expect(v.measurePoints).toHaveLength(1);

            measureBtn.click();

            expect(v.interactionMode).toBe('inspect');
            expect(v.measurePoints).toHaveLength(0);
        });

        it('while in measure mode, clicks do not add inspect labels', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.element.querySelector('#btn-toggle-measure').click();
            mockViewer.addLabel.mockClear();

            getClickCallback()({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });

            expect(v.inspectLabelHandle).toBeNull();
        });
    });

    describe('existing ghost/highlight behavior', () => {
        it('showLigandBindingSite ghosts all structures then highlights contact residues', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.setStyle.mockClear();

            v.showLigandBindingSite(0, 'HEM_A_1', [{ aligned_resi: 5 }, { aligned_resi: 8 }]);

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, expect.objectContaining({ cartoon: expect.objectContaining({ opacity: 0.3 }) }));
            expect(mockViewer.addStyle).toHaveBeenCalledTimes(2);
            expect(mockViewer.zoomTo).toHaveBeenCalledWith({ chain: 'A', resi: [5, 8] });
        });

        it('showLigandBindingSite applies hydrophobicity or charge color schemes when specified', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.addStyle.mockClear();

            v.showLigandBindingSite(0, 'HEM_A_1', [{ resn: 'LEU', aligned_resi: 5 }], 'hydrophobicity');
            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'A', resi: 5 }, expect.objectContaining({
                stick: expect.objectContaining({ color: '#EAB308' })
            }));

            mockViewer.addStyle.mockClear();
            v.showLigandBindingSite(0, 'HEM_A_1', [{ resn: 'ASP', aligned_resi: 8 }], 'charge');
            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'A', resi: 8 }, expect.objectContaining({
                stick: expect.objectContaining({ color: '#EF4444' })
            }));
        });

        it('highlightResidue ghosts then highlights one residue in amber', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.setStyle.mockClear();

            v.highlightResidue(1, 'B', 10, 7);

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'B' }, expect.objectContaining({ cartoon: expect.objectContaining({ opacity: 0.35 }) }));
            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'B', resi: 7 }, expect.objectContaining({
                cartoon: expect.objectContaining({ color: '#F59E0B' }),
            }));
        });

        it('highlightResidues ghosts once then highlights every match in the map', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            v.highlightResidues({ A: [1, 2], B: [3] });

            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'A', resi: [1, 2] }, expect.any(Object));
            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'B', resi: [3] }, expect.any(Object));
        });
    });

    describe('surface toggle and reset view', () => {
        it('toggling surface on adds a SAS surface, toggling off removes it', () => {
            const v = makeViewer();
            const btn = v.element.querySelector('#btn-toggle-surface');

            btn.click();
            expect(mockViewer.addSurface).toHaveBeenCalledWith('SAS', expect.objectContaining({ opacity: 0.45 }));
            expect(v.isSurfaceVisible).toBe(true);

            btn.click();
            expect(mockViewer.removeAllSurfaces).toHaveBeenCalled();
            expect(v.isSurfaceVisible).toBe(false);
        });

        it('reset-view button re-centers the camera', () => {
            const v = makeViewer();
            v.element.querySelector('#btn-reset-view').click();
            expect(mockViewer.zoomTo).toHaveBeenCalled();
            expect(mockViewer.render).toHaveBeenCalled();
        });
    });

    describe('fullscreen exit', () => {
        it('clicking the button while already fullscreen calls exitFullscreen', () => {
            const v = makeViewer();
            Object.defineProperty(document, 'fullscreenElement', { value: v.element, configurable: true });

            v.element.querySelector('#btn-toggle-fullscreen').click();

            expect(document.exitFullscreen).toHaveBeenCalled();
            Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });
        });
    });

    describe('style switcher - remaining representations', () => {
        it('selecting sphere applies a scale-based size param', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.setStyleRepresentation('sphere');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(expect.anything(), { sphere: expect.objectContaining({ scale: 0.3 }) });
        });

        it('selecting line applies a linewidth-based size param', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.setStyleRepresentation('line');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(expect.anything(), { line: expect.objectContaining({ linewidth: 2 }) });
        });
    });

    describe('pLDDT confidence color scheme', () => {
        it('applies a B-factor gradient for a pLDDT structure with numeric B-factors', async () => {
            const v = makeViewer();
            mockViewer.getModel.mockReturnValue({ selectedAtoms: vi.fn(() => [{ b: 40 }, { b: 90 }]) });
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            v.setColorScheme('confidence');

            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                { cartoon: expect.objectContaining({ colorscheme: { prop: 'b', gradient: 'roygb', min: 0, max: 100 } }) }
            );
        });

        it('falls back to identity color for a non-pLDDT structure even in confidence mode', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            v.setColorScheme('confidence');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('falls back to identity color for a pLDDT structure with no numeric B-factors', async () => {
            const v = makeViewer();
            mockViewer.getModel.mockReturnValue({ selectedAtoms: vi.fn(() => []) });
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            v.setColorScheme('confidence');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });
    });

    describe('AlphaMissense mutation-tolerance color scheme', () => {
        it('fetches tolerance for every structure and applies a colorfunc once loaded', async () => {
            fetchMutationTolerance.mockResolvedValue({
                tolerance: { accession: 'P69905', per_residue_average: { 10: 0.9 } },
            });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('missense');

            expect(fetchMutationTolerance).toHaveBeenCalledWith('4RLT', 'A');
            expect(fetchMutationTolerance).toHaveBeenCalledWith('3UG9', 'B');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                { cartoon: expect.objectContaining({ colorfunc: expect.any(Function) }) }
            );
        });

        it('colors a residue with tolerance data and falls back to a neutral color otherwise', async () => {
            fetchMutationTolerance.mockResolvedValue({
                tolerance: { accession: 'P69905', per_residue_average: { 10: 1 } },
            });
            const v = makeViewer();
            await loadTwoStructures(v);
            await v.setColorScheme('missense');

            const [, styleArg] = mockViewer.setStyle.mock.calls[mockViewer.setStyle.mock.calls.length - 1];
            const colorfunc = styleArg.cartoon.colorfunc;
            expect(colorfunc({ resi: 10 })).toBe('#b23a3a');
            expect(colorfunc({ resi: 999 })).toBe('#4B5563');
        });

        it('falls back to identity color when no tolerance data resolves for any structure', async () => {
            fetchMutationTolerance.mockResolvedValue({ tolerance: { accession: null, per_residue_average: {} } });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('missense');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('does not re-fetch tolerance data already cached for a structure', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('missense');
            fetchMutationTolerance.mockClear();
            await v.setColorScheme('missense');

            expect(fetchMutationTolerance).not.toHaveBeenCalled();
        });

        it('handles a fetch failure gracefully by falling back to identity color', async () => {
            fetchMutationTolerance.mockRejectedValue(new Error('boom'));
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('missense');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });
    });

    describe('InterPro domain color scheme', () => {
        it('fetches annotation for every structure and applies a colorfunc once loaded', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { domains: [{ highlight_chains: { A: [10, 11, 12] } }] },
            });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('domain');

            expect(fetchAnnotations).toHaveBeenCalledWith('4RLT', 'A');
            expect(fetchAnnotations).toHaveBeenCalledWith('3UG9', 'B');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                { cartoon: expect.objectContaining({ colorfunc: expect.any(Function) }) }
            );
        });

        it('gives each domain a distinct color and falls back to a neutral color outside any domain', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    domains: [
                        { highlight_chains: { A: [10] } },
                        { highlight_chains: { A: [20] } },
                    ],
                },
            });
            const v = makeViewer();
            await loadTwoStructures(v);
            await v.setColorScheme('domain');

            const [, styleArg] = mockViewer.setStyle.mock.calls[mockViewer.setStyle.mock.calls.length - 1];
            const colorfunc = styleArg.cartoon.colorfunc;
            const colorForDomain0 = colorfunc({ resi: 10 });
            const colorForDomain1 = colorfunc({ resi: 20 });
            expect(colorForDomain0).not.toBe(colorForDomain1);
            expect(colorfunc({ resi: 999 })).toBe('#4B5563');
        });

        it('falls back to identity color when no domain data resolves for any structure', async () => {
            fetchAnnotations.mockResolvedValue({ annotation: { domains: [] } });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('domain');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('does not re-fetch annotation already cached for a structure', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('domain');
            fetchAnnotations.mockClear();
            await v.setColorScheme('domain');

            expect(fetchAnnotations).not.toHaveBeenCalled();
        });

        it('handles a fetch failure gracefully by falling back to identity color', async () => {
            fetchAnnotations.mockRejectedValue(new Error('boom'));
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('domain');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });
    });

    describe('sequence disorder (MobiDB) color scheme', () => {
        it('fetches disorder prediction for every structure and applies a colorfunc once loaded', async () => {
            fetchDisorderPrediction.mockResolvedValue({
                disorder: { per_residue_score: { 10: 0.8 } },
            });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('disorder');

            expect(fetchDisorderPrediction).toHaveBeenCalledWith('4RLT', 'A');
            expect(fetchDisorderPrediction).toHaveBeenCalledWith('3UG9', 'B');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                { cartoon: expect.objectContaining({ colorfunc: expect.any(Function) }) }
            );
        });

        it('colors a high-disorder residue differently from a low-disorder one and falls back to neutral outside any known residue', async () => {
            fetchDisorderPrediction.mockResolvedValue({
                disorder: { per_residue_score: { 10: 0.9, 20: 0.1 } },
            });
            const v = makeViewer();
            await loadTwoStructures(v);
            await v.setColorScheme('disorder');

            const [, styleArg] = mockViewer.setStyle.mock.calls[mockViewer.setStyle.mock.calls.length - 1];
            const colorfunc = styleArg.cartoon.colorfunc;
            expect(colorfunc({ resi: 10 })).not.toBe(colorfunc({ resi: 20 }));
            expect(colorfunc({ resi: 999 })).toBe('#4B5563');
        });

        it('falls back to identity color when no disorder data resolves for any structure', async () => {
            fetchDisorderPrediction.mockResolvedValue({ disorder: { per_residue_score: {} } });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('disorder');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('does not re-fetch disorder data already cached for a structure', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('disorder');
            fetchDisorderPrediction.mockClear();
            await v.setColorScheme('disorder');

            expect(fetchDisorderPrediction).not.toHaveBeenCalled();
        });

        it('handles a fetch failure gracefully by falling back to identity color', async () => {
            fetchDisorderPrediction.mockRejectedValue(new Error('boom'));
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('disorder');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });
    });

    describe('predicted flexibility (GNM) color scheme', () => {
        it('fetches flexibility for every structure (keyed by residue number, using currentRunId) and applies a colorfunc once loaded', async () => {
            fetchFlexibility.mockResolvedValue({
                flexibility: { residue_numbers: [10, 20], flexibility: [0.9, 0.1], b_factor: null },
            });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('flexibility');

            expect(fetchFlexibility).toHaveBeenCalledWith('4RLT', 'run_1');
            expect(fetchFlexibility).toHaveBeenCalledWith('3UG9', 'run_1');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                { cartoon: expect.objectContaining({ colorfunc: expect.any(Function) }) }
            );
        });

        it('colors a high-flexibility residue differently from a low-flexibility one and falls back to neutral outside any known residue', async () => {
            fetchFlexibility.mockResolvedValue({
                flexibility: { residue_numbers: [10, 20], flexibility: [0.9, 0.1], b_factor: null },
            });
            const v = makeViewer();
            await loadTwoStructures(v);
            await v.setColorScheme('flexibility');

            const [, styleArg] = mockViewer.setStyle.mock.calls[mockViewer.setStyle.mock.calls.length - 1];
            const colorfunc = styleArg.cartoon.colorfunc;
            expect(colorfunc({ resi: 10 })).not.toBe(colorfunc({ resi: 20 }));
            expect(colorfunc({ resi: 999 })).toBe('#4B5563');
        });

        it('falls back to identity color when no flexibility data resolves for any structure', async () => {
            fetchFlexibility.mockResolvedValue({
                flexibility: { residue_numbers: [], flexibility: [], b_factor: null },
            });
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('flexibility');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('does not re-fetch flexibility data already cached for a structure', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('flexibility');
            fetchFlexibility.mockClear();
            await v.setColorScheme('flexibility');

            expect(fetchFlexibility).not.toHaveBeenCalled();
        });

        it('handles a fetch failure gracefully by falling back to identity color', async () => {
            fetchFlexibility.mockRejectedValue(new Error('boom'));
            const v = makeViewer();
            await loadTwoStructures(v);

            await v.setColorScheme('flexibility');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });
    });

    describe('PAE-derived domain color scheme', () => {
        it('fetches PAE domains only for AlphaFold-sourced structures and applies a colorfunc once loaded', async () => {
            fetchPaeDomains.mockResolvedValue({ domains: [[10, 11], [20, 21]] });
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            await v.setColorScheme('pae-domains');

            expect(fetchPaeDomains).toHaveBeenCalledWith('AF-P69905-F1');
            expect(fetchPaeDomains).not.toHaveBeenCalledWith('3UG9');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                { cartoon: expect.objectContaining({ colorfunc: expect.any(Function) }) }
            );
        });

        it('colors each detected domain differently and falls back to neutral outside any known residue', async () => {
            fetchPaeDomains.mockResolvedValue({ domains: [[10, 11], [20, 21]] });
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);
            await v.setColorScheme('pae-domains');

            const [, styleArg] = mockViewer.setStyle.mock.calls.filter(([selector]) => selector.chain === 'A').pop();
            const colorfunc = styleArg.cartoon.colorfunc;
            expect(colorfunc({ resi: 10 })).not.toBe(colorfunc({ resi: 20 }));
            expect(colorfunc({ resi: 999 })).toBe('#4B5563');
        });

        it('falls back to identity color when no domain split resolves for any AlphaFold structure', async () => {
            fetchPaeDomains.mockResolvedValue({ domains: [] });
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            await v.setColorScheme('pae-domains');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('does not re-fetch PAE domains already cached for a structure', async () => {
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            await v.setColorScheme('pae-domains');
            fetchPaeDomains.mockClear();
            await v.setColorScheme('pae-domains');

            expect(fetchPaeDomains).not.toHaveBeenCalled();
        });

        it('handles a fetch failure gracefully by falling back to identity color', async () => {
            fetchPaeDomains.mockRejectedValue(new Error('boom'));
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            await v.setColorScheme('pae-domains');

            expect(mockViewer.setStyle).toHaveBeenCalledWith({ chain: 'A' }, { cartoon: expect.objectContaining({ color: expect.any(String) }) });
        });

        it('the pae-domains option is disabled with no AlphaFold-sourced structure loaded', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            const btn = v.element.querySelector('.viewer-colorscheme-option[data-scheme="pae-domains"]');
            expect(btn.disabled).toBe(true);
        });

        it('the pae-domains option is enabled once an AF- structure is loaded', async () => {
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['AF-P69905-F1', '3UG9'], {}, null);

            const btn = v.element.querySelector('.viewer-colorscheme-option[data-scheme="pae-domains"]');
            expect(btn.disabled).toBe(false);
        });
    });

    describe('line-style ghosting fallback', () => {
        it('dims the color toward the background instead of relying on opacity alone', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.setStyleRepresentation('line');
            mockViewer.setStyle.mockClear();

            v.highlightResidue(0, 'A', 10, 5);

            const [, styleArg] = mockViewer.setStyle.mock.calls[0];
            expect(styleArg.line.color).not.toBe('#8B5CF6');
            expect(styleArg.line.opacity).toBe(0.35);
        });
    });

    describe('RMSD HUD math', () => {
        it('computes the mean RMSD for a 2-structure run with a real matrix', async () => {
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['4RLT', '3UG9'], {}, { index: ['4RLT', '3UG9'], data: [[0, 2.5], [2.5, 0]] });

            expect(v.element.querySelector('#hud-rmsd-container').textContent).toContain('2.50');
        });

        it('shows every pairwise value for a 3+ structure run', async () => {
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['A', 'B', 'C'], {}, { index: ['A', 'B', 'C'], data: [[0, 1, 2], [1, 0, 3], [2, 3, 0]] });

            const text = v.element.querySelector('#hud-rmsd-container').textContent;
            expect(text).toContain('Pairwise RMSD');
            expect(text).toContain('1.00');
            expect(text).toContain('2.00');
            expect(text).toContain('3.00');
        });
    });

    describe('load failure handling', () => {
        it('loadSuperposition logs an error when the fetch response is not ok', async () => {
            global.fetch.mockResolvedValue({ ok: false, statusText: 'Not Found' });
            const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const v = makeViewer();

            await loadTwoStructures(v);

            expect(errSpy).toHaveBeenCalled();
        });

        it('loadSingleStructure logs an error when the fetch response is not ok', async () => {
            global.fetch.mockResolvedValue({ ok: false, statusText: 'Not Found' });
            const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const v = makeViewer();

            await v.loadSingleStructure('4RLT');

            expect(errSpy).toHaveBeenCalled();
        });
    });

    describe('edge cases for ghost/highlight zoom targets', () => {
        it('showLigandBindingSite with no mappable interactions zooms to the whole model instead of an empty selection', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.zoomTo.mockClear();

            v.showLigandBindingSite(0, 'HEM_A_1', [{ aligned_resi: null }]);

            expect(mockViewer.zoomTo).toHaveBeenCalledWith();
        });

        it('highlightResidue with no aligned_resi mapping avoids selecting a bogus residue', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.zoomTo.mockClear();

            v.highlightResidue(0, 'A', 10, null);

            expect(mockViewer.zoomTo).toHaveBeenCalledWith();
        });

        it('highlightResidues with an empty map zooms to the whole model', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.zoomTo.mockClear();

            v.highlightResidues({});

            expect(mockViewer.zoomTo).toHaveBeenCalledWith();
        });
    });

    describe('inspect label cleared by entering measure mode', () => {
        it('removes an existing inspect label when switching to measure mode', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const callback = mockViewer.setClickable.mock.calls.at(-1)[2];
            callback({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
            expect(v.inspectLabelHandle).not.toBeNull();
            mockViewer.removeLabel.mockClear();

            v.element.querySelector('#btn-toggle-measure').click();

            expect(mockViewer.removeLabel).toHaveBeenCalled();
        });

        it('inspect click with no atom (clicked empty space) clears without adding a new label', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            const callback = mockViewer.setClickable.mock.calls.at(-1)[2];
            callback({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
            mockViewer.addLabel.mockClear();

            callback(null);

            expect(v.inspectLabelHandle).toBeNull();
            expect(mockViewer.addLabel).not.toHaveBeenCalled();
        });
    });

    describe('measurement connector fallback', () => {
        it('uses addCylinder when addLine is not available', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            delete mockViewer.addLine;
            mockViewer.addCylinder = vi.fn(() => ({ id: 'cyl' }));
            v.element.querySelector('#btn-toggle-measure').click();
            const callback = mockViewer.setClickable.mock.calls.at(-1)[2];

            callback({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
            callback({ resn: 'GLY', resi: 2, chain: 'A', x: 3, y: 4, z: 0 });

            expect(mockViewer.addCylinder).toHaveBeenCalledTimes(1);
        });
    });

    describe('guards on a viewer that never got a 3Dmol instance', () => {
        function makeUninitializedViewer() {
            const v = new Viewer3D();
            v.render();
            return v;
        }

        it('every viewer-dependent method no-ops instead of throwing', () => {
            const v = makeUninitializedViewer();
            expect(() => {
                v.toggleSpin();
                v.downloadScreenshot();
                v.showLigandBindingSite(0, 'HEM', []);
                v.highlightResidue(0, 'A', 1, 1);
                v.highlightResidues({ A: [1] });
                v.resetCartoonStyles();
                v._handleInspectClick({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
                v._handleMeasureClick({ resn: 'ALA', resi: 1, chain: 'A', x: 0, y: 0, z: 0 });
                v._wireClickHandler();
                v.reset();
            }).not.toThrow();
        });

        it('loadSuperposition/loadSingleStructure lazily call init3Dmol when no viewer exists yet', async () => {
            const v = makeUninitializedViewer();
            expect(v.viewer).toBeNull();

            await v.loadSuperposition('run_1', ['4RLT', '3UG9'], {}, null);

            expect(v.viewer).not.toBeNull();
            expect(window.$3Dmol.createViewer).toHaveBeenCalled();
        });
    });

    describe('window resize', () => {
        it('resizes the viewer on a window resize event', () => {
            makeViewer();
            window.dispatchEvent(new Event('resize'));
            expect(mockViewer.resize).toHaveBeenCalled();
        });
    });

    describe('ESM Atlas pLDDT detection', () => {
        it('treats an ESM- accession as a pLDDT structure too', async () => {
            const v = makeViewer();
            await v.loadSuperposition('run_1', ['ESM-MGYP002537940442', '3UG9'], {}, null);

            expect(v.hasPlddtStructures()).toBe(true);
        });
    });

    describe('confidence coloring on a single (non-aligned) structure', () => {
        it('applies the B-factor gradient using the whole-model selector', async () => {
            const v = makeViewer();
            mockViewer.getModel.mockReturnValue({ selectedAtoms: vi.fn(() => [{ b: 10 }, { b: 80 }]) });
            await v.loadSingleStructure('AF-P69905-F1');

            v.setColorScheme('confidence');

            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                {},
                { cartoon: expect.objectContaining({ colorscheme: { prop: 'b', gradient: 'roygb', min: 0, max: 100 } }) }
            );
        });
    });

    describe('ghost/highlight with an out-of-range structure index', () => {
        it('showLigandBindingSite falls back to chain A and a default color when the index is invalid', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            v.showLigandBindingSite(99, 'HEM', [{ aligned_resi: 5 }]);

            expect(mockViewer.addStyle).toHaveBeenCalledWith(
                { chain: 'A', resi: 5 },
                expect.objectContaining({ cartoon: expect.objectContaining({ color: '#8B5CF6' }) })
            );
        });

        it('highlightResidue falls back to the given raw chain when the index is invalid', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            v.highlightResidue(99, 'Z', 10, 7);

            expect(mockViewer.zoomTo).toHaveBeenCalledWith({ chain: 'Z', resi: 7 });
        });
    });

    describe('onAtomSelect callback', () => {
        it('invokes onAtomSelect when an atom is inspected', async () => {
            const onAtomSelect = vi.fn();
            const v = new Viewer3D({ onAtomSelect });
            v.render();
            v.init3Dmol();

            v._handleInspectClick({ chain: 'A', resi: 12, resn: 'VAL', x: 1, y: 2, z: 3 });

            expect(onAtomSelect).toHaveBeenCalledWith({ chain: 'A', resi: 12, resn: 'VAL', x: 1, y: 2, z: 3 });
        });
    });

    describe('highlightResidues with a missing or sparse chain mapping', () => {
        it('tolerates a null/undefined chainMapping', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);

            expect(() => v.highlightResidues(undefined)).not.toThrow();
            expect(mockViewer.zoomTo).toHaveBeenCalledWith();
        });

        it('skips a chain entry with an empty residue list', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.addStyle.mockClear();

            v.highlightResidues({ A: [], B: [3] });

            expect(mockViewer.addStyle).toHaveBeenCalledTimes(1);
            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'B', resi: [3] }, expect.any(Object));
        });
    });

    describe('reset on a viewer that was never loaded or spinning', () => {
        it('is a no-op-safe reset from the default state', () => {
            const v = makeViewer();
            expect(() => v.reset()).not.toThrow();
            expect(v.isSpinning).toBe(false);
        });
    });

    describe('reset', () => {
        it('restores the ambient placeholder, empty HUD, and default style/color/spin/measure state', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            v.setStyleRepresentation('stick');
            v.setColorScheme('spectrum');
            v.toggleSpin();
            v.element.querySelector('#btn-toggle-measure').click();

            v.reset();

            expect(v.structures).toEqual([]);
            expect(v.currentStyle).toBe('cartoon');
            expect(v.currentColorScheme).toBe('chain');
            expect(v.interactionMode).toBe('inspect');
            expect(v.isSpinning).toBe(false);
            expect(mockViewer.spin).toHaveBeenLastCalledWith(false);
            expect(v.element.querySelector('#ambient-placeholder').style.display).toBe('flex');
        });
    });

    describe('readable toolbar labels and mode indicator', () => {
        it('renders readable text labels on viewer controls', () => {
            const v = makeViewer();
            const headerText = v.element.querySelector('.border-b').textContent;

            ['Style', 'Color', 'Surface', 'Measure', 'Morph', 'Spin', 'Reset', 'PNG', 'PDB', 'ZIP'].forEach(label => {
                expect(headerText).toContain(label);
            });
        });

        it('updates #viewer-mode-badge between Inspect mode and Measure mode, and resets back on reset()', () => {
            const v = makeViewer();
            const badge = v.element.querySelector('#viewer-mode-badge');
            const measureBtn = v.element.querySelector('#btn-toggle-measure');

            expect(badge.textContent).toBe('Inspect mode');

            measureBtn.click();
            expect(badge.textContent).toBe('Measure: click 2 atoms');

            v.reset();
            expect(badge.textContent).toBe('Inspect mode');
        });
    });

    describe('Pro 3D Studio, Single-Structure Mode & Story Tours', () => {
        it('enables PDB download for a single loaded structure and shows error banner on failed fetch', async () => {
            const v = makeViewer();
            await v.loadSingleStructure('4HHB');
            expect(v.element.querySelector('#btn-download-pdb').disabled).toBe(false);
            expect(v.element.querySelector('#btn-download-zip').disabled).toBe(true);

            global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404, statusText: 'Not Found' });
            await v.loadSingleStructure('9ZZZ');
            expect(v.element.querySelector('#viewer-error-banner').classList.contains('hidden')).toBe(false);
        });

        it('supports ballstick style, element/hydrophobicity/charge schemes, and studio background toggle', async () => {
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.setStyle.mockClear();

            v.setStyleRepresentation('ballstick');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                expect.objectContaining({ stick: expect.any(Object), sphere: expect.any(Object) })
            );

            await v.setColorScheme('element');
            expect(mockViewer.setStyle).toHaveBeenCalledWith(
                { chain: 'A' },
                expect.objectContaining({ stick: expect.objectContaining({ colorscheme: 'Jmol' }) })
            );

            const bgSelect = v.element.querySelector('#select-canvas-bg');
            bgSelect.value = '#FFFFFF';
            bgSelect.dispatchEvent(new Event('change'));
            expect(mockViewer.setBackgroundColor).toHaveBeenCalledWith('#FFFFFF');
        });

        it('plays and exits a Guided 3D Story Tour', async () => {
            const v = makeViewer();
            await v.playStoryTour({
                id: 'test-tour',
                title: 'Glowing Test',
                pdbId: '1EMA',
                icon: 'flare',
                chapters: [
                    { title: 'Ch 1', kidStory: 'Hello world story', deepDive: 'Science note', cameraAction: { zoomAll: true } },
                ],
            });
            expect(v.element.querySelector('#hud-story-tour').classList.contains('hidden')).toBe(false);
            v.exitStoryTour();
            expect(v.element.querySelector('#hud-story-tour').classList.contains('hidden')).toBe(true);
        });

        it('exercises studio controls, surface options, slab clipping, ortho camera, zoom, HUD toggles, and single-structure ligand/residue focus', async () => {
            const v = makeViewer();
            v.setDefaultStyle('stick');
            expect(v.currentStyle).toBe('stick');
            v.setDefaultStyle('cartoon');

            mockViewer.setSlab = vi.fn();
            mockViewer.setProjection = vi.fn();
            mockViewer.zoom = vi.fn();
            mockViewer.getView = vi.fn(() => [0, 0, 0, 1, 0, 0, 0, 1]);
            mockViewer.setView = vi.fn();
            mockViewer.getModel.mockReturnValue({
                selectedAtoms: vi.fn((sel) => {
                    if (sel?.resn === 'ATP') return [{ resn: 'ATP', resi: 400, chain: 'A', hetflag: true, b: 22 }];
                    return [
                        { resn: 'ALA', resi: 1, chain: 'A', atom: 'CA', hetflag: false, b: 15 },
                        { resn: 'GLY', resi: 2, chain: 'B', atom: 'CA', hetflag: false, b: 35 },
                    ];
                }),
            });

            await v.loadSingleStructure('1ATP', 'B');
            expect(mockViewer.zoomTo).toHaveBeenCalledWith({ chain: 'B' });

            v.focusSingleChain('A');
            expect(mockViewer.zoomTo).toHaveBeenCalledWith({ chain: 'A' });
            v.focusSingleChain(null);

            const visBtn = v.element.querySelector('.hud-vis-toggle');
            expect(visBtn).not.toBeNull();
            visBtn.click();
            expect(v.hiddenKeys.size).toBe(1);
            v.element.querySelector('.hud-vis-toggle').click();
            expect(v.hiddenKeys.size).toBe(0);

            v.showLigandBindingSite(0, 'ATP_A_400', [{ resn: 'LYS', chain: 'A', resi: 72 }], 'hydrophobicity');
            expect(mockViewer.addStyle).toHaveBeenCalledWith(expect.objectContaining({ resn: 'ATP' }), expect.any(Object));
            v.highlightResidue(0, 'A', 72, null);
            expect(mockViewer.zoomTo).toHaveBeenCalledWith({ chain: 'A', resi: 72 });

            await v.setColorScheme('hydrophobicity');
            await v.setColorScheme('charge');
            await v.setColorScheme('bfactor');
            v.setStyleRepresentation('cross');

            v.element.querySelector('#btn-toggle-surface').click();
            const surfType = v.element.querySelector('#select-surface-type');
            surfType.value = 'VDW';
            surfType.dispatchEvent(new Event('change'));
            const surfColor = v.element.querySelector('#select-surface-color');
            surfColor.value = 'hydrophobicity';
            surfColor.dispatchEvent(new Event('change'));
            surfColor.value = 'charge';
            surfColor.dispatchEvent(new Event('change'));
            const opSlider = v.element.querySelector('#slider-surface-opacity');
            opSlider.value = '60';
            opSlider.dispatchEvent(new Event('input'));

            const slabSlider = v.element.querySelector('#slider-slab-clip');
            slabSlider.value = '40';
            slabSlider.dispatchEvent(new Event('input'));
            slabSlider.value = '0';
            slabSlider.dispatchEvent(new Event('input'));
            expect(mockViewer.setSlab).toHaveBeenCalled();

            const orthoChk = v.element.querySelector('#chk-ortho-camera');
            orthoChk.checked = true;
            orthoChk.dispatchEvent(new Event('change'));
            expect(mockViewer.setProjection).toHaveBeenCalledWith('orthographic');

            v.element.querySelector('#btn-zoom-in').click();
            v.element.querySelector('#btn-zoom-out').click();
            expect(mockViewer.zoom).toHaveBeenCalledWith(1.25);
            expect(mockViewer.zoom).toHaveBeenCalledWith(0.8);

            const hetChk = v.element.querySelector('#chk-show-hetatms');
            hetChk.checked = false;
            hetChk.dispatchEvent(new Event('change'));
            const watChk = v.element.querySelector('#chk-show-waters');
            watChk.checked = true;
            watChk.dispatchEvent(new Event('change'));
            const fastChk = v.element.querySelector('#chk-fast-backbone');
            fastChk.checked = true;
            fastChk.dispatchEvent(new Event('change'));

            const hudChk = v.element.querySelector('#chk-hide-hud');
            hudChk.checked = true;
            hudChk.dispatchEvent(new Event('change'));
            expect(v.hudHidden).toBe(true);

            v.setCameraPreset('back');
            v.setCameraPreset('bottom');
            expect(mockViewer.setView).toHaveBeenCalled();

            v.element.querySelector('#btn-screenshot-hidpi').click();
            v.element.querySelector('#btn-clear-annotations').click();
        });

        it('steps through hetatm, residue, and surface story tour chapters and handles ambient quick sample click', async () => {
            const onQuickPreviewPdb = vi.fn();
            const v = new Viewer3D({ onQuickPreviewPdb });
            v.render();
            v.init3Dmol();

            v.element.querySelector('.ambient-sample-btn[data-sample-pdb="1EMA"]').click();
            expect(onQuickPreviewPdb).toHaveBeenCalledWith('1EMA');

            await v.playStoryTour({
                id: 'multi',
                title: 'Multi Step Tour',
                pdbId: '1ATP',
                icon: 'flare',
                chapters: [
                    { title: '1', kidStory: 'Step 1', deepDive: 'D1', cameraAction: { style: 'cartoon', colorScheme: 'spectrum', showHetatms: true, focusHetatm: 'ATP', fallbackResi: [72], chain: 'A', ghostOpacity: 0.3, surface: true } },
                    { title: '2', kidStory: 'Step 2', deepDive: 'D2', cameraAction: { focusResi: [72], chain: 'A', surface: false } },
                ],
            });
            expect(v.isSurfaceVisible).toBe(true);
            v.element.querySelector('#story-tour-next-btn').click();
            expect(v.isSurfaceVisible).toBe(false);
            v.element.querySelector('#story-tour-prev-btn').click();
            v.element.querySelector('#story-tour-close-btn').click();
            expect(v.activeTour).toBeNull();
        });

        it('keeps outer viewer overflow-visible, toolbar above canvas, and docks tour/inspect drawers below canvas', async () => {
            const v = makeViewer();
            document.body.appendChild(v.element);

            expect(v.element.className).toContain('overflow-visible');
            expect(v.element.querySelector('#viewer-toolbar').className).toContain('z-40');
            expect(v.element.querySelector('[id="3d-canvas-container"]').className).toContain('z-10');

            // Empty HUD hides both corner legends to avoid idle clutter
            expect(v.element.querySelector('#hud-structure-legend').classList.contains('hidden')).toBe(true);
            expect(v.element.querySelector('#hud-rmsd-container').classList.contains('hidden')).toBe(true);

            // Tour drawer sits inside #viewer-bottom-drawer outside canvas container
            const drawer = v.element.querySelector('#viewer-bottom-drawer');
            expect(drawer.querySelector('#hud-story-tour')).not.toBeNull();
            expect(drawer.querySelector('#hud-inspect-card')).not.toBeNull();

            // Opening a second dropdown closes the first; outside click & Escape close open pickers
            const stylePicker = v.element.querySelector('#viewer-style-picker');
            const colorPicker = v.element.querySelector('#viewer-colorscheme-picker');
            stylePicker.open = true;
            stylePicker.dispatchEvent(new Event('toggle'));
            expect(stylePicker.open).toBe(true);

            colorPicker.open = true;
            colorPicker.dispatchEvent(new Event('toggle'));
            expect(stylePicker.open).toBe(false);
            expect(colorPicker.open).toBe(true);

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            expect(colorPicker.open).toBe(false);

            stylePicker.open = true;
            document.body.click();
            expect(stylePicker.open).toBe(false);

            // Single-structure keeps RMSD box hidden while showing legend
            await v.loadSingleStructure('1EMA');
            expect(v.element.querySelector('#hud-structure-legend').classList.contains('hidden')).toBe(false);
            expect(v.element.querySelector('#hud-rmsd-container').classList.contains('hidden')).toBe(true);

            v.destroy();
            v.element.remove();
        });

        it('computes half-span bounds, resets transient morph/spin state, and resets unsupported schemes on load', async () => {
            const v = makeViewer();
            mockViewer.getModel.mockReturnValue({
                selectedAtoms: vi.fn(() => [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }]),
            });
            expect(v._getModelHalfSpan()).toBeCloseTo(55, 1);

            v.isSpinning = true;
            v.isMorphing = true;
            v.stopAnimate = vi.fn();
            mockViewer.stopAnimate = vi.fn();
            v._resetTransientViewerState();
            expect(v.isSpinning).toBe(false);
            expect(v.isMorphing).toBe(false);

            v.currentColorScheme = 'confidence';
            await v._syncSchemeAfterLoad();
            expect(v.currentColorScheme).toBe('chain');

            v.currentColorScheme = 'pae-domains';
            await v._syncSchemeAfterLoad();
            expect(v.currentColorScheme).toBe('chain');
        });

        it('colors residues by ClinVar clinical variant tiers and overlays pathogenic CA spheres', async () => {
            fetchVariantLandscape.mockResolvedValue({
                variants: {
                    per_residue: {
                        6: { tier: 'pathogenic' },
                        12: { tier: 'vus' },
                        18: { tier: 'benign' },
                    },
                },
            });
            const v = makeViewer();
            await loadTwoStructures(v);
            mockViewer.addStyle.mockClear();

            await v.setColorScheme('clinical-variants');

            expect(fetchVariantLandscape).toHaveBeenCalledWith('4RLT', 'A');
            const part = v._clinicalVariantsColorPartFor(v.structures[0]);
            expect(part.colorfunc({ resi: 6 })).toBe('#EF4444');
            expect(part.colorfunc({ resi: 12 })).toBe('#F59E0B');
            expect(part.colorfunc({ resi: 18 })).toBe('#10B981');
            expect(part.colorfunc({ resi: 99 })).toBe('#4B5563');
            expect(mockViewer.addStyle).toHaveBeenCalledWith(
                { chain: 'A', resi: [6], atom: 'CA' },
                expect.objectContaining({ sphere: expect.objectContaining({ color: '#EF4444' }) })
            );
        });

        it('translates author<->aligned residues, draws 3D residue vectors, solos structure pairs, spotlights interfaces, and plays multi-model NMR ensembles', async () => {
            const v = makeViewer();
            await v.loadSuperposition(
                'run_map',
                ['4RLT', '3UG9', '2ITO'],
                { '4RLT': 'A', '3UG9': 'A', '2ITO': 'A' },
                { index: ['4RLT', '3UG9', '2ITO'], data: [[0, 1.1, 1.5], [1.1, 0, 1.8], [1.5, 1.8, 0]] },
                {
                    '3UG9': {
                        author_to_aligned: { 712: 5, 790: 83 },
                        aligned_to_author: { 5: 712, 83: 790 },
                    },
                }
            );

            // Author <-> Aligned lookup + highlightAuthorResidues
            expect(v._authorResiFor(v.structures[1], 5)).toBe(712);
            expect(v._alignedResiFor(v.structures[1], 790)).toBe(83);
            mockViewer.addStyle.mockClear();
            v.highlightAuthorResidues({ A: [712, 790] }, '3UG9');
            expect(mockViewer.addStyle).toHaveBeenCalledWith({ chain: 'B', resi: [5, 83] }, expect.any(Object));

            // Pair soloing toggles hiddenKeys cleanly
            v.soloStructurePair('4RLT', '3UG9');
            expect(v.hiddenKeys.has('struct:2ITO:C')).toBe(true);
            v.soloStructurePair('4RLT', '3UG9');
            expect(v.hiddenKeys.size).toBe(0);

            // 3D residue-pair vector drawing
            mockViewer.getModel.mockReturnValue({
                selectedAtoms: vi.fn((sel) => (sel.resi === 5 ? [{ x: 0, y: 0, z: 0 }] : [{ x: 3, y: 4, z: 0 }])),
            });
            v.drawResiduePairVector({ pdbId: '3UG9', resiA: 712, resiB: 790, isAuthorResi: true });
            expect(mockViewer.addLine).toHaveBeenCalled();
            expect(mockViewer.addLabel).toHaveBeenCalledWith(expect.stringContaining('5.0 Å'), expect.any(Object));

            // 3D Protein-Protein Interface Spotlight with pathogenic hotspot sphere
            mockViewer.addStyle.mockClear();
            v.spotlightChainInterface('A', 'B', [{ resi: 10 }], [{ resi: 6 }], new Set(['B:6']));
            expect(mockViewer.addStyle).toHaveBeenCalledWith(
                { chain: 'B', resi: [6] },
                expect.objectContaining({ sphere: expect.objectContaining({ color: '#EF4444' }) })
            );

            // Multi-model NMR Ensemble Scrubber & Bundle Cloud
            const nmrPdb = 'MODEL        1\nATOM      1  CA  ALA A   1       0.000   0.000   0.000\nENDMDL\nMODEL        2\nATOM      1  CA  ALA A   1       1.000   0.000   0.000\nENDMDL\n';
            global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => nmrPdb });
            await v.loadSingleStructure('1L2Y');

            expect(v.ensembleModelCount).toBe(2);
            expect(mockViewer.addModelsAsFrames).toHaveBeenCalled();
            const ensembleBar = v.element.querySelector('#hud-ensemble-player');
            expect(ensembleBar.classList.contains('hidden')).toBe(false);

            ensembleBar.querySelector('#ensemble-play-btn').click();
            expect(v.isEnsemblePlaying).toBe(true);
            expect(mockViewer.animate).toHaveBeenCalled();

            v.setEnsembleFrame(1);
            expect(mockViewer.setFrame).toHaveBeenCalledWith(1);
            expect(v.isEnsemblePlaying).toBe(false);

            ensembleBar.querySelector('#ensemble-bundle-btn').click();
            expect(v.isEnsembleBundled).toBe(true);
            expect(mockViewer.addModels).toHaveBeenCalled();
        });

        it('authors custom 3D story chapters, snapshots/hydrates 3D state, copies view link, and auto-verifies Detective Missions', async () => {
            const v = makeViewer();
            const onCopyViewPermalink = vi.fn();
            v.onCopyViewPermalink = onCopyViewPermalink;
            await v.loadSingleStructure('1CRN');

            // Copy 3D View Link button
            v.element.querySelector('#btn-copy-view-link').click();
            expect(onCopyViewPermalink).toHaveBeenCalledTimes(1);

            // Open Custom Story Builder via Studio button, capture chapter, and preview tour
            v.element.querySelector('#btn-open-story-builder').click();
            expect(v.isStoryBuilderOpen).toBe(true);
            const builderSlot = v.element.querySelector('#hud-story-builder');
            expect(builderSlot.classList.contains('hidden')).toBe(false);

            builderSlot.querySelector('#story-builder-tour-title').value = 'Crambin Custom Tour';
            builderSlot.querySelector('#story-builder-chapter-title').value = '1. Hydrophobic Core';
            builderSlot.querySelector('#story-builder-note').value = 'Disulfide bridges stabilize the plant seed protein.';
            v.lastInspectedAtom = { chain: 'A', resi: 16, resn: 'CYS', x: 1, y: 2, z: 3 };
            builderSlot.querySelector('#story-builder-capture-btn').click();

            expect(v.customTourDraft.title).toBe('Crambin Custom Tour');
            expect(v.customTourDraft.chapters).toHaveLength(1);
            expect(v.customTourDraft.chapters[0].cameraAction.focusResi).toEqual([16]);

            const snap = v.getViewerStateSnapshot();
            expect(snap.pdbs).toEqual(['1CRN']);
            expect(snap.camera).toEqual([10, 20, 30, 1, 0, 0, 0, 1]);
            expect(snap.customTour.title).toBe('Crambin Custom Tour');

            builderSlot.querySelector('#story-builder-preview-btn').click();
            expect(v.isStoryBuilderOpen).toBe(false);
            expect(v.activeTour.title).toBe('Crambin Custom Tour');
            expect(mockViewer.setView).toHaveBeenCalledWith([10, 20, 30, 1, 0, 0, 0, 1]);

            // Hydrate snapshot onto fresh state (first without customTour, then with customTour)
            v.exitStoryTour(false);
            await v.applyViewerStateSnapshot({
                style: 'stick',
                colorScheme: 'hydrophobicity',
                surface: true,
                bg: '#FFFFFF',
                camera: [1, 2, 3, 4, 5, 6, 7, 8],
                hiddenKeys: ['chain:B'],
            });
            expect(v.currentStyle).toBe('stick');
            expect(v.currentColorScheme).toBe('hydrophobicity');
            expect(v.isSurfaceVisible).toBe(true);
            expect(v.hiddenKeys.has('chain:B')).toBe(true);
            expect(mockViewer.setView).toHaveBeenCalledWith([1, 2, 3, 4, 5, 6, 7, 8]);

            await v.applyViewerStateSnapshot({ customTour: snap.customTour });
            expect(v.activeTour.title).toBe('Crambin Custom Tour');
            v.exitStoryTour(false);

            // Start & complete the 2-step 1CRN Protein Detective Mission
            const { PROTEIN_DETECTIVE_MISSIONS } = await import('../proteinMissions.js');
            const crambinMission = PROTEIN_DETECTIVE_MISSIONS.find(m => m.pdbId === '1CRN');
            await v.startDetectiveMission(crambinMission);
            expect(v.activeMission.id).toBe(crambinMission.id);
            expect(v.activeMissionStep).toBe(0);

            v.setStyleRepresentation('ballstick');
            expect(v.activeMissionStep).toBe(1);
            expect(v.isMissionCompleted).toBe(false);

            v.toggleSurface(true);
            expect(v.isMissionCompleted).toBe(true);
            expect(v.element.querySelector('#hud-mission-tracker').textContent).toContain('Atomic Architect');

            v.exitDetectiveMission();
            expect(v.activeMission).toBeNull();
        });
    });
});
