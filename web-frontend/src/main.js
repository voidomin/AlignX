import './style.css';
import { TopBar } from './components/TopBar';
import { Viewer3D } from './components/Viewer3D';
import { WorkspaceTab } from './components/WorkspaceTab';
import { LigandTab } from './components/LigandTab';
import { SequenceTab } from './components/SequenceTab';
import { AnalyticsTab } from './components/AnalyticsTab';
import { ClustersTab } from './components/ClustersTab';
import { ComparisonTab } from './components/ComparisonTab';
import { HistoryPanel } from './components/HistoryPanel';
import { DashboardTab } from './components/DashboardTab';
import { SettingsTab } from './components/SettingsTab';
import { showExportModal } from './components/ExportModal';
import { showShortcutsModal } from './components/ShortcutsModal';
import { showDesktopModal } from './components/DesktopModal';
import { showGlossaryModal } from './utils/rosettaStone';
import { showToast, showConfirmDialog } from './utils/toast';
import {
    decodeViewStateParam,
    buildViewPermalink,
    serializeSessionBundle,
    parseSessionBundle,
    downloadSessionBundleFile,
} from './utils/sessionBundle';
import {
    fetchChains,
    runAlignment,
    pollJobUntilDone,
    fetchLigands,
    isValidPdbId,
    uploadStructure as apiUploadStructure,
    predictFromSequence as apiPredictFromSequence,
    fetchRun,
    setApiKeyOverride,
    searchStructuresByText,
    fetchMutationImpact,
    fetchSettings,
} from './api';

class App {
    static MAX_PROTEINS = 20; // matches config.yaml's core.max_proteins default
    _standaloneLigandToken = 0;

