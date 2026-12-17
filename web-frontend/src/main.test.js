import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./api', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        fetchChains: vi.fn().mockResolvedValue({ chains: { '4RLT': { chains: ['A'], title: 'T', source: 'pdb' }, '3UG9': { chains: ['A'], title: 'T2', source: 'pdb' } } }),
        uploadStructure: vi.fn(),
        runAlignment: vi.fn(),
        pollJobUntilDone: vi.fn(),
        fetchRun: vi.fn(),
        predictFromSequence: vi.fn(),
        fetchSequence: vi.fn().mockResolvedValue({ sequences: {}, conservation: [] }),
        fetchLigands: vi.fn().mockResolvedValue({ ligands: [{ ligand_id: 'HEM_A_1', resn: 'HEM' }] }),
        searchStructuresByText: vi.fn().mockResolvedValue({ results: [] }),
        fetchSettings: vi.fn().mockResolvedValue({ viewer_default_style: 'cartoon', max_proteins: 15 }),
        fetchHealth: vi.fn().mockResolvedValue({ mustang_installed: true, mustang_backend: 'native' }),
        fetchMemoryStats: vi.fn().mockResolvedValue({ ram_mb: 64 }),
        fetchHistory: vi.fn().mockResolvedValue({ runs: [], total: 0 }),
        fetchStats: vi.fn().mockResolvedValue({ total_runs: 0, total_proteins_analyzed: 0, cache_size_mb: 0 }),
        fetchAnnotations: vi.fn().mockResolvedValue({ annotation: null }),
        fetchClusters: vi.fn().mockResolvedValue({ clusters: [] }),
        fetchComparisonRuns: vi.fn().mockResolvedValue({ runs: [] }),
    };
});

import { fetchChains, uploadStructure, runAlignment, pollJobUntilDone, fetchRun, predictFromSequence, fetchLigands } from './api';
import { App } from './main';

