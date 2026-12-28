import { fetchSuggestions, isValidPdbId, fetchValidation, fetchQc, fetchClashScore, fetchCathClassification, fetchAssemblyInfo, screenStructures } from '../api';
import { escapeHtml } from '../escapeHtml';
import { QUICK_START_EXAMPLES } from '../quickStartExamples';
import { STORY_TOURS } from '../storyTours';
import { PROTEIN_DETECTIVE_MISSIONS } from '../proteinMissions';
import { getExperienceMode, onExperienceModeChange } from '../utils/experienceMode';
import { DiscoveryPanel } from './DiscoveryPanel';

const SOURCE_LABELS = {
    pdb: 'PDB',
    alphafold: 'AlphaFold',
    swissmodel: 'SWISS-MODEL',
    esmfold: 'ESMFold',
    upload: 'Uploaded',
};

// The one localStorage key this app uses (there is no persistence layer
// otherwise) - gates a first-run hint explaining the three ways to add a
// structure. Keyed on "has the user ever dismissed it," not "is this the
// first render," since this same empty state legitimately re-renders
// after a workspace reset - re-showing a dismissed hint on every reset
// would be wrong.
const ONBOARDING_DISMISSED_KEY = 'structscope:onboarding-dismissed';

function getOnboardingDismissed() {
    try {
        return localStorage.getItem(ONBOARDING_DISMISSED_KEY) === 'true';
    } catch {
        return false;
    }
}

function setOnboardingDismissed() {
    try {
        localStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true');
    } catch {
        // ignore
    }
}