    constructor() {
        this.selectedPDBs = [];
        this.chainSelections = {};
        this.pdbMetadata = {};
        this.currentRunId = null;
        this.activeTab = 'workspace'; // 'dashboard' | 'workspace' | 'ligands' | 'sequence' | 'analytics' | 'clusters' | 'comparison' | 'history'
        this.currentLigands = [];
        this.isAligning = false;
        this.maxProteins = App.MAX_PROTEINS;

        // Visual figs cached
        this.heatmapFig = null;
        this.treeFig = null;
        this.ramachandranStats = null;
        this.secondaryStructureStats = null;
        this.tmScoreDf = null;
        this.rmsdDf = null;

        // A shared run link (see api.js's getShareLink()) is world-readable
        // by design - detect it before anything fetches, both so
        // setApiKeyOverride() runs first and so render() can show a banner.
        const urlParams = new URLSearchParams(window.location.search);
        this.sharedRunId = urlParams.get('shared_run');
        this.isSharedView = Boolean(this.sharedRunId);
        if (this.isSharedView && urlParams.get('api_key')) {
            setApiKeyOverride(urlParams.get('api_key'));
        }

        // Instantiate components
        this.topBar = new TopBar({
            onTabChange: (tab) => this.switchTab(tab),
            onExportData: () => this.exportData(),
            onNewWorkspace: () => this.resetWorkspace()
        });

        this.viewer3D = new Viewer3D({
            onAtomSelect: (atom) => {
                if (atom && this.sequenceTab) {
                    this.sequenceTab.highlightColumnByResidue(atom.chain, atom.resi);
                }
            },
            onQuickPreviewPdb: (pdbId) => {
                void this.addPDB(pdbId);
            },
            onFetchClinvar: (pdbId, chain, resi, mutant) => fetchMutationImpact(pdbId, chain, resi, mutant),
            onCopyViewPermalink: () => { void this.copyCurrentViewPermalink(); },
        });

        this.workspaceTab = new WorkspaceTab({
            selectedPDBs: this.selectedPDBs,
            chainSelections: this.chainSelections,
            pdbMetadata: this.pdbMetadata,
            onAddPDB: (pdbId) => this.addPDB(pdbId),
            onAddManyPDBs: (pdbIds) => this.addManyPDBs(pdbIds),
            onUploadStructure: (file) => this.uploadStructure(file),
            onPredictFromSequence: (sequence) => this.predictFromSequence(sequence),
            onRemovePDB: (pdbId) => this.removePDB(pdbId),
            onChainSelection: (pdbId, chainId) => {
                this.chainSelections[pdbId] = chainId;
                if (!this.currentRunId && this.viewer3D.structures[0]?.pdbId === pdbId) {
                    this.viewer3D.focusSingleChain(chainId);
                }
            },
            onRunAlignment: () => this.executeAlignment(),
            onQuickStart: (pdbIds) => this.loadQuickStart(pdbIds),
            onPreviewIn3D: (pdbId, chainId) => {
                void this.viewer3D.loadSingleStructure(pdbId, chainId);
                void this._refreshStandaloneLigands(pdbId);
            },
            onAddHitWithChain: (pdbId, chainId) => this.addHitWithChain(pdbId, chainId),
            onSuperimposeTopHits: (queryPdbId, hits) => this.superimposeDiscoveryHits(queryPdbId, hits),
            onSearchByText: (query) => searchStructuresByText(query),
            onStartStoryTour: (tour) => {
                void this.startStoryTour(tour);
            },
            onStartMission: (mission) => {
                void this.startDetectiveMission(mission);
            },
            onExportSessionBundle: () => this.exportSessionBundle(),
            onImportSessionBundle: (jsonText) => this.importSessionBundle(jsonText),
            isSharedView: this.isSharedView
        });

        this.ligandTab = new LigandTab({
            selectedPDBs: this.selectedPDBs,
            currentRunId: this.currentRunId,
            onGoToWorkspace: () => this.switchTab('workspace'),
            onSwitchStructure: (pdbId) => {
                if (!this.currentRunId && pdbId) {
                    void this.viewer3D.loadSingleStructure(pdbId, this.chainSelections[pdbId]);
                }
            },
            onLigandSelected: (structureIndex, ligandId, contacts, colorMode) => {
                if (ligandId) {
                    this.viewer3D.showLigandBindingSite(structureIndex, ligandId, contacts, colorMode);
                } else {
                    this.viewer3D.resetCartoonStyles();
                }
            },
            onResidueSelected: (structureIndex, chain, resi, alignedResi) => {
                this.viewer3D.highlightResidue(structureIndex, chain, resi, alignedResi);
            },
            onSpotlightInterface: (chainA, chainB, contactsA, contactsB, pathogenicSet) => {
                this.viewer3D.spotlightChainInterface(chainA, chainB, contactsA, contactsB, pathogenicSet);
            }
        });

        this.sequenceTab = new SequenceTab({
            onHighlightResidues: (chainMapping) => this.viewer3D.highlightResidues(chainMapping),
            onOpenExportStudio: () => this.exportData(),
            onGoToWorkspace: () => this.switchTab('workspace')
        });
        this.analyticsTab = new AnalyticsTab({
            onHighlightResidues: (chainMapping) => this.viewer3D.highlightResidues(chainMapping),
            onHighlightAuthorResidues: (chainMapping, pdbId) => this.viewer3D.highlightAuthorResidues(chainMapping, pdbId),
            onColorSchemeRequest: (scheme) => this.viewer3D.setColorScheme(scheme),
            onDrawResiduePair: (opts) => this.viewer3D.drawResiduePairVector(opts),
            onSoloStructurePair: (pdbA, pdbB) => this.viewer3D.soloStructurePair(pdbA, pdbB),
            onPreviewHit: (pdbId, chainId) => {
                void this.viewer3D.loadSingleStructure(pdbId, chainId);
                void this._refreshStandaloneLigands(pdbId);
            },
            onAddHit: (pdbId, chainId) => this.addHitWithChain(pdbId, chainId),
            onGoToWorkspace: () => this.switchTab('workspace')
        });
        this.clustersTab = new ClustersTab({
            onGoToWorkspace: () => this.switchTab('workspace')
        });
        this.comparisonTab = new ComparisonTab({
            onGoToWorkspace: () => this.switchTab('workspace'),
            isSharedView: this.isSharedView,
        });

        this.historyPanel = new HistoryPanel({
            onReloadRun: (run) => this.reloadPastRun(run),
            onGoToWorkspace: () => this.switchTab('workspace'),
            isSharedView: this.isSharedView,
        });

        this.dashboardTab = new DashboardTab({
            onReloadRun: (run) => this.reloadPastRun(run),
            onQuickStart: (pdbIds) => this.loadQuickStart(pdbIds),
            onStartStoryTour: (tour) => {
                void this.startStoryTour(tour);
            },
            onGoToWorkspace: () => this.switchTab('workspace')
        });

        this.settingsTab = new SettingsTab({
            isSharedView: this.isSharedView,
            onSettingsUpdated: (settings) => {
                if (settings?.viewer_default_style) {
                    this.viewer3D.setDefaultStyle(settings.viewer_default_style);
                }
                if (typeof settings?.max_proteins === 'number' && settings.max_proteins > 0) {
                    this.maxProteins = settings.max_proteins;
                    this.workspaceTab.setMaxProteins?.(settings.max_proteins);
                }
            }
        });
    }