describe('App controller (main.js)', () => {
    let root;

    beforeEach(() => {
        document.body.innerHTML = '';
        root = document.createElement('div');
        document.body.appendChild(root);
        global.$3Dmol = {
            createViewer: vi.fn(() => ({
                setStyle: vi.fn(),
                addStyle: vi.fn(),
                addModel: vi.fn(),
                clear: vi.fn(),
                zoomTo: vi.fn(),
                render: vi.fn(),
                resize: vi.fn(),
                setView: vi.fn(),
                getView: vi.fn(() => [0, 0, 0]),
                setClickable: vi.fn(),
                removeAllLabels: vi.fn(),
                removeAllShapes: vi.fn(),
                removeAllSurfaces: vi.fn(),
                spin: vi.fn(),
                stopAnimate: vi.fn(),
                setBackgroundColor: vi.fn(),
                getModel: vi.fn(() => ({ selectedAtoms: () => [] })),
            })),
        };
    });

    afterEach(() => {
        document.body.innerHTML = '';
        vi.restoreAllMocks();
        delete global.$3Dmol;
    });

    it('renders header, split panes with z-30 viewer column, and footer', () => {
        const app = new App();
        app.render(root);

        expect(root.querySelector('#topbar-tabs')).not.toBeNull();
        expect(root.querySelector('#tab-content-pane').className).toContain('z-10');
        expect(root.querySelector('#viewer-column').className).toContain('z-30');
        expect(root.querySelector('#app-footer')).not.toBeNull();
        expect(root.querySelector('#footer-glossary-btn')).not.toBeNull();
        expect(root.querySelector('#footer-shortcuts-btn')).not.toBeNull();
        expect(root.querySelector('#footer-desktop-btn')).not.toBeNull();
    });

    it('enforces maxProteins in addPDB and clears stale results on mutation', async () => {
        const app = new App();
        app.render(root);
        app.maxProteins = 2;
        app.selectedPDBs = ['4RLT', '3UG9'];
        app.currentRunId = 'old_run';

        await app.addPDB('1A0J');
        expect(app.selectedPDBs).toHaveLength(2);

        app.maxProteins = 10;
        await app.addPDB('1A0J');
        expect(app.selectedPDBs).toContain('1A0J');
        expect(app.currentRunId).toBeNull();
    });

    it('clearRunResults resets run state and updates result tabs', () => {
        const app = new App();
        app.render(root);
        app.currentRunId = 'run_1';
        app.rmsdDf = { index: ['A'], data: [[0]] };
        app.topBar.setRunActive = vi.fn();

        app.clearRunResults();

        expect(app.currentRunId).toBeNull();
        expect(app.rmsdDf).toBeNull();
        expect(app.topBar.setRunActive).toHaveBeenCalledWith(false);
    });

    it('handles single-key viewer & tab shortcuts and skips when modifier or modal is open', () => {
        const app = new App();
        app.render(root);
        app.viewer3D.resetView = vi.fn();
        app.viewer3D.toggleSpin = vi.fn();
        app.viewer3D.toggleMeasureMode = vi.fn();
        app.switchTab = vi.fn();

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
        expect(app.viewer3D.resetView).toHaveBeenCalledTimes(1);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }));
        expect(app.viewer3D.toggleSpin).toHaveBeenCalledTimes(1);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
        expect(app.viewer3D.toggleMeasureMode).toHaveBeenCalledTimes(1);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }));
        expect(app.switchTab).toHaveBeenCalledWith('ligands');

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', ctrlKey: true }));
        expect(app.viewer3D.resetView).toHaveBeenCalledTimes(1);
    });

    it('unlockSharedEditableMode exits read-only shared view cleanly', () => {
        const app = new App();
        app.isSharedView = true;
        app.render(root);
        expect(root.querySelector('#shared-view-banner')).not.toBeNull();

        app.unlockSharedEditableMode();
        expect(app.isSharedView).toBe(false);
        expect(root.querySelector('#shared-view-banner')).toBeNull();
    });

    it('switches tabs, removes PDBs, updates chains, and syncs standalone ligands', async () => {
        const app = new App();
        app.render(root);

        app.switchTab('analytics');
        expect(app.activeTab).toBe('analytics');
        expect(root.querySelector('#tab-analytics-container')).not.toBeNull();

        app.workspaceTab.onChainSelection('4RLT', 'B');
        expect(app.chainSelections['4RLT']).toBe('B');

        await app.addPDB('1A0J');
        await app._refreshStandaloneLigands('1A0J');
        expect(app.currentLigands).toEqual([{ ligand_id: 'HEM_A_1', resn: 'HEM' }]);

        app.settingsTab.onSettingsUpdated({ viewer_default_style: 'stick', max_proteins: 12 });
        expect(app.maxProteins).toBe(12);

        app.removePDB('1A0J');
        expect(app.selectedPDBs).not.toContain('1A0J');
    });

    it('refuses resetWorkspace while an alignment is running', async () => {
        const app = new App();
        app.render(root);
        app.isAligning = true;
        app.selectedPDBs = ['4RLT'];

        await app.resetWorkspace();
        expect(app.selectedPDBs).toEqual(['4RLT']);
    });

    it('runs executeAlignment end-to-end and handles pipeline errors', async () => {
        runAlignment.mockResolvedValue({ job_id: 'job_1' });
        pollJobUntilDone.mockResolvedValue({
            status: 'completed',
            results: {
                id: 'run_99',
                stats: { rmsd: 1.1 },
                rmsd_df: { index: ['4RLT', '3UG9'], data: [[0, 1.1], [1.1, 0]] },
                rmsf_values: [0.2],
                insights: [],
            },
        });
        fetchLigands.mockResolvedValue({ ligands: [] });

        const app = new App();
        app.render(root);
        app.selectedPDBs = ['4RLT', '3UG9'];
        app.chainSelections = { '4RLT': 'A', '3UG9': 'A' };
        app.viewer3D.loadSuperposition = vi.fn().mockResolvedValue(true);

        await app.executeAlignment();
        expect(app.currentRunId).toBe('run_99');
        expect(app.activeTab).toBe('sequence');

        pollJobUntilDone.mockResolvedValueOnce({ status: 'failed', error: 'boom' });
        await app.executeAlignment();
        expect(document.getElementById('structscope-toast-container')?.textContent).toContain('boom');
    });

    it('reloads past compare and discover runs and handles fetchRun failures', async () => {
        const app = new App();
        app.render(root);
        app.viewer3D.loadSuperposition = vi.fn().mockResolvedValue(true);

        await app.reloadPastRun({
            id: 'disc_1',
            pdb_ids: ['1CRN'],
            metadata: { run_type: 'discover', results: { pdb_id: '1CRN', hits: [] } },
        });
        expect(app.selectedPDBs).toEqual(['1CRN']);
        expect(app.currentRunId).toBeNull();

        fetchRun.mockRejectedValueOnce(new Error('missing run'));
        await app.reloadPastRun({ id: 'bad_run' });
        expect(document.getElementById('structscope-toast-container')?.textContent).toContain('missing run');

        await app.reloadPastRun({
            id: 'cmp_1',
            pdb_ids: JSON.stringify(['4RLT', '3UG9']),
            metadata: { chain_selection: { '4RLT': 'A' }, results: { stats: { rmsd: 0.9 }, rmsd_df: { index: ['4RLT', '3UG9'], data: [[0, 0.9], [0.9, 0]] } } },
        });
        expect(app.currentRunId).toBe('cmp_1');
        expect(app.activeTab).toBe('sequence');
    });

    it('handles uploadStructure, predictFromSequence, addManyPDBs, loadQuickStart, and confirmed resetWorkspace', async () => {
        uploadStructure.mockResolvedValue({ chains: { 'UPLOAD-1': { chains: [{ id: 'A' }] } } });
        predictFromSequence.mockResolvedValue({ chains: { 'PRED-1': { chains: [{ id: 'A' }] } } });

        const app = new App();
        app.render(root);
        app.viewer3D.loadSingleStructure = vi.fn().mockResolvedValue(true);

        await app.uploadStructure(new File(['ATOM'], 'test.pdb'));
        expect(app.selectedPDBs).toContain('UPLOAD-1');

        await app.predictFromSequence('MVHLTPEEKS');
        expect(app.selectedPDBs).toContain('PRED-1');

        app.maxProteins = 3;
        const batchRes = await app.addManyPDBs(['1EMA', '1A0J', '2POR']);
        expect(batchRes.overCap).toBeGreaterThanOrEqual(1);

        await app.loadQuickStart(['4HHB']);
        expect(app.selectedPDBs).toEqual(['4HHB']);

        fetchChains.mockResolvedValueOnce({ chains: {} });
        const resetPromise = app.resetWorkspace();
        await Promise.resolve();
        document.getElementById('confirm-modal-accept-btn')?.click();
        await resetPromise;
        expect(app.selectedPDBs).toEqual([]);
    });
});