// The single merged "add structures, then see what you can do with them"
// tab - replaces the old Overview (2+, Mustang alignment) and Discover
// (exactly 1, Foldseek function inference) split. Add any number of
// structures from any source; each gets its own "What is this?" action
// (DiscoveryPanel, works at any N - Foldseek has no gating on workspace
// size), and Run Structural Alignment lights up once there are 2+ (the
// one genuinely N>=2-only backend requirement here).
export class WorkspaceTab {
    constructor(props) {
        this.selectedPDBs = props.selectedPDBs || [];
        this.chainSelections = props.chainSelections || {};
        this.pdbMetadata = props.pdbMetadata || {};
        this.onAddPDB = props.onAddPDB;
        this.onAddManyPDBs = props.onAddManyPDBs;
        this.onUploadStructure = props.onUploadStructure;
        this.onPredictFromSequence = props.onPredictFromSequence;
        this.onRemovePDB = props.onRemovePDB;
        this.onChainSelection = props.onChainSelection;
        this.onRunAlignment = props.onRunAlignment;
        this.onQuickStart = props.onQuickStart;
        this.onPreviewIn3D = props.onPreviewIn3D || null;
        this.onAddHitWithChain = props.onAddHitWithChain || null;
        this.onSuperimposeTopHits = props.onSuperimposeTopHits || null;
        this.onSearchByText = props.onSearchByText || null;
        this.onStartStoryTour = props.onStartStoryTour || null;
        this.onStartMission = props.onStartMission || null;
        this.onExportSessionBundle = props.onExportSessionBundle || null;
        this.onImportSessionBundle = props.onImportSessionBundle || null;
        this.isSharedView = Boolean(props.isSharedView);
        this._unsubscribeMode = onExperienceModeChange(() => {
            if (this.element) {
                this.activeShowcaseTab = getExperienceMode() === 'explorer' ? 'tours' : 'demos';
                this._syncExperienceModeVisibility();
                this._renderWorkflowGuide();
                this._syncShowcaseTabsUI();
            }
        });
        this.element = null;
        this.isLoadingChains = false;
        this.isUploading = false;
        this.suggestTimeout = null;
        this.batchInputVisible = false;
        this.predictInputVisible = false;
        this.isPredicting = false;
        this.isAligning = false;
        this.maxProteins = props.maxProteins || 20;
        this.activeShowcaseTab = getExperienceMode() === 'explorer' ? 'tours' : 'demos';
        this.discoveryPanelVisible = false;
        this.discoveryPanel = new DiscoveryPanel({
            onClose: () => this.hideDiscoveryPanel(),
            onPreviewHit: this.onPreviewIn3D ? (pdbId, chain) => this.onPreviewIn3D(pdbId, chain) : null,
            onAddHit: (pdbId, chain) => (this.onAddHitWithChain ? this.onAddHitWithChain(pdbId, chain) : this.onAddPDB?.(pdbId)),
            onSuperimposeTopHits: this.onSuperimposeTopHits,
            getSelectedPDBs: () => this.selectedPDBs,
        });
        // wwPDB validation is only meaningful for real, experimentally-
        // solved PDB entries (AlphaFold/SWISS-MODEL/ESMFold have no
        // validation report) - fetched lazily per structure card, cached
        // so switching tabs and back doesn't re-fetch. undefined = not
        // yet fetched, null = fetched but no report available.
        this.validationCache = {};
        this._validationLoading = new Set();
        // CATH fold classification is only meaningful for real PDB entries
        // too - same lazy-per-card fetch/cache shape as validation above.
        this.cathCache = {};
        this._cathLoading = new Set();
        // Real oligomeric-state metadata (e.g. "tetrameric") - same shape
        // again, metadata display only, not a new interface-analysis engine.
        this.assemblyCache = {};
        this._assemblyLoading = new Set();
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-workspace-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Workspace</span>
                    <h2 class="section-title">Structures &amp; parameters</h2>
                </div>
                <span id="workspace-pdb-count-badge" class="px-2.5 py-0.5 rounded-full bg-surface-raised border border-border-subtle font-mono text-[11px] text-secondary">0 Proteins</span>
            </header>

            <div class="section-body flex flex-col gap-4">
                <div id="workspace-workflow-guide" class="flex flex-col gap-0.5 px-3.5 py-2.5 rounded-lg bg-surface-raised border border-border-subtle">
                    <!-- Dynamic step guidance populated by _renderWorkflowGuide() -->
                </div>

                <div class="flex flex-col gap-2.5">
                    <div class="flex gap-2 relative">
                        <input id="workspace-add-pdb-input" type="text" placeholder="Search by name (e.g. jellyfish, insulin, caffeine) or enter PDB / AF- ID" aria-label="Search by protein name or enter PDB ID, AF- / SM- / ESM- accession" class="flex-grow bg-surface-raised border border-border rounded-md px-3 py-1.5 text-body-sm text-primary focus:outline-none focus:border-accent font-mono" autocomplete="off"/>
                        <button id="workspace-add-pdb-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Add / Search</button>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <p class="font-body-sm text-[11px] text-muted">
                            Try <span class="text-secondary">jellyfish</span>, <span class="text-secondary">caffeine</span>, or <span class="font-mono text-secondary">4RLT · AF-P69905-F1</span>
                        </p>
                        <div id="workspace-input-mode-bar" class="flex flex-wrap items-center gap-1.5">
                            <button id="workspace-toggle-batch-add-btn" type="button" aria-expanded="${this.batchInputVisible}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">playlist_add</span>
                                <span>Paste IDs</span>
                            </button>
                            <button id="workspace-upload-structure-btn" type="button" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">upload_file</span>
                                <span>Upload .pdb / .cif</span>
                            </button>
                            <input id="workspace-upload-structure-input" type="file" accept=".pdb,.ent,.cif" aria-label="Upload a structure file" class="hidden"/>
                            <button id="workspace-toggle-predict-btn" type="button" aria-expanded="${this.predictInputVisible}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">auto_awesome</span>
                                <span>Predict (ESMFold)</span>
                            </button>
                            <button id="workspace-import-bundle-btn" type="button" title="Import a saved .structscope.json session bundle" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-secondary hover:text-primary hover:border-border transition-colors">
                                <span class="material-symbols-outlined text-[14px]">folder_open</span>
                                <span>Open Session</span>
                            </button>
                            <input id="workspace-import-bundle-input" type="file" accept=".json,.structscope.json" aria-label="Import a .structscope.json session bundle" class="hidden"/>
                            <button id="workspace-export-bundle-btn" type="button" title="Save active workspace, 3D view &amp; story tour as a portable .structscope.json file" class="hidden items-center gap-1 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-raised text-[11px] font-label-sm text-accent hover:border-accent transition-colors">
                                <span class="material-symbols-outlined text-[14px]">save</span>
                                <span>Save Session</span>
                            </button>
                        </div>
                    </div>
                    <span id="workspace-input-feedback" role="alert" aria-live="polite" class="hidden font-body-sm text-[11px] text-warning"></span>
                    <div id="workspace-add-pdb-suggestions" class="flex flex-wrap gap-2"></div>
                    <div id="workspace-text-search-results" class="hidden flex-col gap-2 p-3 rounded-lg bg-surface-raised border border-border-subtle"></div>
                    <span id="workspace-upload-structure-feedback" role="status" aria-live="polite" class="hidden font-body-sm text-[11px] text-secondary"></span>

                    <div id="workspace-batch-add-container" class="flex flex-col gap-2 p-3 rounded-md bg-surface-raised border border-border-subtle ${this.batchInputVisible ? '' : 'hidden'}">
                        <textarea id="workspace-batch-pdb-input" rows="3" placeholder="Paste PDB IDs or accessions, separated by commas, spaces, or new lines (e.g. 4RLT, 3UG9, AF-P69905-F1)" aria-label="Paste multiple PDB IDs or accessions" class="w-full bg-surface border border-border rounded-md px-3 py-2 text-body-sm text-primary focus:outline-none focus:border-accent font-mono uppercase"></textarea>
                        <div class="flex items-center gap-3">
                            <button id="workspace-batch-add-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Add All</button>
                            <span id="workspace-batch-add-feedback" class="font-body-sm text-[11px] text-secondary"></span>
                        </div>
                    </div>

                    <div id="workspace-predict-container" class="flex flex-col gap-2 p-3 rounded-md bg-surface-raised border border-border-subtle ${this.predictInputVisible ? '' : 'hidden'}">
                        <textarea id="workspace-predict-sequence-input" rows="3" placeholder="Paste a raw amino-acid sequence (10-300 residues) to predict its structure via ESMFold - no existing accession needed" aria-label="Amino-acid sequence to predict a structure for" class="w-full bg-surface border border-border rounded-md px-3 py-2 text-body-sm text-primary focus:outline-none focus:border-accent font-mono uppercase"></textarea>
                        <div class="flex items-center gap-3">
                            <button id="workspace-predict-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Predict Structure</button>
                            <span id="workspace-predict-feedback" class="font-body-sm text-[11px] text-secondary"></span>
                        </div>
                    </div>

                    <div id="workspace-pdb-list-container" class="flex flex-col gap-2 mt-1">
                        <!-- Dynamic list of PDBs with chain dropdowns -->
                    </div>

                    <button id="workspace-run-btn" class="btn-primary-hard w-full py-3 mt-2 rounded-sm font-label-md text-label-md flex justify-center items-center gap-2">
                        <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: 'FILL' 1;">play_arrow</span>
                        Run Structural Alignment
                    </button>

                    <div id="workspace-discovery-panel-slot" class="${this.discoveryPanelVisible ? '' : 'hidden'}"></div>
                </div>

                <details id="workspace-parameters-disclosure" class="group border-t border-border pt-4">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            Alignment parameters
                        </span>
                        <span id="workspace-params-summary" class="font-mono text-[11px] text-muted">Water &amp; non-ligand ions filtered</span>
                    </summary>
                    <div class="flex flex-col gap-3 pt-3 pl-5">
                        <label class="flex items-center gap-3 cursor-pointer group" title="Removes crystallographic water molecules (HOH records) before alignment and analysis, since they carry no structural signal">
                            <input id="param-remove-water" type="checkbox" checked class="rounded border-border bg-surface-raised text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1"/>
                            <span class="font-body-sm text-body-sm text-secondary group-hover:text-primary transition-colors">Filter water molecules (HOH)</span>
                        </label>
                        <label class="flex items-center gap-3 cursor-pointer group" title="Drops ions and buffer molecules used in crystallization, but keeps real bound ligands intact for the Ligand tab">
                            <input id="param-remove-heteroatoms" type="checkbox" checked class="rounded border-border bg-surface-raised text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1"/>
                            <span class="font-body-sm text-body-sm text-secondary group-hover:text-primary transition-colors">Exclude non-ligand heteroatoms</span>
                        </label>
                    </div>
                </details>

                <details id="workspace-qc-disclosure" class="group border-t border-border pt-4">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            Pre-alignment structure quality check (Ramachandran &amp; Clashscore)
                        </span>
                    </summary>
                    <div class="flex flex-col gap-2 pt-3 pl-5">
                        <button id="workspace-run-qc-btn" type="button" class="btn-secondary self-start px-3 py-1.5 rounded-md font-label-sm text-label-sm">Run QC on all</button>
                        <div id="workspace-qc-summary" class="hidden flex-col gap-2"></div>
                    </div>
                </details>

                <details id="workspace-screen-disclosure" class="group border-t border-border pt-4">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            Batch screen (1 reference vs. many targets)
                        </span>
                        <span class="px-2 py-0.5 rounded bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary">Standalone pairwise TM-score tool</span>
                    </summary>
                    <div class="flex flex-col gap-3 pt-3 pl-5">
                        <span class="font-body-sm text-body-sm text-secondary">Rank a batch of structures by TM-score/RMSD against one reference - a fast pairwise screen, independent of the N-way alignment above.</span>
                        <label class="flex flex-col gap-1">
                            <span class="font-label-sm text-label-sm text-secondary">Reference structure</span>
                            <select id="screen-reference-select" aria-label="Reference structure for batch screen" class="bg-surface-raised border border-border rounded-md px-3 py-1.5 text-body-sm text-primary focus:outline-none focus:border-accent font-mono"></select>
                        </label>
                        <textarea id="screen-targets-input" rows="2" placeholder="Paste target PDB IDs or accessions to screen against the reference (e.g. 4RLT, 3UG9, AF-P69905-F1)" aria-label="Target structures to screen against the reference" class="w-full bg-surface-raised border border-border rounded-md px-3 py-2 text-body-sm text-primary focus:outline-none focus:border-accent font-mono uppercase"></textarea>
                        <div class="flex items-center gap-3">
                            <button id="screen-run-btn" type="button" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Run Screen</button>
                            <span id="screen-feedback" class="font-body-sm text-[11px] text-secondary"></span>
                        </div>
                        <div id="screen-results"></div>
                    </div>
                </details>
            </div>
        `;
        this.element = div;
        this.setupEventListeners();
        this.refreshPDBList();
        this._syncExperienceModeVisibility();

        if (this.isUploading) {
            const uploadBtn = this.element.querySelector('#workspace-upload-structure-btn');
            if (uploadBtn) uploadBtn.disabled = true;
        }
        if (this.isPredicting) {
            const predictBtn = this.element.querySelector('#workspace-predict-btn');
            if (predictBtn) predictBtn.disabled = true;
        }
        if (this.isAligning) {
            this.setAligning(true);
        }

        if (this.discoveryPanelVisible) {
            this.element.querySelector('#workspace-discovery-panel-slot').appendChild(this.discoveryPanel.render());
        }
        return div;
    }

    setMaxProteins(limit) {
        if (typeof limit === 'number' && limit > 0) {
            this.maxProteins = limit;
        }
    }

    setupEventListeners() {
        const addBtn = this.element.querySelector('#workspace-add-pdb-btn');
        const addInput = this.element.querySelector('#workspace-add-pdb-input');
        const runBtn = this.element.querySelector('#workspace-run-btn');
        const suggestionsContainer = this.element.querySelector('#workspace-add-pdb-suggestions');

        const renderSuggestions = (list) => {
            suggestionsContainer.innerHTML = "";
            const items = (list && list.length > 0) ? list.slice(0, 4) : [];
            items.forEach(item => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = "px-2 py-0.5 rounded-md bg-surface-raised border border-border-subtle font-label-sm text-label-sm text-secondary cursor-pointer hover:text-primary hover:border-border transition-colors";
                btn.textContent = item;
                btn.addEventListener('click', () => {
                    this.onAddPDB(item);
                    addInput.value = "";
                    renderSuggestions([]);
                });
                suggestionsContainer.appendChild(btn);
            });
        };

        const inputFeedback = this.element.querySelector('#workspace-input-feedback');
        const textSearchContainer = this.element.querySelector('#workspace-text-search-results');

        const setInputFeedback = (msg) => {
            if (!inputFeedback) return;
            inputFeedback.textContent = msg || '';
            inputFeedback.classList.toggle('hidden', !msg);
        };

        const clearTextSearch = () => {
            if (!textSearchContainer) return;
            textSearchContainer.classList.add('hidden');
            textSearchContainer.classList.remove('flex');
            textSearchContainer.innerHTML = '';
        };

        const runTextSearch = async (rawQuery) => {
            if (!this.onSearchByText || !textSearchContainer) {
                setInputFeedback(`"${rawQuery}" is not a recognized PDB/AlphaFold ID. Enter a 4-character PDB code (e.g. 4RLT) or AF-P69905-F1.`);
                return;
            }
            setInputFeedback('');
            textSearchContainer.classList.remove('hidden');
            textSearchContainer.classList.add('flex');
            textSearchContainer.innerHTML = `<span class="font-body-sm text-[11px] text-secondary">Searching proteins matching "${escapeHtml(rawQuery)}"…</span>`;
            try {
                const data = await this.onSearchByText(rawQuery);
                const hits = data?.results || [];
                if (hits.length === 0) {
                    textSearchContainer.innerHTML = `<span class="font-body-sm text-[11px] text-secondary">No proteins found for "${escapeHtml(rawQuery)}". Try "insulin", "jellyfish", "hemoglobin", or a 4-character PDB ID.</span>`;
                    return;
                }
                textSearchContainer.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="font-label-sm text-[10px] uppercase tracking-wider text-accent font-semibold">Matches for "${escapeHtml(rawQuery)}" — click to add &amp; view in 3D</span>
                        <button type="button" id="close-text-search-btn" class="text-secondary hover:text-primary text-[11px]">Close</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        ${hits.map(item => `
                            <button type="button" data-search-pdb="${escapeHtml(item.pdb_id)}" class="text-search-hit-btn text-left p-2.5 rounded-md bg-surface border border-border-subtle hover:border-accent transition-colors flex flex-col gap-1">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="font-label-sm text-label-sm font-semibold text-primary line-clamp-1">${escapeHtml(item.title)}</span>
                                    <span class="px-1.5 py-0.5 rounded bg-accent-muted text-accent font-mono text-[10px] shrink-0">${escapeHtml(item.pdb_id)}</span>
                                </div>
                                ${item.simple_summary ? `<span class="font-body-sm text-[11px] text-secondary line-clamp-2">${escapeHtml(item.simple_summary)}</span>` : ''}
                                <span class="font-mono text-[10px] text-muted truncate">${escapeHtml([item.organism, item.resolution].filter(v => v && v !== 'N/A').join(' · ') || item.category || 'PDB')}</span>
                            </button>
                        `).join('')}
                    </div>
                `;
                textSearchContainer.querySelector('#close-text-search-btn')?.addEventListener('click', clearTextSearch);
                textSearchContainer.querySelectorAll('.text-search-hit-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const chosenId = btn.dataset.searchPdb;
                        if (chosenId) {
                            this.onAddPDB(chosenId);
                            addInput.value = '';
                            renderSuggestions([]);
                            clearTextSearch();
                        }
                    });
                });
            } catch (err) {
                textSearchContainer.innerHTML = `<span class="font-body-sm text-[11px] text-error">${escapeHtml(err.message || 'Search failed.')}</span>`;
            }
        };

        const handlePrimarySubmit = () => {
            const raw = addInput.value.trim();
            if (!raw) {
                setInputFeedback('Type a protein name (like "jellyfish" or "insulin") or a 4-character PDB code first.');
                return;
            }
            const val = raw.toUpperCase();
            if (isValidPdbId(val)) {
                setInputFeedback('');
                clearTextSearch();
                this.onAddPDB(val);
                addInput.value = "";
                renderSuggestions([]);
                return;
            }
            if (raw.length >= 2 && this.onSearchByText) {
                void runTextSearch(raw);
            } else {
                setInputFeedback(`"${raw}" isn't a valid PDB ID or accession (try 4RLT or AF-P69905-F1).`);
            }
        };

        addInput.addEventListener('input', () => {
            clearTimeout(this.suggestTimeout);
            setInputFeedback('');
            clearTextSearch();
            const q = addInput.value.trim();
            if (q.length < 1) {
                renderSuggestions([]);
                return;
            }
            this.suggestTimeout = setTimeout(() => {
                fetchSuggestions(q).then(data => {
                    if (addInput.value.trim() === q) {
                        renderSuggestions(data.suggestions);
                    }
                }).catch(err => {
                    console.error("Autocomplete suggestions failed:", err);
                });
            }, 300);
        });

        addBtn.addEventListener('click', handlePrimarySubmit);

        addInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handlePrimarySubmit();
            }
        });

        runBtn.addEventListener('click', () => {
            if (this.selectedPDBs.length < 2) return;
            this.onRunAlignment();
        });

        this.element.querySelector('#workspace-run-qc-btn').addEventListener('click', () => { void this.runQcOnAll(); });

        const importBundleBtn = this.element.querySelector('#workspace-import-bundle-btn');
        const importBundleInput = this.element.querySelector('#workspace-import-bundle-input');
        const exportBundleBtn = this.element.querySelector('#workspace-export-bundle-btn');
        importBundleBtn?.addEventListener('click', () => importBundleInput?.click());
        importBundleInput?.addEventListener('change', async () => {
            const file = importBundleInput.files?.[0];
            importBundleInput.value = '';
            if (!file || !this.onImportSessionBundle) return;
            try {
                const text = await file.text();
                await this.onImportSessionBundle(text);
            } catch (err) {
                setInputFeedback(err?.message || 'Could not import session bundle.');
            }
        });
        exportBundleBtn?.addEventListener('click', () => this.onExportSessionBundle?.());

        const toggleBatchBtn = this.element.querySelector('#workspace-toggle-batch-add-btn');
        const batchContainer = this.element.querySelector('#workspace-batch-add-container');
        const batchInput = this.element.querySelector('#workspace-batch-pdb-input');
        const batchAddBtn = this.element.querySelector('#workspace-batch-add-btn');
        const batchFeedback = this.element.querySelector('#workspace-batch-add-feedback');

        const togglePredictBtn = this.element.querySelector('#workspace-toggle-predict-btn');
        const predictContainer = this.element.querySelector('#workspace-predict-container');
        const predictInput = this.element.querySelector('#workspace-predict-sequence-input');
        const predictBtn = this.element.querySelector('#workspace-predict-btn');
        const predictFeedback = this.element.querySelector('#workspace-predict-feedback');

        const syncInputModeState = () => {
            batchContainer.classList.toggle('hidden', !this.batchInputVisible);
            predictContainer.classList.toggle('hidden', !this.predictInputVisible);
            toggleBatchBtn.setAttribute('aria-expanded', String(this.batchInputVisible));
            togglePredictBtn.setAttribute('aria-expanded', String(this.predictInputVisible));
            toggleBatchBtn.classList.toggle('border-accent', this.batchInputVisible);
            toggleBatchBtn.classList.toggle('text-accent', this.batchInputVisible);
            togglePredictBtn.classList.toggle('border-accent', this.predictInputVisible);
            togglePredictBtn.classList.toggle('text-accent', this.predictInputVisible);
        };
        syncInputModeState();

        toggleBatchBtn.addEventListener('click', () => {
            this.batchInputVisible = !this.batchInputVisible;
            if (this.batchInputVisible) this.predictInputVisible = false;
            syncInputModeState();
            if (this.batchInputVisible) batchInput.focus();
        });

        batchAddBtn.addEventListener('click', async () => {
            batchAddBtn.disabled = true;
            try {
                const raw = batchInput.value;
                const tokens = raw.split(/[\s,]+/).map(t => t.trim().toUpperCase()).filter(Boolean);

                const toAdd = [];
                const invalid = [];
                let duplicates = 0;
                const seen = new Set(this.selectedPDBs);

                tokens.forEach(token => {
                    if (!isValidPdbId(token)) {
                        invalid.push(token);
                        return;
                    }
                    if (seen.has(token)) {
                        duplicates += 1;
                        return;
                    }
                    seen.add(token);
                    toAdd.push(token);
                });

                let overCap = 0;
                let addedCount = 0;
                if (toAdd.length > 0) {
                    const result = await this.onAddManyPDBs(toAdd);
                    addedCount = result?.added ? result.added.length : toAdd.length;
                    overCap = result?.overCap || 0;
                }

                const parts = [];
                if (addedCount > 0) parts.push(`Added ${addedCount}.`);
                else if (toAdd.length > 0 && overCap === 0) parts.push('Could not fetch structure metadata — check the ID(s) or connection.');
                if (duplicates > 0) parts.push(`Skipped ${duplicates} already in the workspace.`);
                if (invalid.length > 0) parts.push(`Couldn't recognize: ${invalid.join(', ')}.`);
                if (overCap > 0) parts.push(`Skipped ${overCap} — workspace limit is ${this.maxProteins} structures.`);
                if (parts.length === 0) parts.push('Nothing to add — paste at least one ID.');
                batchFeedback.innerText = parts.join(' ');

                if (addedCount > 0) batchInput.value = "";
            } finally {
                batchAddBtn.disabled = false;
            }
        });

        const uploadBtn = this.element.querySelector('#workspace-upload-structure-btn');
        const uploadInput = this.element.querySelector('#workspace-upload-structure-input');
        const uploadFeedback = this.element.querySelector('#workspace-upload-structure-feedback');

        uploadBtn.addEventListener('click', () => uploadInput.click());

        uploadInput.addEventListener('change', async () => {
            const file = uploadInput.files?.[0];
            uploadInput.value = ""; // allow re-selecting the same file later
            if (!file) return;

            this.isUploading = true;
            uploadBtn.disabled = true;
            uploadFeedback.classList.remove('hidden');
            uploadFeedback.innerText = `Uploading ${file.name}...`;
            try {
                await this.onUploadStructure(file);
                uploadFeedback.innerText = `Added ${file.name}.`;
            } catch (err) {
                uploadFeedback.innerText = err.message || `Upload of ${file.name} failed.`;
            } finally {
                this.isUploading = false;
                uploadBtn.disabled = false;
            }
        });

        this.element.querySelector('#screen-reference-select')?.addEventListener('change', () => {
            const resBox = this.element?.querySelector('#screen-results');
            if (resBox) resBox.innerHTML = '';
        });

        const screenRunBtn = this.element.querySelector('#screen-run-btn');
        screenRunBtn.addEventListener('click', () => { void this.runScreen(); });

        const paramWater = this.element.querySelector('#param-remove-water');
        const paramHetero = this.element.querySelector('#param-remove-heteroatoms');
        paramWater?.addEventListener('change', () => this._updateParamsSummary());
        paramHetero?.addEventListener('change', () => this._updateParamsSummary());

        togglePredictBtn.addEventListener('click', () => {
            this.predictInputVisible = !this.predictInputVisible;
            if (this.predictInputVisible) this.batchInputVisible = false;
            syncInputModeState();
            if (this.predictInputVisible) predictInput.focus();
        });

        predictBtn.addEventListener('click', async () => {
            const rawLines = predictInput.value.trim().split(/\r?\n/).filter(l => !l.trim().startsWith('>'));
            const sequence = rawLines.join('').trim().toUpperCase().replace(/[^A-Z]/g, (ch) => (/\s/.test(ch) ? '' : ch));
            if (sequence.length < 10 || sequence.length > 300 || !/^[A-Z]+$/.test(sequence)) {
                predictFeedback.innerText = sequence.length > 300
                    ? `Sequence has ${sequence.length} residues — ESMFold limit is 300 residues.`
                    : 'Enter 10–300 standard amino-acid letters (FASTA headers skipped automatically).';
                return;
            }

            this.isPredicting = true;
            predictBtn.disabled = true;
            predictFeedback.innerText = `Predicting structure for ${sequence.length} residues (this can take up to a minute)…`;
            try {
                await this.onPredictFromSequence(sequence);
                predictFeedback.innerText = `Structure predicted for ${sequence.length} residues.`;
                predictInput.value = "";
            } catch (err) {
                predictFeedback.innerText = err.message || 'Structure prediction failed.';
            } finally {
                this.isPredicting = false;
                predictBtn.disabled = false;
            }
        });
    }

    _updateParamsSummary() {
        const summaryEl = this.element?.querySelector('#workspace-params-summary');
        if (!summaryEl) return;
        const { removeWater, removeHeteroatoms } = this.getParameters();
        if (removeWater && removeHeteroatoms) {
            summaryEl.textContent = 'Water & non-ligand ions filtered';
        } else if (removeWater) {
            summaryEl.textContent = 'Water filtered · ions kept';
        } else if (removeHeteroatoms) {
            summaryEl.textContent = 'Water kept · non-ligand ions filtered';
        } else {
            summaryEl.textContent = 'No pre-alignment filtering';
        }
    }

    _syncExperienceModeVisibility() {
        if (!this.element) return;
        const isExplorer = getExperienceMode() === 'explorer';
        const hideAll = isExplorer || this.selectedPDBs.length === 0;
        const paramsEl = this.element.querySelector('#workspace-parameters-disclosure');
        if (paramsEl) paramsEl.classList.toggle('hidden', isExplorer || this.selectedPDBs.length < 2);
        ['#workspace-qc-disclosure', '#workspace-screen-disclosure'].forEach(sel => {
            const el = this.element.querySelector(sel);
            if (el) el.classList.toggle('hidden', hideAll);
        });
    }

    _syncShowcaseTabsUI() {
        if (!this.element) return;
        const panels = {
            demos: this.element.querySelector('#workspace-quick-start'),
            tours: this.element.querySelector('#workspace-story-tours'),
            missions: this.element.querySelector('#workspace-detective-missions'),
        };
        const tabs = {
            demos: this.element.querySelector('#showcase-tab-demos'),
            tours: this.element.querySelector('#showcase-tab-tours'),
            missions: this.element.querySelector('#showcase-tab-missions'),
        };
        const activeCls = ['bg-accent-muted', 'text-accent', 'border-accent/40'];
        const idleCls = ['text-secondary', 'hover:text-primary', 'border-transparent'];

        Object.entries(panels).forEach(([key, panel]) => {
            panel?.classList.toggle('hidden', key !== this.activeShowcaseTab);
        });
        Object.entries(tabs).forEach(([key, btn]) => {
            if (!btn) return;
            const isActive = key === this.activeShowcaseTab;
            btn.setAttribute('aria-selected', String(isActive));
            activeCls.forEach(c => btn.classList.toggle(c, isActive));
            idleCls.forEach(c => btn.classList.toggle(c, !isActive));
        });
    }

    _renderWorkflowGuide() {
        const guideEl = this.element?.querySelector('#workspace-workflow-guide');
        if (!guideEl) return;

        const isExplorer = getExperienceMode() === 'explorer';
        const count = this.selectedPDBs.length;
        let badge;
        let title;
        let subtitle;
        let badgeClass = 'bg-surface border border-border-subtle text-secondary';

        if (count === 0) {
            badge = isExplorer ? 'Explorer Mode' : 'Step 1 of 2';
            title = isExplorer ? 'Pick a Molecular Machine to Explore!' : 'Add Protein Structures';
            subtitle = isExplorer
                ? 'Type any real-world topic above (like "glowing jellyfish", "caffeine", or "spider silk"), or launch an Interactive 3D Story Tour below!'
                : 'Search by plain-English protein name, enter a PDB/AlphaFold ID (e.g. 4RLT, AF-P69905-F1), upload a .pdb/.cif file, or pick a curated demo below.';
        } else if (count === 1) {
            badge = 'Single-Structure Mode';
            title = `1 Structure Loaded (${this.selectedPDBs[0]})`;
            subtitle = isExplorer
                ? 'Spin and click any part of your 3D protein on the right to see what each brick does and test mutations — or click "What is this?" below!'
                : "Inspect it directly in 3D & the Ligands tab, click 'What is this?' to decode its function via Foldseek, or add 1 more structure to run 3D Alignment.";
        } else {
            badge = 'Step 2 of 2';
            title = `Ready to Align (${count} Structures)`;
            subtitle = "Click 'View 3D' on any card to preview it individually, or click 'Run Structural Alignment' below to superimpose all structures together.";
            badgeClass = 'bg-accent-muted border border-accent/30 text-accent';
        }

        guideEl.innerHTML = `
            <div class="flex items-center gap-2 flex-wrap">
                <span data-field="badge" class="px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider ${badgeClass}"></span>
                <span data-field="title" class="font-label-md text-label-md text-primary"></span>
            </div>
            <p data-field="subtitle" class="font-body-sm text-[12px] text-secondary leading-relaxed"></p>
        `;
        guideEl.querySelector('[data-field="badge"]').textContent = badge;
        guideEl.querySelector('[data-field="title"]').textContent = title;
        guideEl.querySelector('[data-field="subtitle"]').textContent = subtitle;
    }

    updateState(selectedPDBs, chainSelections, pdbMetadata) {
        this.selectedPDBs = selectedPDBs;
        this.chainSelections = chainSelections;
        this.pdbMetadata = pdbMetadata;
        // A removed/replaced structure invalidates whatever the Discovery
        // panel is showing - rather than leave it displaying results for a
        // structure no longer in the workspace, close it.
        if (this.discoveryPanelVisible && !this.selectedPDBs.includes(this.discoveryPanel.pdbId)) {
            this.hideDiscoveryPanel();
        }
        this.refreshPDBList();
    }

    setLoadingChains(isLoading) {
        this.isLoadingChains = isLoading;
        this.refreshPDBList();

        // Guard against submitting an alignment while a just-added structure's
        // chain selection hasn't resolved yet, which would silently persist
        // an incomplete chain_selection for that run.
        const runBtn = this.element?.querySelector('#workspace-run-btn');
        if (runBtn) runBtn.disabled = isLoading;
    }

    showDiscoveryPanel(pdbId) {
        this.discoveryPanelVisible = true;
        const slot = this.element.querySelector('#workspace-discovery-panel-slot');
        slot.classList.remove('hidden');
        slot.innerHTML = '';
        slot.appendChild(this.discoveryPanel.render());
        void this.discoveryPanel.runFor(pdbId);
        slot.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
        slot.querySelector('#discovery-panel-close-btn')?.focus?.();
    }

    // Reopens a Discover run loaded from the Dashboard/History tab - hands
    // the saved result straight to the panel instead of re-running Foldseek.
    showSavedDiscoveryResults(results) {
        this.discoveryPanelVisible = true;
        if (!this.element) return;
        const slot = this.element.querySelector('#workspace-discovery-panel-slot');
        slot.classList.remove('hidden');
        slot.innerHTML = '';
        slot.appendChild(this.discoveryPanel.render());
        this.discoveryPanel.loadSavedResults(results);
    }

    hideDiscoveryPanel() {
        this.discoveryPanelVisible = false;
        const slot = this.element?.querySelector('#workspace-discovery-panel-slot');
        if (slot) {
            slot.classList.add('hidden');
            slot.innerHTML = '';
        }
    }

    _renderStoryToursSection(container) {
        const storyToursContainer = container.querySelector('#workspace-story-tours');
        if (!storyToursContainer) return;
        STORY_TOURS.forEach(tour => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = "story-tour-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1 shadow-sm";
            btn.innerHTML = `
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${escapeHtml(tour.icon)}</span>
                        ${escapeHtml(tour.title)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent">${escapeHtml(tour.tag)}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${escapeHtml(tour.summary)}</span>
                <span class="font-mono text-[10px] text-muted mt-0.5">PDB ${escapeHtml(tour.pdbId)} &middot; ${tour.chapters.length} Guided Chapters</span>
            `;
            btn.addEventListener('click', () => {
                if (this.onStartStoryTour) {
                    this.onStartStoryTour(tour);
                } else {
                    this.onAddPDB?.(tour.pdbId);
                }
            });
            storyToursContainer.appendChild(btn);
        });
    }

    _renderMissionsSection(container) {
        const missionsContainer = container.querySelector('#workspace-detective-missions');
        if (!missionsContainer) return;
        PROTEIN_DETECTIVE_MISSIONS.forEach(mission => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'detective-mission-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1 shadow-sm';
            btn.innerHTML = `
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${escapeHtml(mission.icon)}</span>
                        ${escapeHtml(mission.title)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent">${escapeHtml(mission.tag)}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${escapeHtml(mission.summary)}</span>
                <span class="font-mono text-[10px] text-muted mt-0.5">PDB ${escapeHtml(mission.pdbId)} &middot; ${mission.steps.length} Interactive Clue${mission.steps.length === 1 ? '' : 's'}</span>
            `;
            btn.addEventListener('click', () => {
                if (this.onStartMission) {
                    this.onStartMission(mission);
                } else {
                    this.onAddPDB?.(mission.pdbId);
                }
            });
            missionsContainer.appendChild(btn);
        });
    }

    refreshPDBList() {
        if (!this.element) return;

        this._renderWorkflowGuide();
        this._syncExperienceModeVisibility();

        const badge = this.element.querySelector('#workspace-pdb-count-badge');
        badge.innerText = `${this.selectedPDBs.length} Protein${this.selectedPDBs.length !== 1 ? 's' : ''}`;
        this.discoveryPanel.syncWorkspaceSelection?.();

        const runBtn = this.element.querySelector('#workspace-run-btn');
        if (runBtn) runBtn.classList.toggle('hidden', this.selectedPDBs.length < 2);
        const exportBundleBtn = this.element.querySelector('#workspace-export-bundle-btn');
        if (exportBundleBtn) {
            const hasStructures = this.selectedPDBs.length > 0;
            exportBundleBtn.classList.toggle('hidden', !hasStructures);
            exportBundleBtn.classList.toggle('inline-flex', hasStructures);
        }

        const qcSummary = this.element.querySelector('#workspace-qc-summary');
        const qcKey = this.selectedPDBs.join(',');
        if (qcSummary && this._lastQcStructuresKey !== qcKey) {
            this._lastQcStructuresKey = qcKey;
            qcSummary.innerHTML = '';
            qcSummary.classList.add('hidden');
            qcSummary.classList.remove('flex');
        }

        const referenceSelect = this.element.querySelector('#screen-reference-select');
        if (referenceSelect) {
            const previous = referenceSelect.value;
            referenceSelect.innerHTML = this.selectedPDBs
                .map(pid => `<option value="${escapeHtml(pid)}">${escapeHtml(pid)}</option>`)
                .join('');
            if (this.selectedPDBs.includes(previous)) referenceSelect.value = previous;
        }

        const container = this.element.querySelector('#workspace-pdb-list-container');
        if (this.isLoadingChains) {
            container.innerHTML = `
                <div class="flex items-center justify-center py-4 gap-2 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Loading structure chains...
                </div>
            `;
            return;
        }

        container.innerHTML = "";
        if (this.selectedPDBs.length === 0) {
            this._renderEmptyShowcase(container);
            return;
        }

        this.selectedPDBs.forEach(pid => this._renderPDBCard(pid, container));
    }

    _renderEmptyShowcase(container) {
            container.innerHTML = `
                <div id="workspace-showcase-section" class="flex flex-col gap-3 py-2 w-full">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                        <div class="flex flex-col gap-0.5 text-left">
                            <span class="font-headline-sm text-headline-sm font-semibold text-primary flex items-center gap-1.5">
                                <span class="material-symbols-outlined text-[18px] text-accent">explore</span>
                                Explore Showcase
                            </span>
                            <span class="font-body-sm text-[11px] text-muted">Add a structure to analyze it on its own, or 2+ to align them — or pick a showcase:</span>
                        </div>
                        <div class="inline-flex items-center p-0.5 rounded-md bg-surface-raised border border-border-subtle gap-0.5" role="tablist" aria-label="Showcase views">
                            <button type="button" id="showcase-tab-demos" role="tab" aria-selected="true" class="px-2.5 py-1 rounded text-[11px] font-label-sm border transition-colors inline-flex items-center gap-1">
                                <span class="material-symbols-outlined text-[13px]">compare</span>
                                Compare Demos (${QUICK_START_EXAMPLES.length})
                            </button>
                            <button type="button" id="showcase-tab-tours" role="tab" aria-selected="false" class="px-2.5 py-1 rounded text-[11px] font-label-sm border transition-colors inline-flex items-center gap-1">
                                <span class="material-symbols-outlined text-[13px]">auto_stories</span>
                                3D Story Tours (${STORY_TOURS.length})
                            </button>
                            <button type="button" id="showcase-tab-missions" role="tab" aria-selected="false" class="px-2.5 py-1 rounded text-[11px] font-label-sm border transition-colors inline-flex items-center gap-1">
                                <span class="material-symbols-outlined text-[13px]">mystery</span>
                                Detective Missions (${PROTEIN_DETECTIVE_MISSIONS.length})
                            </button>
                        </div>
                    </div>
                    <div id="workspace-quick-start" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left"></div>
                    <div id="workspace-story-tours" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left"></div>
                    <div id="workspace-detective-missions" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left"></div>
                </div>
            `;
            container.querySelector('#showcase-tab-demos')?.addEventListener('click', () => {
                this.activeShowcaseTab = 'demos';
                this._syncShowcaseTabsUI();
            });
            container.querySelector('#showcase-tab-tours')?.addEventListener('click', () => {
                this.activeShowcaseTab = 'tours';
                this._syncShowcaseTabsUI();
            });
            container.querySelector('#showcase-tab-missions')?.addEventListener('click', () => {
                this.activeShowcaseTab = 'missions';
                this._syncShowcaseTabsUI();
            });
            this._renderStoryToursSection(container);
            this._renderMissionsSection(container);
            this._syncShowcaseTabsUI();
            if (!this.isSharedView && !getOnboardingDismissed()) {
                const hint = document.createElement('div');
                hint.id = 'workspace-onboarding-hint';
                hint.className = "flex items-start justify-between gap-3 bg-surface-raised border border-border-subtle rounded-md px-4 py-3 mt-1 max-w-md mx-auto text-left";
                const hintText = document.createElement('span');
                hintText.className = "font-body-sm text-body-sm text-secondary";
                hintText.textContent = "Three ways to add a structure: type a PDB ID or accession above, upload a file, or paste a batch of IDs - pick whichever fits what you already have.";
                const dismissBtn = document.createElement('button');
                dismissBtn.id = 'workspace-onboarding-dismiss-btn';
                dismissBtn.type = 'button';
                dismissBtn.className = "text-secondary hover:text-primary shrink-0";
                dismissBtn.setAttribute('aria-label', 'Dismiss');
                dismissBtn.innerHTML = '<span class="material-symbols-outlined text-[16px]">close</span>';
                dismissBtn.addEventListener('click', () => {
                    setOnboardingDismissed();
                    hint.remove();
                });
                hint.appendChild(hintText);
                hint.appendChild(dismissBtn);
                container.insertBefore(hint, container.firstChild);
            }
            const quickStartContainer = container.querySelector('#workspace-quick-start');
            if (quickStartContainer && this.onQuickStart) {
                QUICK_START_EXAMPLES.forEach(ex => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = "quick-start-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1.5 shadow-sm";
                    btn.innerHTML = `
                        <div class="flex items-center justify-between w-full">
                            <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                                <span class="material-symbols-outlined text-[18px] text-accent">${ex.icon || 'science'}</span>
                                ${ex.label}
                            </span>
                            <span class="px-2 py-0.5 rounded text-[10px] font-mono tracking-wide bg-surface-raised border border-border-subtle text-secondary">${ex.tag || 'Demo'}</span>
                        </div>
                        <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${ex.description || ''}</span>
                        <span class="font-mono text-[11px] text-muted mt-1 flex items-center gap-1">
                            <span class="material-symbols-outlined text-[13px]">dataset</span>
                            ${ex.pdbIds.join(' + ')}
                        </span>
                    `;
                    btn.addEventListener('click', () => this.onQuickStart(ex.pdbIds));
            quickStartContainer.appendChild(btn);
        });
    }
    }

    async runScreen() {
        const qcSummary = this.element.querySelector('#workspace-qc-summary');
        const qcKey = this.selectedPDBs.join(',');
        if (qcSummary && this._lastQcStructuresKey !== qcKey) {
            this._lastQcStructuresKey = qcKey;
            qcSummary.innerHTML = '';
            qcSummary.classList.add('hidden');
            qcSummary.classList.remove('flex');
        }

        const referenceSelect = this.element.querySelector('#screen-reference-select');
        const targetsInput = this.element.querySelector('#screen-targets-input');
        const runBtn = this.element.querySelector('#screen-run-btn');
        const feedback = this.element.querySelector('#screen-feedback');
        const resultsContainer = this.element.querySelector('#screen-results');

        const referenceId = referenceSelect.value;
        const tokens = targetsInput.value.split(/[\s,]+/).map(t => t.trim().toUpperCase()).filter(Boolean);
        const rawValid = [...new Set(tokens.filter(t => isValidPdbId(t)))];
        const targetIds = rawValid.filter(t => t !== referenceId);
        const invalid = tokens.filter(t => !isValidPdbId(t));

        if (!referenceId) {
            feedback.innerText = 'Add a structure to the workspace to use as a reference first.';
            return;
        }
        if (targetIds.length === 0) {
            if (rawValid.includes(referenceId)) {
                feedback.innerText = 'Target list matches only the reference structure — add a different structure to compare.';
            } else {
                feedback.innerText = invalid.length > 0
                    ? `Couldn't recognize: ${invalid.join(', ')}.`
                    : 'Paste at least one target PDB ID or accession.';
            }
            return;
        }

        runBtn.disabled = true;
        resultsContainer.innerHTML = '';
        feedback.innerText = `Screening ${targetIds.length} structure(s) against ${referenceId}...`;
        try {
            const data = await screenStructures(referenceId, targetIds);
            feedback.innerText = invalid.length > 0 ? `Couldn't recognize: ${invalid.join(', ')}.` : '';
            this.renderScreenResults(resultsContainer, data);
        } catch (err) {
            feedback.innerText = err.message || 'Structure screen failed.';
        } finally {
            runBtn.disabled = false;
        }
    }

    renderScreenResults(container, data) {
        const list = data.results || [];
        const rows = list.length > 0
            ? list.map(r => `
            <tr>
                <td class="py-1.5 font-mono">${escapeHtml(r.pdb_id)}</td>
                <td class="py-1.5 text-right font-mono">${r.tm_score != null ? r.tm_score.toFixed(3) : '—'}</td>
                <td class="py-1.5 text-right font-mono">${r.rmsd != null ? r.rmsd.toFixed(2) : '—'}</td>
            </tr>
        `).join('')
            : `<tr><td colspan="3" class="py-3 text-center text-secondary">No comparable targets returned.</td></tr>`;

        container.innerHTML = `
            <div class="overflow-x-auto mt-1">
                <table class="w-full text-left border-collapse">
                    <thead class="font-label-sm text-label-sm text-secondary">
                        <tr>
                            <th class="py-2 border-b border-border font-medium">Structure</th>
                            <th class="py-2 border-b border-border font-medium text-right">TM-score</th>
                            <th class="py-2 border-b border-border font-medium text-right">RMSD (Å)</th>
                        </tr>
                    </thead>
                    <tbody class="font-body-sm text-body-sm text-primary divide-y divide-border-subtle">
                        ${rows}
                    </tbody>
                </table>
            </div>
        `;
    }

    _chainsOptionsHTML(pid, meta) {
        if (!meta?.chains?.length) return `<option value="A">Chain A</option>`;
        return meta.chains
            .map(c => {
                const safeId = escapeHtml(c.id);
                const selectedAttr = (this.chainSelections[pid] === c.id) ? "selected" : "";
                return `<option value="${safeId}" ${selectedAttr}>Chain ${safeId} (${escapeHtml(c.residue_count)} residues)</option>`;
            })
            .join('');
    }

    // RCSB's primary-citation lookup - prefer a PubMed link when an ID is
    // present (more reliably resolvable than every DOI), fall back to the
    // DOI resolver otherwise. AlphaFold/SWISS-MODEL/ESMFold structures have
    // no citation concept, so meta has no `citation` field for those at all.
    _citationLinkHTML(meta) {
        if (!meta?.citation?.pubmed_id && !meta?.citation?.doi) return '';
        const citation = meta.citation;
        const href = citation.pubmed_id
            ? `https://pubmed.ncbi.nlm.nih.gov/${citation.pubmed_id}/`
            : `https://doi.org/${citation.doi}`;
        const label = citation.pubmed_id ? 'PubMed' : 'DOI';
        return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="pdb-citation-link font-body-sm text-[11px] text-accent hover:underline pl-0.5" title="${escapeHtml(citation.title || '')}">View publication (${label})</a>`;
    }

    _collectMetaParts(meta) {
        if (!meta) return [];
        const parts = [meta.method, meta.resolution, meta.organism]
            .filter(v => v && v !== 'N/A')
            .map(v => escapeHtml(v));
        if (meta.source === 'upload' && meta.original_filename) {
            parts.push(escapeHtml(meta.original_filename));
        }
        if (meta.total_atoms) {
            parts.push(`${Number(meta.total_atoms).toLocaleString('en-US')} atoms`);
        }
        if (meta.format === 'cif' && meta.source === 'pdb') {
            parts.push('mmCIF');
        }
        return parts;
    }

    _buildTechnicalDetailsHTML(pid, meta) {
        const gapChains = (meta?.chains || []).filter(c => c.gaps?.length > 0);
        const gapCount = gapChains.reduce((sum, c) => sum + c.gaps.length, 0);
        const gapTooltip = gapChains
            .flatMap(c => c.gaps.map(g => `Chain ${c.id}: residues ${g.after + 1}-${g.before - 1} missing`))
            .join('; ');
        const gapLabel = gapCount === 1 ? 'region' : 'regions';
        const largeLabel = meta?.file_size_mb ? `${meta.file_size_mb.toFixed(1)} MB` : '25k+ atoms';

        const badges = [
            meta?.is_large_structure ? `<span class="pdb-large-badge font-body-sm text-[11px] text-warning" title="Large macromolecular assembly - 3D viewer automatically uses fast trace/VDW surface optimizations.">Large complex (${largeLabel})</span>` : '',
            meta?.is_nmr ? `<span class="pdb-nmr-badge font-body-sm text-[11px] text-tertiary" title="Showing model 1 of ${meta.num_models} - other conformers in this NMR ensemble aren't analyzed.">NMR · ${meta.num_models} models (model 1 shown)</span>` : '',
            gapCount > 0 ? `<span class="pdb-gaps-badge font-body-sm text-[11px] text-tertiary" title="${escapeHtml(gapTooltip)}">${gapCount} disordered ${gapLabel}</span>` : '',
            meta?.source === 'pdb' ? `<span id="validation-badge-${pid}" class="pdb-validation-badge font-body-sm text-[11px] text-tertiary" title="From wwPDB's own validation pipeline. Archive percentile is how this structure's clashscore/Ramachandran-outlier rate compares to every other validated entry in the archive - higher is better.">${this._validationBadgeContent(pid)}</span>` : '',
            meta?.source === 'pdb' ? `<span id="cath-badge-${pid}" class="pdb-cath-badge font-body-sm text-[11px] text-tertiary">${this._cathBadgeContent(pid)}</span>` : '',
            meta?.source === 'pdb' ? `<span id="assembly-badge-${pid}" class="pdb-assembly-badge font-body-sm text-[11px] text-tertiary">${this._assemblyBadgeContent(pid)}</span>` : '',
            this._citationLinkHTML(meta),
        ].filter(Boolean);

        if (badges.length === 0) return '';
        return `
            <details class="pdb-technical-details group mt-1 pt-1.5 border-t border-border-subtle">
                <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden">
                    <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                    <span>Technical details &amp; validation</span>
                </summary>
                <div class="flex flex-col gap-1 pt-1.5 pl-4">
                    ${badges.join('')}
                </div>
            </details>
        `;
    }

    _renderPDBCard(pid, container) {
        const meta = this.pdbMetadata[pid];
        const div = document.createElement('div');
        div.className = "flex flex-col gap-1.5 p-3 rounded-md bg-surface-raised border border-border-subtle";

        const chainsOptionsHTML = this._chainsOptionsHTML(pid, meta);
        const sourceLabel = SOURCE_LABELS[meta?.source] || 'PDB';
        const metaParts = this._collectMetaParts(meta);
        const technicalDetailsHTML = this._buildTechnicalDetailsHTML(pid, meta);

        const safePid = escapeHtml(pid);
        div.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0 flex-wrap">
                    <span class="font-headline-sm text-body-md font-bold text-primary font-mono">${safePid}</span>
                    <span class="px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase source-badge">${escapeHtml(sourceLabel)}</span>
                    <select class="bg-surface border border-border rounded-md px-2 py-1 text-body-sm text-secondary focus:outline-none focus:border-accent font-mono chain-select" data-pdb="${safePid}" aria-label="Select chain for ${safePid}">
                        ${chainsOptionsHTML}
                    </select>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" class="preview-3d-btn inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary hover:text-accent px-2 py-1 rounded-md hover:bg-surface transition-colors whitespace-nowrap" data-pdb="${safePid}" title="Preview ${safePid} individually in the 3D viewer"><span class="material-symbols-outlined text-[14px]">deployed_code</span><span>View 3D</span></button>
                    <button class="discover-structure-btn inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary hover:text-accent px-2 py-1 rounded-md hover:bg-surface transition-colors whitespace-nowrap" data-pdb="${safePid}" title="Identify fold & function via Foldseek"><span class="material-symbols-outlined text-[14px]">travel_explore</span><span>What is this?</span></button>
                    <button class="text-error hover:text-red-400 p-1 rounded-md hover:bg-surface transition-colors remove-pdb-btn" data-pdb="${safePid}" aria-label="Remove structure ${safePid}">
                        <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                </div>
            </div>
            ${metaParts.length > 0 ? `<span class="pdb-meta-line font-body-sm text-[11px] text-secondary pl-0.5">${metaParts.join(' · ')}</span>` : ''}
            ${technicalDetailsHTML}
        `;

        // Bind events
        div.querySelector('.chain-select').addEventListener('change', (e) => {
            this.onChainSelection(pid, e.target.value);
        });

        div.querySelector('.remove-pdb-btn').addEventListener('click', () => {
            this.onRemovePDB(pid);
        });

        div.querySelector('.preview-3d-btn')?.addEventListener('click', () => {
            if (this.onPreviewIn3D) {
                this.onPreviewIn3D(pid, this.chainSelections[pid]);
            }
        });

        div.querySelector('.discover-structure-btn').addEventListener('click', () => {
            this.showDiscoveryPanel(pid);
        });

        container.appendChild(div);

        if (meta?.source === 'pdb') {
            void this._loadValidation(pid);
            void this._loadCath(pid);
            void this._loadAssembly(pid);
        }
    }

    _validationBadgeContent(pid) {
        const cached = this.validationCache[pid];
        if (cached === undefined) return 'Checking wwPDB validation…';
        if (!cached) return 'No wwPDB validation report available';

        const parts = [];
        if (cached.clashscore?.value != null) {
            parts.push(`Clashscore ${cached.clashscore.value.toFixed(1)} (archive percentile ${Math.round(cached.clashscore.percentile_archive ?? 0)})`);
        }
        if (cached.percent_rama_outliers?.value != null) {
            parts.push(`Rama outliers ${cached.percent_rama_outliers.value.toFixed(1)}% (archive percentile ${Math.round(cached.percent_rama_outliers.percentile_archive ?? 0)})`);
        }
        return parts.length > 0 ? parts.join(' · ') : 'No wwPDB validation report available';
    }

    // Fetched lazily per structure card (not part of the chain-metadata
    // round trip) and only for real PDB entries - re-rendering just this
    // one badge span in place once the fetch settles, not the whole list,
    // so an in-flight fetch for one card doesn't disturb the others.
    async _loadValidation(pid) {
        if (this.validationCache[pid] !== undefined || this._validationLoading.has(pid)) return;
        this._validationLoading.add(pid);
        try {
            const data = await fetchValidation(pid);
            this.validationCache[pid] = data.validation;
        } catch (err) {
            console.error('Failed to load wwPDB validation for', pid, err);
            this.validationCache[pid] = null;
        } finally {
            this._validationLoading.delete(pid);
        }
        const badge = this.element?.querySelector(`#validation-badge-${pid}`);
        if (badge) badge.textContent = this._validationBadgeContent(pid);
    }

    _cathBadgeContent(pid) {
        const cached = this.cathCache[pid];
        if (cached === undefined) return 'Checking CATH classification…';
        if (!cached || cached.length === 0) return 'No CATH classification available';

        const codes = [...new Set(cached.map(d => d.classification))];
        return codes.length > 1
            ? `CATH ${codes[0]} (+${codes.length - 1} more)`
            : `CATH ${codes[0]}`;
    }

    // Same lazy-per-card fetch/cache shape as _loadValidation - real CATH
    // fold classification only exists for real PDB entries.
    async _loadCath(pid) {
        if (this.cathCache[pid] !== undefined || this._cathLoading.has(pid)) return;
        this._cathLoading.add(pid);
        try {
            const data = await fetchCathClassification(pid);
            this.cathCache[pid] = data.domains;
        } catch (err) {
            console.error('Failed to load CATH classification for', pid, err);
            this.cathCache[pid] = null;
        } finally {
            this._cathLoading.delete(pid);
        }
        const badge = this.element?.querySelector(`#cath-badge-${pid}`);
        if (badge) badge.textContent = this._cathBadgeContent(pid);
    }

    _assemblyBadgeContent(pid) {
        const cached = this.assemblyCache[pid];
        if (cached === undefined) return 'Checking assembly state…';
        if (!cached?.oligomeric_details) return 'No assembly state available';
        return cached.oligomeric_details.charAt(0).toUpperCase() + cached.oligomeric_details.slice(1);
    }

    // Same lazy-per-card fetch/cache shape as _loadValidation/_loadCath -
    // real oligomeric-state metadata only exists for real PDB entries.
    async _loadAssembly(pid) {
        if (this.assemblyCache[pid] !== undefined || this._assemblyLoading.has(pid)) return;
        this._assemblyLoading.add(pid);
        try {
            const data = await fetchAssemblyInfo(pid);
            this.assemblyCache[pid] = data.assembly;
        } catch (err) {
            console.error('Failed to load assembly info for', pid, err);
            this.assemblyCache[pid] = null;
        } finally {
            this._assemblyLoading.delete(pid);
        }
        const badge = this.element?.querySelector(`#assembly-badge-${pid}`);
        if (badge) badge.textContent = this._assemblyBadgeContent(pid);
    }

    // Generalizes the per-card wwPDB validation badge above (and the
    // Ramachandran/secondary-structure QC that's otherwise only ever
    // computed inside a completed alignment run) into a one-shot sweep
    // across every structure currently in the workspace, no alignment
    // required - see GET /api/qc.
    async runQcOnAll() {
        if (!this.element || this.selectedPDBs.length === 0) return;
        const btn = this.element.querySelector('#workspace-run-qc-btn');
        const summary = this.element.querySelector('#workspace-qc-summary');

        btn.disabled = true;
        summary.classList.remove('hidden');
        summary.classList.add('flex');
        summary.innerHTML = `<div class="font-body-sm text-[11px] text-secondary"><span class="animate-spin material-symbols-outlined text-[14px]">sync</span> Running QC on ${this.selectedPDBs.length} structure(s)…</div>`;

        const results = await Promise.all(
            this.selectedPDBs.map(async pid => {
                try {
                    const qc = await fetchQc(pid);
                    // Self-computed, works for every structure source
                    // (AlphaFold/ESM Atlas/uploaded), unlike qc's own
                    // clashscore which only ever exists for a real PDB
                    // entry - a rough sanity check against that number
                    // when both exist, not a reproduction of it (this
                    // excludes hydrogens, so it reads lower for a
                    // structure whose real clashes are dominated by
                    // hydrogen packing). Failing to compute it shouldn't
                    // sink the rest of this row's real Ramachandran/SS/
                    // wwPDB data.
                    const selfClash = await fetchClashScore(pid).catch(() => null);
                    return { ...qc, self_clash: selfClash?.clashes ?? null };
                } catch (err) {
                    console.error('QC failed for', pid, err);
                    return { pdb_id: pid, error: true };
                }
            })
        );

        btn.disabled = false;
        this.renderQcSummary(results);
    }

    renderQcSummary(results) {
        const summary = this.element.querySelector('#workspace-qc-summary');
        summary.innerHTML = "";

        const table = document.createElement('table');
        table.className = "w-full text-left border-collapse";
        table.innerHTML = `
            <thead class="font-label-sm text-label-sm text-secondary">
                <tr>
                    <th class="px-0 py-1.5 border-b border-border font-medium">Structure</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Favored %</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right" title="Raw count of Ramachandran-outlier residues from this sweep's own computation - a different, independent signal from the wwPDB validation badge's percentage above.">Outlier Count</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Helix %</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Clashscore</th>
                    <th class="px-3 py-1.5 border-b border-border font-medium text-right">Self Clash</th>
                </tr>
            </thead>
        `;
        const tbody = document.createElement('tbody');
        tbody.className = "font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle";

        results.forEach(r => {
            const tr = document.createElement('tr');
            if (r.error) {
                tr.innerHTML = `<td class="py-1.5">${escapeHtml(r.pdb_id)}</td><td class="px-3 py-1.5 text-secondary" colspan="5">QC failed for this structure.</td>`;
                tbody.appendChild(tr);
                return;
            }

            const rama = r.ramachandran_stats;
            const ss = r.secondary_structure_stats;
            const clash = r.validation?.clashscore?.value;
            const selfClash = r.self_clash?.clashscore;
            // wwPDB validation only ever exists for a real, experimentally-
            // solved PDB entry (see /api/qc) - "N/A" for every other source
            // distinguishes "this genuinely doesn't apply" from the plain
            // "--" used elsewhere for "not yet loaded/failed."
            const isRealPdbEntry = this.pdbMetadata[r.pdb_id]?.source === 'pdb';

            const idCell = document.createElement('td');
            idCell.className = "py-1.5";
            idCell.textContent = r.pdb_id;
            tr.appendChild(idCell);

            [
                { value: rama?.favored_percent != null ? rama.favored_percent.toFixed(1) : '--' },
                { value: rama?.outlier_count ?? '--' },
                { value: ss?.helix_percent != null ? ss.helix_percent.toFixed(1) : '--' },
                clash != null
                    ? { value: clash.toFixed(1) }
                    : {
                        value: isRealPdbEntry ? '--' : 'N/A',
                        title: isRealPdbEntry ? undefined : 'wwPDB validation only exists for real, experimentally-solved PDB entries.',
                    },
                { value: selfClash != null ? selfClash.toFixed(1) : '--' },
            ].forEach(({ value, title }) => {
                const td = document.createElement('td');
                td.className = "px-3 py-1.5 text-right";
                td.textContent = value;
                if (title) td.title = title;
                tr.appendChild(td);
            });

            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        const tableWrapper = document.createElement('div');
        tableWrapper.className = "overflow-x-auto";
        tableWrapper.appendChild(table);
        summary.appendChild(tableWrapper);
    }

    getParameters() {
        return {
            removeWater: this.element.querySelector('#param-remove-water').checked,
            removeHeteroatoms: this.element.querySelector('#param-remove-heteroatoms').checked
        };
    }

    setAligning(isAligning) {
        this.isAligning = Boolean(isAligning);
        const runBtn = this.element?.querySelector('#workspace-run-btn');
        if (!runBtn) return;
        if (isAligning) {
            runBtn.disabled = true;
            runBtn.innerHTML = `
                <span class="animate-spin material-symbols-outlined text-[16px]">sync</span>
                Aligning Pipeline...
            `;
        } else {
            runBtn.disabled = false;
            runBtn.innerHTML = `
                <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: 'FILL' 1;">play_arrow</span>
                Run Structural Alignment
            `;
        }
    }
}