    render(rootElement) {
        rootElement.innerHTML = "";

        // Main Layout Structure
        const container = document.createElement('div');
        container.className = "flex flex-col h-screen overflow-hidden bg-bg text-primary";

        // 1. Sticky top bar (brand + tabs + workspace actions + system status)
        container.appendChild(this.topBar.render());

        if (this.isSharedView) {
            const banner = document.createElement('div');
            banner.id = "shared-view-banner";
            banner.className = "bg-accent/10 border-b border-accent/30 px-4 py-2 flex flex-wrap items-center justify-center gap-3 font-body-sm text-body-sm text-primary shrink-0";
            banner.innerHTML = `
                <span>Viewing a shared run — read-only mode.</span>
                <button type="button" id="shared-clone-editable-btn" class="px-2.5 py-0.5 rounded bg-surface border border-accent/40 text-accent hover:bg-surface-raised font-label-sm text-[11px] transition-colors">Unlock Editable Copy</button>
            `;
            container.appendChild(banner);
        }

        // 2. Two-column shell: tab content (left) + persistent 3D viewer (right).
        const gridShell = document.createElement('div');
        gridShell.className = "flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden max-w-[1680px] mx-auto w-full px-2 sm:px-4 lg:px-6";

        const tabContentPane = document.createElement('div');
        tabContentPane.id = "tab-content-pane";
        tabContentPane.className = "relative z-10 flex-1 min-w-0 lg:overflow-y-auto px-4 lg:px-6 py-4 lg:py-5";

        const viewerColumn = document.createElement('div');
        viewerColumn.id = "viewer-column";
        viewerColumn.className = "relative z-30 w-full lg:w-[520px] xl:w-[600px] 2xl:w-[660px] shrink-0 flex flex-col min-h-[380px] lg:min-h-0 lg:h-full py-3 px-2 lg:py-4 lg:pl-3 lg:pr-0";
        viewerColumn.appendChild(this.viewer3D.render());

        gridShell.appendChild(tabContentPane);
        gridShell.appendChild(viewerColumn);
        container.appendChild(gridShell);

        // 3. Compact footer bar anchoring both panes cleanly
        const footer = document.createElement('footer');
        footer.id = "app-footer";
        footer.className = "shrink-0 border-t border-border-subtle bg-surface px-4 lg:px-6 py-1.5 text-[11px] font-mono text-secondary";
        footer.innerHTML = `
            <div class="max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                    <span class="font-semibold text-primary">StructScope</span>
                    <span class="text-muted">&middot;</span>
                    <span class="text-muted">MUSTANG · 3Dmol.js · Foldseek · RCSB PDB</span>
                </div>
                <div class="flex items-center gap-3">
                    <button type="button" id="footer-glossary-btn" class="hover:text-accent transition-colors">Lab Guide</button>
                    <button type="button" id="footer-shortcuts-btn" class="hover:text-accent transition-colors">Shortcuts (?)</button>
                    <button type="button" id="footer-desktop-btn" class="hover:text-accent transition-colors">Desktop Edition</button>
                    <a href="https://github.com/voidomin/AlignX" target="_blank" rel="noopener noreferrer" class="hover:text-accent transition-colors">GitHub</a>
                </div>
            </div>
        `;
        container.appendChild(footer);
        rootElement.appendChild(container);

        footer.querySelector('#footer-glossary-btn')?.addEventListener('click', () => showGlossaryModal());
        footer.querySelector('#footer-shortcuts-btn')?.addEventListener('click', () => showShortcutsModal());
        footer.querySelector('#footer-desktop-btn')?.addEventListener('click', () => showDesktopModal());
        container.querySelector('#shared-clone-editable-btn')?.addEventListener('click', () => this.unlockSharedEditableMode());

        // Initialize 3Dmol viewer — rendered once here, never re-rendered by tab switching
        this.viewer3D.init3Dmol();

        // Render initial tab content
        this.updateTabContentPane();
        this.setupGlobalKeyboardShortcuts();
        void this._applySavedViewerDefaults();

        if (this.isSharedView) {
            // The default demo structures (4RLT/3UG9) are about to be
            // replaced entirely by the shared run's own data - no point
            // fetching metadata for them first.
            void this.loadSharedRun();
        } else {
            void this._initializeWorkspaceFromUrlOrDefaults();
        }
    }

    async _initializeWorkspaceFromUrlOrDefaults() {
        const viewParam = new URLSearchParams(window.location.search).get('view');
        const decoded = viewParam ? decodeViewStateParam(viewParam) : null;
        if (decoded?.pdbs?.length) {
            this.selectedPDBs = decoded.pdbs.slice(0, this.maxProteins);
            this.chainSelections = decoded.chains || {};
            this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        }
        const ok = await this.loadChainsMetadata();
        if (ok) {
            this.syncViewerToStructureCount(this.selectedPDBs[0]);
            if (decoded) {
                await this.viewer3D.applyViewerStateSnapshot(decoded);
            }
        }
    }

    async copyCurrentViewPermalink() {
        const snap = this.viewer3D.getViewerStateSnapshot();
        const link = buildViewPermalink(
            { ...snap, pdbs: [...this.selectedPDBs], chains: { ...this.chainSelections } },
            this.currentRunId
        );
        try {
            if (!navigator?.clipboard?.writeText) throw new Error('Clipboard unavailable');
            await navigator.clipboard.writeText(link);
            showToast('Copied 3D View permalink to clipboard!', 'success');
        } catch {
            showToast('Could not copy permalink to clipboard.', 'error');
        }
        return link;
    }

    exportSessionBundle() {
        const snap = this.viewer3D.getViewerStateSnapshot();
        const json = serializeSessionBundle({
            selectedPDBs: this.selectedPDBs,
            chainSelections: this.chainSelections,
            currentRunId: this.currentRunId,
            viewerState: snap,
            customTour: snap.customTour,
        });
        const prefix = this.selectedPDBs[0] || 'structscope_session';
        downloadSessionBundleFile(json, prefix);
        showToast('Exported portable .structscope.json session bundle.', 'success');
    }

    async importSessionBundle(jsonText) {
        const bundle = parseSessionBundle(jsonText);
        const pdbs = bundle.selectedPDBs.length > 0
            ? bundle.selectedPDBs
            : [bundle.customTour.pdbId];
        this.selectedPDBs = pdbs.slice(0, this.maxProteins);
        this.chainSelections = bundle.chainSelections || {};
        this.clearRunResults();
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        this.switchTab('workspace');
        const ok = await this.loadChainsMetadata(this.selectedPDBs);
        if (!ok) return;
        const singleId = bundle.customTour?.pdbId || this.selectedPDBs[0];
        await this.viewer3D.loadSingleStructure(singleId, this.chainSelections[singleId]);
        if (bundle.viewerState || bundle.customTour) {
            await this.viewer3D.applyViewerStateSnapshot({
                ...(bundle.viewerState || {}),
                customTour: bundle.customTour || bundle.viewerState?.customTour || null,
            });
        }
        showToast(`Restored session (${this.selectedPDBs.join(', ')}).`, 'success');
    }

    async startDetectiveMission(mission) {
        if (!mission?.pdbId) return;
        this.clearRunResults();
        if (!this.selectedPDBs.includes(mission.pdbId)) {
            this.selectedPDBs = [mission.pdbId];
            this.chainSelections = {};
            this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
            const ok = await this.loadChainsMetadata([mission.pdbId]);
            if (!ok) return;
        }
        this.switchTab('workspace');
        await this.viewer3D.startDetectiveMission(mission);
        void this._refreshStandaloneLigands(mission.pdbId);
    }

    _handleShortcutKey(e, tabKeys) {
        const key = e.key.toLowerCase();
        if (key === '?' || (key === '/' && e.shiftKey)) {
            showShortcutsModal();
            return true;
        }
        const actions = {
            h: () => showGlossaryModal(),
            r: () => (this.viewer3D?.resetView ? this.viewer3D.resetView() : this.viewer3D?.setCameraPreset('center')),
            s: () => this.viewer3D?.toggleSpin(),
            m: () => this.viewer3D?.toggleMeasureMode(),
            f: () => this.viewer3D?.element?.querySelector('#btn-toggle-fullscreen')?.click(),
        };
        if (actions[key]) {
            actions[key]();
            return true;
        }
        const num = Number.parseInt(e.key, 10);
        const tabKey = num >= 1 && num <= 9 ? tabKeys[num - 1] : null;
        if (tabKey) {
            this.switchTab(tabKey);
            return true;
        }
        return false;
    }

    setupGlobalKeyboardShortcuts() {
        const TAB_KEYS = ['workspace', 'ligands', 'sequence', 'analytics', 'clusters', 'comparison', 'history', 'dashboard', 'settings'];

        window.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (document.querySelector('#shortcuts-modal-overlay, #rosetta-glossary-modal, #export-studio-modal, #desktop-download-modal, #structscope-confirm-modal')) {
                return;
            }
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
                return;
            }
            if (this._handleShortcutKey(e, TAB_KEYS)) {
                e.preventDefault();
            }
        });
    }

    async loadSharedRun() {
        try {
            const run = await fetchRun(this.sharedRunId);
            await this.reloadPastRun(run);
        } catch (err) {
            console.error("Failed to load shared run:", err);
            const banner = document.getElementById('shared-view-banner');
            if (banner) banner.innerText = `Couldn't load this shared run: ${err.message}`;
        }
    }

    // AnalyticsTab.updateResults() takes structures as one { pdbId, chain }
    // array (rather than selectedPDBs/chainSelections as two separate
    // params) purely to stay under SonarCloud's max-parameter threshold.
    buildAnalyticsStructures() {
        return this.selectedPDBs.map(pdbId => ({ pdbId, chain: this.chainSelections[pdbId] }));
    }

    // Same rationale as buildAnalyticsStructures() - bundles the two
    // per-run structural-QC stats (Ramachandran outlier summary and the
    // new secondary-structure %helix/%sheet/%coil summary) into one object
    // instead of adding a new positional parameter.
    buildStructuralStats() {
        return {
            ramachandran: this.ramachandranStats,
            secondaryStructure: this.secondaryStructureStats,
            tmScoreMatrix: this.tmScoreDf,
        };
    }

    updateTabContentPane() {
        const pane = document.getElementById('tab-content-pane');
        if (!pane) return;

        pane.innerHTML = "";
        pane.className = "relative z-10 flex-1 min-w-0 lg:overflow-y-auto px-4 lg:px-6 py-4 lg:py-5 animate-tab-fade";

        if (this.activeTab === 'dashboard') {
            pane.appendChild(this.dashboardTab.render());
        } else if (this.activeTab === 'workspace') {
            pane.appendChild(this.workspaceTab.render());
        } else if (this.activeTab === 'ligands') {
            pane.appendChild(this.ligandTab.render());
            this.ligandTab.updateLigands(this.currentLigands, this.currentRunId, this.selectedPDBs, this.ligandTab.pocketSimilarity);
        } else if (this.activeTab === 'sequence') {
            pane.appendChild(this.sequenceTab.render());
            this.sequenceTab.updateResults(this.currentRunId, this.sequenceTab.stats);
        } else if (this.activeTab === 'analytics') {
            pane.appendChild(this.analyticsTab.render());
            this.analyticsTab.updateResults(
                this.currentRunId,
                { heatmap: this.heatmapFig, tree: this.treeFig },
                this.buildStructuralStats(),
                this.analyticsTab.rmsfValues,
                this.analyticsTab.insights,
                this.analyticsTab.qualityMetrics,
                this.buildAnalyticsStructures()
            );
        } else if (this.activeTab === 'clusters') {
            pane.appendChild(this.clustersTab.render());
            this.clustersTab.updateResults(this.rmsdDf, this.pdbMetadata);
        } else if (this.activeTab === 'comparison') {
            pane.appendChild(this.comparisonTab.render());
            void this.comparisonTab.updateResults(this.currentRunId);
        } else if (this.activeTab === 'history') {
            pane.appendChild(this.historyPanel.render());
        } else if (this.activeTab === 'settings') {
            pane.appendChild(this.settingsTab.render());
        }
    }

    switchTab(tabName) {
        this.activeTab = tabName;
        this.topBar.switchTab(tabName);
        this.updateTabContentPane();
    }

    async _applySavedViewerDefaults() {
        try {
            const settings = await fetchSettings();
            if (settings?.viewer_default_style) {
                this.viewer3D.setDefaultStyle(settings.viewer_default_style);
            }
            if (typeof settings?.max_proteins === 'number' && settings.max_proteins > 0) {
                this.maxProteins = settings.max_proteins;
                this.workspaceTab.setMaxProteins?.(settings.max_proteins);
            }
        } catch {
            // non-fatal background preference load
        }
    }

    unlockSharedEditableMode() {
        this.isSharedView = false;
        this.workspaceTab.isSharedView = false;
        this.historyPanel.isSharedView = false;
        this.settingsTab.isSharedView = false;
        this.comparisonTab.isSharedView = false;
        document.getElementById('shared-view-banner')?.remove();
        const url = new URL(window.location.href);
        url.searchParams.delete('shared_run');
        window.history.replaceState({}, '', url.toString());
        this.updateTabContentPane();
        showToast('Workspace unlocked for editing.', 'info');
    }

    clearRunResults() {
        this.currentRunId = null;
        this.heatmapFig = null;
        this.treeFig = null;
        this.ramachandranStats = null;
        this.secondaryStructureStats = null;
        this.tmScoreDf = null;
        this.rmsdDf = null;
        this.topBar.setRunActive(false);
        this.sequenceTab.updateResults(null, null);
        this.analyticsTab.updateResults(null, null, null, null, null, null, this.buildAnalyticsStructures());
        this.clustersTab.updateResults(null, this.pdbMetadata);
        void this.comparisonTab.updateResults(null);
    }

    async loadChainsMetadata(newlyAddedIds = []) {
        if (this.selectedPDBs.length === 0) return true;
        this.workspaceTab.setLoadingChains(true);
        try {
            const data = await fetchChains(this.selectedPDBs);
            Object.keys(data.chains).forEach(pid => {
                this.pdbMetadata[pid] = data.chains[pid];
                if (data.chains[pid].chains && data.chains[pid].chains.length > 0) {
                    if (!this.chainSelections[pid]) {
                        this.chainSelections[pid] = data.chains[pid].chains[0].id;
                    }
                }
            });
            this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
            return true;
        } catch (err) {
            console.error("Failed to load chain selection data:", err);
            if (newlyAddedIds.length > 0) {
                const failedSet = new Set(newlyAddedIds);
                this.selectedPDBs = this.selectedPDBs.filter(pid => !failedSet.has(pid));
                newlyAddedIds.forEach(pid => { delete this.chainSelections[pid]; });
                this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
            }
            showToast(err.message || "Could not fetch structure coordinates — check the ID or connection.", 'error');
            return false;
        } finally {
            this.workspaceTab.setLoadingChains(false);
        }
    }

    // Even before a 2+ alignment runs, keep the 3D viewer alive with an
    // immediate single-structure preview of the active/most-recently-added
    // protein (rather than wiping the canvas blank on count >= 2), and sync
    // single-structure Ligands/Analytics state when no alignment run is active.
    syncViewerToStructureCount(preferredPreviewId = null) {
        if (this.selectedPDBs.length === 0) {
            this.viewer3D.reset();
            this.currentLigands = [];
            this.ligandTab.updateLigands([], null, []);
            return;
        }
        if (!this.currentRunId) {
            const targetId = (preferredPreviewId && this.selectedPDBs.includes(preferredPreviewId))
                ? preferredPreviewId
                : this.selectedPDBs.at(-1);
            void this.viewer3D.loadSingleStructure(targetId, this.chainSelections[targetId]);
            void this._refreshStandaloneLigands(targetId);
        }
    }

    async _refreshStandaloneLigands(targetId = null) {
        if (this.currentRunId || this.selectedPDBs.length === 0) return;
        const refId = (targetId && this.selectedPDBs.includes(targetId)) ? targetId : this.selectedPDBs[0];
        const reqToken = ++this._standaloneLigandToken;
        let ligands;
        try {
            const ligData = await fetchLigands(refId, null, true);
            ligands = ligData.ligands || [];
        } catch {
            ligands = [];
        }
        if (reqToken !== this._standaloneLigandToken || this.currentRunId || !this.selectedPDBs.includes(refId)) {
            return;
        }
        this.currentLigands = ligands;
        this.ligandTab.updateLigands(this.currentLigands, null, this.selectedPDBs, null, this.selectedPDBs.indexOf(refId));
    }

    async startStoryTour(tour) {
        if (!tour?.pdbId) return;
        this.clearRunResults();
        if (!this.selectedPDBs.includes(tour.pdbId)) {
            this.selectedPDBs = [tour.pdbId];
            this.chainSelections = {};
            this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
            const ok = await this.loadChainsMetadata([tour.pdbId]);
            if (!ok) return;
        }
        this.switchTab('workspace');
        await this.viewer3D.playStoryTour(tour);
        void this._refreshStandaloneLigands(tour.pdbId);
    }

    async addPDB(pdbId) {
        pdbId = pdbId.toUpperCase().trim();
        if (!isValidPdbId(pdbId)) return;
        if (this.selectedPDBs.includes(pdbId)) {
            void this.viewer3D.loadSingleStructure(pdbId, this.chainSelections[pdbId]);
            void this._refreshStandaloneLigands(pdbId);
            return;
        }
        if (this.selectedPDBs.length >= this.maxProteins) {
            showToast(`Workspace limit reached (${this.maxProteins} structures max). Remove one before adding another.`, 'warning');
            return;
        }

        const prevPDBs = [...this.selectedPDBs];
        this.selectedPDBs.push(pdbId);
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        const ok = await this.loadChainsMetadata([pdbId]);
        if (ok) {
            this.clearRunResults();
            this.syncViewerToStructureCount(pdbId);
        } else if (this.selectedPDBs.length === prevPDBs.length && this.currentRunId) {
            this.topBar.setRunActive(Boolean(this.currentRunId));
        }
    }

    async addManyPDBs(pdbIds) {
        const room = this.maxProteins - this.selectedPDBs.length;
        const accepted = pdbIds.slice(0, Math.max(room, 0));
        const overCap = pdbIds.length - accepted.length;

        this.selectedPDBs.push(...accepted);
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        let ok = true;
        if (accepted.length > 0) ok = await this.loadChainsMetadata(accepted);
        if (ok && accepted.length > 0) {
            this.clearRunResults();
            this.syncViewerToStructureCount(accepted[0]);
        }

        return { added: ok ? accepted : [], overCap };
    }

    async uploadStructure(file) {
        if (this.selectedPDBs.length >= this.maxProteins) {
            throw new Error(`Workspace limit is ${this.maxProteins} structures.`);
        }

        const data = await apiUploadStructure(file);
        const structureId = Object.keys(data.chains)[0];
        const info = data.chains[structureId];

        this.pdbMetadata[structureId] = info;
        if (info.chains && info.chains.length > 0) {
            this.chainSelections[structureId] = info.chains[0].id;
        }
        this.selectedPDBs.push(structureId);
        this.clearRunResults();
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        this.syncViewerToStructureCount(structureId);
    }

    async predictFromSequence(sequence) {
        if (this.selectedPDBs.length >= this.maxProteins) {
            throw new Error(`Workspace limit is ${this.maxProteins} structures.`);
        }

        const data = await apiPredictFromSequence(sequence);
        const structureId = Object.keys(data.chains)[0];
        const info = data.chains[structureId];

        this.pdbMetadata[structureId] = info;
        if (info.chains && info.chains.length > 0) {
            this.chainSelections[structureId] = info.chains[0].id;
        }
        this.selectedPDBs.push(structureId);
        this.clearRunResults();
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        this.syncViewerToStructureCount(structureId);
    }

    removePDB(pdbId) {
        this.selectedPDBs = this.selectedPDBs.filter(pid => pid !== pdbId);
        delete this.chainSelections[pdbId];
        this.clearRunResults();
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        this.syncViewerToStructureCount();
    }

    async addHitWithChain(pdbId, preferredChain = null) {
        if (preferredChain && !this.chainSelections[pdbId]) {
            this.chainSelections[pdbId] = preferredChain;
        }
        await this.addPDB(pdbId);
    }

    async superimposeDiscoveryHits(queryPdbId, hits) {
        if (!Array.isArray(hits) || hits.length === 0) return;
        const normalizedQuery = (queryPdbId || '').trim().toUpperCase();
        const combined = [
            ...(normalizedQuery ? [normalizedQuery] : []),
            ...hits.map(h => h.pdbId),
        ].slice(0, this.maxProteins);
        if (combined.length < 2) return;

        const nextChains = {};
        if (normalizedQuery && this.chainSelections[normalizedQuery]) {
            nextChains[normalizedQuery] = this.chainSelections[normalizedQuery];
        }
        hits.forEach(h => {
            if (h.chain) nextChains[h.pdbId] = h.chain;
        });

        this.selectedPDBs = combined;
        this.chainSelections = nextChains;
        this.clearRunResults();
        this.workspaceTab.hideDiscoveryPanel?.();
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        this.switchTab('workspace');
        const ok = await this.loadChainsMetadata(combined);
        if (ok) {
            await this.executeAlignment();
        }
    }

    async loadQuickStart(pdbIds) {
        this.selectedPDBs = [...pdbIds];
        this.chainSelections = {};
        this.clearRunResults();
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
        this.switchTab('workspace');
        const ok = await this.loadChainsMetadata(pdbIds);
        if (ok) this.syncViewerToStructureCount(pdbIds[0]);
    }

    async executeAlignment() {
        // WorkspaceTab's Run button is hidden below 2 structures and its own
        // click handler already gates on this - this is just a defensive
        // backstop against calling executeAlignment() directly.
        if (this.selectedPDBs.length < 2) return;
        if (this.workspaceTab.isLoadingChains) {
            // A just-added structure's chain selection hasn't resolved yet;
            // running now would persist an incomplete chain_selection.
            return;
        }

        this.setAligningState(true);
        const params = this.workspaceTab.getParameters();

        try {
            const submission = await runAlignment(
                this.selectedPDBs,
                this.chainSelections,
                params.removeWater,
                params.removeHeteroatoms
            );

            const job = await pollJobUntilDone(submission.job_id);
            if (job.status === 'failed') {
                throw new Error(job.error || "Alignment pipeline failed.");
            }

            const results = job.results;
            this.currentRunId = results.id;

            // Cache figures
            this.heatmapFig = results.heatmap_fig;
            this.treeFig = results.tree_fig;
            this.ramachandranStats = results.ramachandran_stats;
            this.secondaryStructureStats = results.secondary_structure_stats;
            this.tmScoreDf = results.tm_score_df;
            this.rmsdDf = results.rmsd_df;

            // Load 3D Superposition (all N structures)
            await this.viewer3D.loadSuperposition(
                results.id,
                this.selectedPDBs,
                this.chainSelections,
                results.rmsd_df,
                results.residue_maps
            );

            // Fetch Ligands for the first structure by default; LigandTab can
            // switch to any of the other N structures on demand.
            const refId = this.selectedPDBs[0];
            this.currentLigands = [];
            try {
                const ligData = await fetchLigands(refId, results.id);
                this.currentLigands = ligData.ligands || [];
            } catch (ligErr) {
                console.warn("Failed to load alignment ligands:", ligErr);
            }

            // Update tabs
            this.topBar.setRunActive(true);
            this.ligandTab.updateLigands(this.currentLigands, results.id, this.selectedPDBs, results.ligand_pocket_similarity);
            this.sequenceTab.updateResults(results.id, results.stats);
            this.analyticsTab.updateResults(results.id, { heatmap: this.heatmapFig, tree: this.treeFig }, this.buildStructuralStats(), results.rmsf_values, results.insights, results.quality_metrics, this.buildAnalyticsStructures());
            this.clustersTab.updateResults(this.rmsdDf, this.pdbMetadata);

            // Switch to Sequence tab
            this.switchTab('sequence');

        } catch (err) {
            console.error("Alignment run failed:", err);
            showToast(`Alignment pipeline failed: ${err.message}`, 'error', 7000);
        } finally {
            this.setAligningState(false);
        }
    }

    setAligningState(isAligning) {
        this.isAligning = isAligning;
        this.workspaceTab.setAligning(isAligning);
    }

    async reloadPastRun(run) {
        // The History/Dashboard lists serve a lightened run (GET /api/history
        // strips metadata.results to keep list payloads small) - fetch the
        // full record on demand the moment a user actually reloads one.
        // Shared-run loads already pass a full record via fetchRun() in
        // loadSharedRun(), so this is a no-op there.
        if (!run?.metadata?.results) {
            try {
                run = await fetchRun(run.id);
            } catch (err) {
                console.error('Failed to fetch full run details:', err);
                showToast(`Could not load saved run: ${err.message}`, 'error');
                return;
            }
        }

        let metadata = {};
        try {
            metadata = typeof run.metadata === 'string' ? JSON.parse(run.metadata) : run.metadata;
        } catch {
            // Malformed metadata - fall through with the {} default above.
        }

        let pids;
        try {
            pids = typeof run.pdb_ids === 'string' ? JSON.parse(run.pdb_ids) : run.pdb_ids;
        } catch {
            pids = [run.pdb_ids];
        }
        this.selectedPDBs = pids;

        // Discover runs have no result directory/RMSD matrix to reload - the
        // full result is stashed in metadata.results at save time (a single
        // structure, so pids is a 1-item list here too) - reopening one just
        // means handing that saved result back to the Workspace tab's
        // DiscoveryPanel, the same as a live "What is this?" run would.
        if (metadata?.run_type === 'discover') {
            this.chainSelections = {};
            this.clearRunResults();
            this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
            this.switchTab('workspace');
            this.syncViewerToStructureCount();
            this.workspaceTab.showSavedDiscoveryResults(metadata.results);
            void this.loadChainsMetadata();
            return;
        }

        this.currentRunId = run.id;

        this.chainSelections = metadata.chain_selection || {};

        // Cache figures and quality stats from past run
        let stats;
        if (metadata.results) {
            stats = metadata.results.stats || {};
            this.heatmapFig = metadata.results.heatmap_fig || null;
            this.treeFig = metadata.results.tree_fig || null;
            this.ramachandranStats = metadata.results.ramachandran_stats || null;
            this.secondaryStructureStats = metadata.results.secondary_structure_stats || null;
            this.tmScoreDf = metadata.results.tm_score_df || null;
            this.rmsdDf = metadata.results.rmsd_df || null;
        } else {
            stats = metadata.stats || {};
            this.heatmapFig = null;
            this.treeFig = null;
            this.ramachandranStats = null;
            this.secondaryStructureStats = null;
            this.tmScoreDf = null;
            this.rmsdDf = null;
        }

        // Update tabs state cleanly before switching UI
        this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);

        // Render 3D Superposition (all N structures)
        await this.viewer3D.loadSuperposition(
            run.id,
            this.selectedPDBs,
            this.chainSelections,
            this.rmsdDf,
            metadata.results?.residue_maps || null
        );

        // Load metadata chains asynchronously
        void this.loadChainsMetadata();

        // Fetch Ligands for the first structure by default
        const refId = this.selectedPDBs[0];
        this.currentLigands = [];
        try {
            const ligData = await fetchLigands(refId, run.id);
            this.currentLigands = ligData.ligands || [];
        } catch(err) {
            console.error("Failed to load ligands for past run:", err);
        }

        // Update tabs
        this.ligandTab.updateLigands(
            this.currentLigands,
            run.id,
            this.selectedPDBs,
            metadata.results ? metadata.results.ligand_pocket_similarity : null
        );
        this.sequenceTab.updateResults(run.id, stats);
        this.analyticsTab.updateResults(
            run.id,
            { heatmap: this.heatmapFig, tree: this.treeFig },
            this.buildStructuralStats(),
            metadata.results ? metadata.results.rmsf_values : null,
            metadata.results ? metadata.results.insights : null,
            metadata.results ? metadata.results.quality_metrics : null,
            this.buildAnalyticsStructures()
        );
        this.clustersTab.updateResults(this.rmsdDf, this.pdbMetadata);

        // Switch to Sequence tab
        this.topBar.setRunActive(true);
        this.switchTab('sequence');
    }

    async resetWorkspace() {
        if (this.isAligning) {
            showToast('An alignment is still running — please wait for it to finish before resetting.', 'warning');
            return;
        }
        const confirmed = await showConfirmDialog({
            title: 'Reset Workspace',
            message: 'Clear all currently loaded structures and reset the active 3D view?',
            confirmLabel: 'Reset Workspace',
            cancelLabel: 'Keep Working',
            danger: true,
        });
        if (confirmed) {
            this.selectedPDBs = [];
            this.chainSelections = {};
            this.pdbMetadata = {};
            this.currentLigands = [];
            this.clearRunResults();
            this.workspaceTab.updateState(this.selectedPDBs, this.chainSelections, this.pdbMetadata);
            this.ligandTab.updateLigands([], null, this.selectedPDBs);
            this.viewer3D.reset();
            this.switchTab('workspace');
        }
    }

    exportData() {
        showExportModal({
            runId: this.currentRunId,
            selectedPDBs: this.selectedPDBs,
            onCaptureHiDpiPng: () => this.viewer3D.downloadScreenshot(2),
        });
    }
}

export { App };

// Bootstrap Application when mounted in browser
const mountEl = typeof document !== 'undefined' ? document.getElementById('app') : null;
if (mountEl) {
    const app = new App();
    app.render(mountEl);
}
