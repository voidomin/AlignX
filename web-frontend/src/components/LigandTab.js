import { fetchInteractions, fetchLigands, fetchChains, fetchInterface, fetchLigandInfo, fetchLigandPharmacology, fetchVariantLandscape, fetchPockets, submitPrankwebJob, pollJobUntilDone } from '../api';
import { buildContactRow, render2DInteractionMap, isHydrophobicResidue } from '../utils/interactionRenderers';
import { renderLigandPharmacologyInto } from '../utils/pharmacologyRenderers';
import { renderRosettaTooltip } from '../utils/rosettaStone';
import { getExperienceMode, onExperienceModeChange } from '../utils/experienceMode';

export class LigandTab {
    _switchToken = 0;
    _interactionToken = 0;
    _chemToken = 0;
    _prankwebToken = 0;
    lastPharmacology = null;

    constructor(props) {
        this.selectedPDBs = props.selectedPDBs || [];
        this.currentRunId = props.currentRunId;
        this.onResidueSelected = props.onResidueSelected;
        this.onLigandSelected = props.onLigandSelected;
        this.onSpotlightInterface = props.onSpotlightInterface || null;
        this.onSwitchStructure = props.onSwitchStructure || null;
        this.onGoToWorkspace = props.onGoToWorkspace || (() => {});
        this.ligandsList = [];
        this.element = null;
        this.selectedLigandId = "";
        this.currentStructureIndex = 0;
        this.pocketSimilarity = null;
        this.availableChains = [];
        this.pocketColorMode = 'default';
        this.lastContacts = [];
        this._unsubscribeMode = onExperienceModeChange(() => {
            this._syncPharmacologyVisibility();
        });
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-ligands-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Binding Pocket</span>
                    <h2 class="section-title">Ligand inspector</h2>
                </div>
                <div class="flex gap-2">
                    <select id="ligand-structure-select" aria-label="Structure to inspect ligands for" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[140px]">
                    </select>
                    <select id="ligand-select" aria-label="Ligand to inspect" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[220px]">
                        <option value="">No Ligands Loaded</option>
                    </select>
                </div>
            </header>

            <div class="section-body flex flex-col gap-6">
                <div id="ligand-verdict-banner" class="hidden flex-col gap-1.5 p-3.5 rounded-lg bg-surface-raised border border-border-subtle"></div>

                <div id="ligand-pocket-desc" class="font-body-sm text-body-sm text-secondary leading-relaxed">
                    Superimpose 2 or more protein structures in the <button type="button" id="ligand-goto-workspace-btn" class="text-accent underline font-medium hover:opacity-80">Workspace</button> to analyze ligand binding pockets, contacts, and drug potency.
                </div>

                <div id="pocket-metrics-row" class="hidden flex-wrap items-center gap-3 p-3 rounded-lg bg-surface-raised border border-border">
                    <div class="flex flex-col">
                        <span class="font-label-sm text-[10px] text-muted uppercase font-mono">SASA Surface Area</span>
                        <span id="ligand-sasa-badge" class="font-headline-md text-headline-md text-primary font-bold font-mono">-- Å²</span>
                    </div>
                    <div class="h-8 w-px bg-border"></div>
                    <div class="flex flex-col">
                        <span class="font-label-sm text-[10px] text-muted uppercase font-mono">Est. Pocket Cavity</span>
                        <span id="ligand-volume-badge" class="font-headline-md text-headline-md text-accent font-bold font-mono" title="Estimated binding pocket volume calculated from pocket lining residue contacts">-- Å³</span>
                    </div>
                    <div class="h-8 w-px bg-border"></div>
                    <div class="flex flex-col">
                        <span class="font-label-sm text-[10px] text-muted uppercase font-mono">Hydrophobic Ratio</span>
                        <span id="ligand-hydrophobic-badge" class="font-headline-md text-headline-md text-success font-bold font-mono">-- %</span>
                    </div>
                    <div class="ml-auto flex items-center gap-2">
                        <span class="font-label-sm text-[11px] text-secondary">3D Pocket Color:</span>
                        <select id="pocket-color-mode-select" aria-label="3D pocket residue color scheme" class="bg-surface border border-border rounded-md text-body-sm text-primary py-1 px-2 focus:outline-none focus:border-accent font-mono text-[12px]">
                            <option value="default">Default Accent</option>
                            <option value="hydrophobicity">Hydrophobicity (Kyte-Doolittle)</option>
                            <option value="charge">Electrostatics / Charge</option>
                        </select>
                    </div>
                </div>

                <div id="ligand-chemistry-info" class="font-body-sm text-[11px] text-secondary hidden"></div>
                <div id="ligand-analogs-info" class="font-body-sm text-[11px] text-secondary hidden flex-wrap items-baseline gap-1.5"></div>
                <div id="ligand-bioactivity-info" class="font-body-sm text-[11px] text-secondary hidden flex-col gap-1"></div>
                <div id="ligand-pharmacology-info" class="hidden flex-col gap-2"></div>

                <div id="ligand-2d-section" class="hidden flex-col gap-2 pt-2 border-t border-border">
                    <div class="flex items-baseline justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">2D Interaction Schematic Map</span>
                        <span class="font-body-sm text-[11px] text-muted">Click any residue node to inspect in 3D</span>
                    </div>
                    <div id="ligand-2d-contact-map-container" class="w-full"></div>
                </div>

                <div id="ligand-interactions-section" class="flex flex-col gap-2">
                    <div class="flex items-baseline justify-between mt-2 pt-4 border-t border-border">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Molecular interactions</span>
                        <span id="interaction-count" class="font-label-sm text-label-sm text-secondary">0 Found</span>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse">
                            <thead class="font-label-sm text-label-sm text-secondary">
                            <tr>
                                <th class="px-0 py-2 border-b border-border font-medium">Residue</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Chain</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Resi</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Dist (Å)</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Type</th>
                            </tr>
                            </thead>
                            <tbody id="interactions-table-body" class="font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle">
                                <tr>
                                    <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                                        Select a ligand to populate interactions.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div id="pocket-similarity-section" class="hidden flex-col gap-2 mt-6 pt-4 border-t border-border">
                    <div class="flex items-baseline justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">${renderRosettaTooltip('ligandPocket', 'Binding pocket similarity')}</span>
                        <span class="font-body-sm text-body-sm text-secondary">Jaccard index of pocket residue composition</span>
                    </div>
                    <div id="pocket-similarity-heatmap" class="w-full h-[320px]"></div>
                </div>

                <div id="candidate-pockets-section" class="hidden flex-col gap-2 mt-6 pt-4 border-t border-border">
                    <div class="flex items-baseline justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">${renderRosettaTooltip('ligandPocket', 'Candidate binding pockets')}</span>
                        <span class="font-body-sm text-body-sm text-secondary">Heuristic - no bound ligand to analyze directly</span>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse">
                            <thead class="font-label-sm text-label-sm text-secondary">
                            <tr>
                                <th class="px-0 py-2 border-b border-border font-medium">Rank</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Lining residues</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Score</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Est. volume (&Aring;&sup3;)</th>
                            </tr>
                            </thead>
                            <tbody id="candidate-pockets-table-body" class="font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle"></tbody>
                        </table>
                    </div>
                </div>

                <div id="prankweb-container" class="hidden flex-col gap-2 pt-4 border-t border-border">
                    <div class="flex flex-wrap items-center gap-3">
                        <button id="prankweb-detect-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Detect real pockets (PrankWeb)</button>
                        <span id="prankweb-feedback" role="status" aria-live="polite" class="font-body-sm text-[11px] text-secondary"></span>
                    </div>
                    <div id="prankweb-pockets-section" class="hidden flex-col gap-2 overflow-x-auto">
                        <span class="font-body-sm text-body-sm text-secondary">Real geometric cavity detection (P2Rank) - not a heuristic, an independent computational prediction</span>
                        <table class="w-full text-left border-collapse">
                            <thead class="font-label-sm text-label-sm text-secondary">
                            <tr>
                                <th class="px-0 py-2 border-b border-border font-medium">Rank</th>
                                <th class="px-3 py-2 border-b border-border font-medium">Lining residues</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Score</th>
                                <th class="px-3 py-2 border-b border-border font-medium text-right">Probability</th>
                            </tr>
                            </thead>
                            <tbody id="prankweb-pockets-table-body" class="font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle"></tbody>
                        </table>
                    </div>
                </div>

                <div id="interface-section" class="hidden flex-col gap-3 mt-4 pt-4 border-t border-border">
                    <details id="ligand-interface-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Protein-protein interfaces
                            </span>
                            <span class="font-mono text-[10px] text-muted">Chain-to-chain contact residues</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <span class="font-body-sm text-body-sm text-secondary">Residues from two chains close enough to touch where the proteins bind each other.</span>
                            <div class="flex flex-wrap items-end gap-3">
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Chain A</span>
                                    <select id="interface-chain-a" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono"></select>
                                </label>
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Chain B</span>
                                    <select id="interface-chain-b" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono"></select>
                                </label>
                                <button id="interface-analyze-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Analyze Interface</button>
                            </div>
                            <div id="interface-results" class="flex flex-col gap-3"></div>
                        </div>
                    </details>
                </div>
            </div>
        `;
        this.element = div;
        this.setupEventListeners();
        this.populateStructurePicker();
        this.populateDropdown();
        return div;
    }

    setupEventListeners() {
        this.element.addEventListener('click', (e) => {
            if (e.target && e.target.closest('#ligand-goto-workspace-btn')) {
                this.onGoToWorkspace();
            }
        });

        const select = this.element.querySelector('#ligand-select');
        select.addEventListener('change', async (e) => {
            const ligandId = e.target.value;
            this.selectedLigandId = ligandId;
            await this.loadInteractions(ligandId);
        });

        const structureSelect = this.element.querySelector('#ligand-structure-select');
        structureSelect.addEventListener('change', async (e) => {
            await this.switchStructure(Number.parseInt(e.target.value, 10));
        });

        const colorSelect = this.element.querySelector('#pocket-color-mode-select');
        if (colorSelect) {
            colorSelect.addEventListener('change', (e) => {
                this.pocketColorMode = e.target.value;
                if (this.selectedLigandId && typeof this.onLigandSelected === 'function') {
                    this.onLigandSelected(this.currentStructureIndex, this.selectedLigandId, this.lastContacts, this.pocketColorMode);
                }
            });
        }

        const analyzeBtn = this.element.querySelector('#interface-analyze-btn');
        analyzeBtn.addEventListener('click', () => this.analyzeInterface());

        this.element.querySelector('#prankweb-detect-btn').addEventListener('click', () => this.runPrankwebDetection());
    }

    populateStructurePicker() {
        if (!this.element) return;
        const select = this.element.querySelector('#ligand-structure-select');
        select.innerHTML = "";
        this.selectedPDBs.forEach((pdbId, index) => {
            const opt = document.createElement('option');
            opt.value = String(index);
            opt.textContent = pdbId;
            if (index === this.currentStructureIndex) opt.selected = true;
            select.appendChild(opt);
        });
        select.classList.toggle('hidden', this.selectedPDBs.length <= 1);
    }

    _clearPrankwebUI() {
        if (!this.element) return;
        const sec = this.element.querySelector('#prankweb-pockets-section');
        const body = this.element.querySelector('#prankweb-pockets-table-body');
        const fb = this.element.querySelector('#prankweb-feedback');
        if (sec) {
            sec.classList.add('hidden');
            sec.classList.remove('flex');
        }
        if (body) body.innerHTML = '';
        if (fb) fb.textContent = '';
    }

    async switchStructure(index) {
        if (index === this.currentStructureIndex) return;
        const switchToken = ++this._switchToken;
        this._prankwebToken++;
        this.currentStructureIndex = index;
        this.selectedLigandId = "";
        this._clearPrankwebUI();
        this.clearTable();
        this.onLigandSelected(this.currentStructureIndex, "");

        const pdbId = this.selectedPDBs[index];
        if (!this.currentRunId && pdbId && this.onSwitchStructure) {
            this.onSwitchStructure(pdbId);
        }
        try {
            const ligData = await fetchLigands(pdbId, this.currentRunId);
            if (switchToken !== this._switchToken) return;
            this.ligandsList = ligData.ligands || [];
        } catch (err) {
            if (switchToken !== this._switchToken) return;
            console.error("Failed to load ligands for structure:", err);
            this.ligandsList = [];
        }
        this.populateDropdown();
        this.clearTable();
        await this.loadAvailableChains();
        if (switchToken !== this._switchToken) return;
        await this.loadCandidatePockets();
    }

    updateLigands(ligands, runId, selectedPDBs, pocketSimilarity = null, initialIndex = 0) {
        this._switchToken++;
        this._prankwebToken++;
        this.ligandsList = ligands || [];
        this.currentRunId = runId;
        if (selectedPDBs) this.selectedPDBs = selectedPDBs;
        this.currentStructureIndex = initialIndex >= 0 && initialIndex < this.selectedPDBs.length ? initialIndex : 0;
        this.selectedLigandId = "";
        this.pocketSimilarity = pocketSimilarity;
        this._clearPrankwebUI();
        this.populateStructurePicker();
        this.populateDropdown();
        this.clearTable();
        this.renderPocketSimilarity();
        void this.loadAvailableChains();
        void this.loadCandidatePockets();
    }

    async loadAvailableChains() {
        if (!this.element) return;
        const pdbId = this.selectedPDBs[this.currentStructureIndex];
        if (!pdbId) {
            this.availableChains = [];
            this.renderInterfaceSection();
            return;
        }
        try {
            const data = await fetchChains([pdbId]);
            const info = data.chains?.[pdbId];
            this.availableChains = (info?.chains || []).map(c => c.id);
        } catch (err) {
            console.error("Failed to load chain list for interface analysis:", err);
            this.availableChains = [];
        }
        this.renderInterfaceSection();
    }

    async loadCandidatePockets() {
        if (!this.element) return;
        const section = this.element.querySelector('#candidate-pockets-section');
        const prankContainer = this.element.querySelector('#prankweb-container');
        const pdbId = this.selectedPDBs[this.currentStructureIndex];
        const switchToken = this._switchToken;

        const showPrank = Boolean(pdbId && this.ligandsList.length === 0);
        if (prankContainer) {
            prankContainer.classList.toggle('hidden', !showPrank);
            prankContainer.classList.toggle('flex', showPrank);
        }

        if (!showPrank) {
            section.classList.add('hidden');
            section.classList.remove('flex');
            return;
        }

        try {
            const data = await fetchPockets(pdbId, this.currentRunId);
            if (switchToken !== this._switchToken) return;
            this.renderCandidatePockets(data.pockets || []);
        } catch (err) {
            if (switchToken !== this._switchToken) return;
            console.error("Failed to load candidate pockets:", err);
            this.renderCandidatePockets([]);
        }
    }

    renderCandidatePockets(pockets) {
        if (!this.element) return;
        const section = this.element.querySelector('#candidate-pockets-section');
        const body = this.element.querySelector('#candidate-pockets-table-body');

        if (!pockets || pockets.length === 0) {
            section.classList.add('hidden');
            section.classList.remove('flex');
            return;
        }
        section.classList.remove('hidden');
        section.classList.add('flex');

        body.innerHTML = "";
        pockets.forEach(pocket => {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-surface-raised transition-colors cursor-pointer group focus:outline-none";
            tr.setAttribute('role', 'button');
            tr.setAttribute('tabindex', '0');
            tr.title = "Click to inspect pocket-lining residues in 3D";
            const triggerFocus = () => {
                if (typeof this.onResidueSelected === 'function' && pocket.residues?.length > 0) {
                    const first = pocket.residues[0];
                    this.onResidueSelected(this.currentStructureIndex, first.chain, first.resi, this.currentRunId ? null : first.resi);
                }
            };
            tr.addEventListener('click', triggerFocus);
            tr.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerFocus();
                }
            });

            const rankCell = document.createElement('td');
            rankCell.className = "py-1.5 font-bold";
            rankCell.textContent = pocket.rank;
            tr.appendChild(rankCell);

            const residuesText = (pocket.residues || [])
                .map(r => `${r.resn} ${r.chain}${r.resi}`)
                .join(', ');
            const residuesCell = document.createElement('td');
            residuesCell.className = "px-3 py-1.5";
            const residuesSpan = document.createElement('span');
            residuesSpan.className = "block max-w-[280px] truncate";
            residuesSpan.title = residuesText;
            residuesSpan.textContent = residuesText;
            residuesCell.appendChild(residuesSpan);
            tr.appendChild(residuesCell);

            const scoreCell = document.createElement('td');
            scoreCell.className = "px-3 py-1.5 text-right font-semibold";
            scoreCell.textContent = pocket.score;
            tr.appendChild(scoreCell);

            const volumeCell = document.createElement('td');
            volumeCell.className = "px-3 py-1.5 text-right font-mono text-accent";
            volumeCell.textContent = pocket.volume_estimate_a3 != null ? `${pocket.volume_estimate_a3} Å³` : '--';
            tr.appendChild(volumeCell);

            body.appendChild(tr);
        });
    }

    async runPrankwebDetection() {
        const btn = this.element.querySelector('#prankweb-detect-btn');
        const feedback = this.element.querySelector('#prankweb-feedback');
        const pdbId = this.selectedPDBs[this.currentStructureIndex];
        if (!pdbId) return;

        const prankToken = ++this._prankwebToken;
        btn.disabled = true;
        feedback.textContent = 'Submitting to PrankWeb…';
        try {
            const submitted = await submitPrankwebJob(pdbId, this.currentRunId);
            if (prankToken !== this._prankwebToken) return;
            feedback.textContent = 'Running P2Rank (this can take a minute)…';
            const job = await pollJobUntilDone(submitted.job_id, { intervalMs: 8000 });
            if (prankToken !== this._prankwebToken) return;
            if (job.status === 'failed') {
                feedback.textContent = job.error || 'PrankWeb pocket detection failed.';
                return;
            }
            const pockets = job.prediction?.pockets || [];
            feedback.textContent = pockets.length > 0
                ? `Found ${pockets.length} real pocket(s).`
                : 'No real pockets detected for this structure.';
            this.renderPrankwebPockets(pockets);
        } catch (err) {
            if (prankToken !== this._prankwebToken) return;
            console.error("PrankWeb pocket detection failed:", err);
            feedback.textContent = err.message || 'PrankWeb pocket detection failed.';
        } finally {
            if (prankToken === this._prankwebToken) {
                btn.disabled = false;
            }
        }
    }

    renderPrankwebPockets(pockets) {
        const section = this.element.querySelector('#prankweb-pockets-section');
        const body = this.element.querySelector('#prankweb-pockets-table-body');

        if (!pockets || pockets.length === 0) {
            section.classList.add('hidden');
            section.classList.remove('flex');
            return;
        }
        section.classList.remove('hidden');
        section.classList.add('flex');

        body.innerHTML = "";
        pockets.forEach(pocket => {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-surface-raised transition-colors cursor-pointer group focus:outline-none";
            tr.setAttribute('role', 'button');
            tr.setAttribute('tabindex', '0');
            tr.title = "Click to inspect pocket-lining residues in 3D";
            const triggerFocus = () => {
                if (typeof this.onResidueSelected === 'function' && pocket.residues?.length > 0) {
                    const parts = pocket.residues[0].split('_');
                    const chain = parts[0] || 'A';
                    const parsed = Number.parseInt(parts[1], 10);
                    const resi = Number.isNaN(parsed) ? null : parsed;
                    this.onResidueSelected(this.currentStructureIndex, chain, resi, this.currentRunId ? null : resi);
                }
            };
            tr.addEventListener('click', triggerFocus);
            tr.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerFocus();
                }
            });

            const rankCell = document.createElement('td');
            rankCell.className = "py-1.5 font-bold";
            rankCell.textContent = pocket.rank;
            tr.appendChild(rankCell);

            const residuesText = (pocket.residues || [])
                .map(r => r.replace('_', ''))
                .join(', ');
            const residuesCell = document.createElement('td');
            residuesCell.className = "px-3 py-1.5";
            const residuesSpan = document.createElement('span');
            residuesSpan.className = "block max-w-[280px] truncate";
            residuesSpan.title = residuesText;
            residuesSpan.textContent = residuesText;
            residuesCell.appendChild(residuesSpan);
            tr.appendChild(residuesCell);

            const scoreCell = document.createElement('td');
            scoreCell.className = "px-3 py-1.5 text-right font-semibold";
            scoreCell.textContent = pocket.score;
            tr.appendChild(scoreCell);

            const probabilityCell = document.createElement('td');
            probabilityCell.className = "px-3 py-1.5 text-right font-mono text-success";
            probabilityCell.textContent = pocket.probability;
            tr.appendChild(probabilityCell);

            body.appendChild(tr);
        });
    }

    renderInterfaceSection() {
        if (!this.element) return;
        const section = this.element.querySelector('#interface-section');
        const chainASelect = this.element.querySelector('#interface-chain-a');
        const chainBSelect = this.element.querySelector('#interface-chain-b');
        const results = this.element.querySelector('#interface-results');
        results.innerHTML = "";

        if (this.availableChains.length < 2) {
            section.classList.add('hidden');
            section.classList.remove('flex');
            return;
        }
        section.classList.remove('hidden');
        section.classList.add('flex');

        const buildOptions = (select, defaultIndex) => {
            select.innerHTML = "";
            this.availableChains.forEach((chainId, i) => {
                const opt = document.createElement('option');
                opt.value = chainId;
                opt.textContent = chainId;
                if (i === defaultIndex) opt.selected = true;
                select.appendChild(opt);
            });
        };
        buildOptions(chainASelect, 0);
        buildOptions(chainBSelect, 1);
    }

    async analyzeInterface() {
        if (!this.element) return;
        const chainA = this.element.querySelector('#interface-chain-a').value;
        const chainB = this.element.querySelector('#interface-chain-b').value;
        const results = this.element.querySelector('#interface-results');

        if (!chainA || !chainB || chainA === chainB) {
            results.innerHTML = `<div class="font-body-sm text-body-sm text-secondary py-2">Select two different chains.</div>`;
            return;
        }

        results.innerHTML = `
            <div class="font-body-sm text-body-sm text-secondary py-2">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span> Analyzing interface...
            </div>
        `;

        try {
            const pdbId = this.selectedPDBs[this.currentStructureIndex];
            const [data, varA, varB] = await Promise.all([
                fetchInterface(pdbId, chainA, chainB, this.currentRunId),
                fetchVariantLandscape(pdbId, chainA).catch(() => null),
                fetchVariantLandscape(pdbId, chainB).catch(() => null),
            ]);
            const pathogenicHotspots = this._collectInterfacePathogenicHotspots(
                data.interface,
                varA?.variants,
                varB?.variants
            );
            this.renderInterfaceResults(data.interface, pathogenicHotspots);
        } catch (err) {
            console.error("Failed to analyze interface:", err);
            results.innerHTML = `<div class="font-body-sm text-body-sm text-secondary py-2">Failed to analyze interface.</div>`;
        }
    }

    _collectInterfacePathogenicHotspots(interfaceData, variantsA, variantsB) {
        if (!interfaceData || interfaceData.error) return { keySet: new Set(), labels: [] };
        const keySet = new Set();
        const labels = [];
        const scan = (chain, contacts, variants) => {
            const perRes = variants?.per_residue || {};
            (contacts || []).forEach(c => {
                const bucket = perRes[String(c.resi)];
                if (bucket?.tier !== 'pathogenic') return;
                const key = `${chain}:${c.resi}`;
                if (keySet.has(key)) return;
                keySet.add(key);
                const topLabel = bucket.top_variants?.[0]?.label;
                labels.push(topLabel ? `${chain}:${c.resn || ''}${c.resi} (${topLabel})` : `${chain}:${c.resn || ''}${c.resi}`);
            });
        };
        scan(interfaceData.chain_a, interfaceData.chain_a_contacts, variantsA);
        scan(interfaceData.chain_b, interfaceData.chain_b_contacts, variantsB);
        return { keySet, labels };
    }

    renderInterfaceResults(interfaceData, pathogenicHotspots = null) {
        const hotspots = pathogenicHotspots || { keySet: new Set(), labels: [] };
        const results = this.element.querySelector('#interface-results');
        results.innerHTML = "";

        if (!interfaceData || interfaceData.error) {
            const msg = document.createElement('div');
            msg.className = "font-body-sm text-body-sm text-secondary py-2";
            msg.textContent = interfaceData?.error || "No interface data returned.";
            results.appendChild(msg);
            return;
        }

        const headerBar = document.createElement('div');
        headerBar.className = 'flex flex-wrap items-center justify-between gap-2';

        const buriedBadge = document.createElement('span');
        buriedBadge.className = "font-label-sm text-label-sm text-secondary";
        buriedBadge.title = "Surface area that becomes solvent-inaccessible once these two chains bind - a larger value means a bigger, typically tighter-binding interface";
        buriedBadge.textContent = `Buried interface area: ${interfaceData.buried_area?.toFixed(1) ?? '--'} Å²`;
        headerBar.appendChild(buriedBadge);

        if (this.onSpotlightInterface) {
            const spotBtn = document.createElement('button');
            spotBtn.type = 'button';
            spotBtn.id = 'interface-spotlight-3d-btn';
            spotBtn.className = 'btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm';
            spotBtn.textContent = 'Spotlight Interface in 3D';
            spotBtn.addEventListener('click', () => {
                this.onSpotlightInterface(
                    interfaceData.chain_a,
                    interfaceData.chain_b,
                    interfaceData.chain_a_contacts || [],
                    interfaceData.chain_b_contacts || [],
                    hotspots.keySet
                );
            });
            headerBar.appendChild(spotBtn);
        }
        results.appendChild(headerBar);

        if (hotspots.labels.length > 0) {
            const alertBox = document.createElement('div');
            alertBox.id = 'interface-pathogenic-alert';
            alertBox.className = 'p-2.5 rounded-md bg-error/10 border border-error/35 font-body-sm text-[11px] text-error';
            alertBox.textContent = `Pathogenic Interface Hotspot Alert: ${hotspots.labels.length} contact residue(s) carry documented ClinVar disease variants (${hotspots.labels.slice(0, 6).join(', ')}).`;
            results.appendChild(alertBox);
        }

        const buildContactTable = (title, contacts) => {
            const wrapper = document.createElement('div');
            wrapper.className = "flex flex-col gap-1.5";

            const heading = document.createElement('span');
            heading.className = "font-label-sm text-label-sm text-secondary uppercase";
            heading.textContent = title;
            wrapper.appendChild(heading);

            if (!contacts || contacts.length === 0) {
                const empty = document.createElement('div');
                empty.className = "font-body-sm text-body-sm text-secondary py-1";
                empty.textContent = "No contact residues found.";
                wrapper.appendChild(empty);
                return wrapper;
            }

            const table = document.createElement('table');
            table.className = "w-full text-left border-collapse";
            table.innerHTML = `
                <thead class="font-label-sm text-label-sm text-secondary">
                    <tr>
                        <th class="px-0 py-1.5 border-b border-border font-medium">Residue</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium">Chain</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium text-right">Resi</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium text-right">Dist (Å)</th>
                        <th class="px-3 py-1.5 border-b border-border font-medium">Type</th>
                    </tr>
                </thead>
            `;
            const tbody = document.createElement('tbody');
            tbody.className = "font-body-sm text-body-sm text-primary font-mono divide-y divide-border-subtle";
            contacts.forEach(item => tbody.appendChild(buildContactRow(item)));
            table.appendChild(tbody);
            wrapper.appendChild(table);
            return wrapper;
        };

        results.appendChild(buildContactTable(`Chain ${interfaceData.chain_a} contacts`, interfaceData.chain_a_contacts));
        results.appendChild(buildContactTable(`Chain ${interfaceData.chain_b} contacts`, interfaceData.chain_b_contacts));
    }

    renderPocketSimilarity() {
        if (!this.element) return;
        const section = this.element.querySelector('#pocket-similarity-section');
        const heatmapDiv = this.element.querySelector('#pocket-similarity-heatmap');

        const sim = this.pocketSimilarity;
        if (!sim?.data?.length || sim.data.length < 2) {
            section.classList.add('hidden');
            section.classList.remove('flex');
            return;
        }
        section.classList.remove('hidden');
        section.classList.add('flex');
        if (typeof Plotly === 'undefined') {
            heatmapDiv.innerHTML = '<div class="text-secondary font-body-sm py-4">Plotly charting library unavailable offline.</div>';
            return;
        }

        // Namespaced as "{pdb_id}:{ligand_id}" (coordinator.py's _analyze_ligands) -
        // split into a two-line label so the axis reads as structure + ligand
        // rather than one long opaque string.
        const splitLabel = (label) => {
            const idx = label.indexOf(':');
            return idx === -1 ? label : `${label.slice(0, idx)}<br>${label.slice(idx + 1)}`;
        };
        const labels = sim.columns.map(splitLabel);

        const trace = {
            z: sim.data,
            x: labels,
            y: labels,
            type: 'heatmap',
            colorscale: 'RdBu',
            reversescale: true,
            zmin: 0,
            zmax: 1,
        };
        const layout = {
            height: 320,
            margin: { l: 90, r: 20, t: 10, b: 90 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" }
        };
        Plotly.newPlot(heatmapDiv, [trace], layout, { responsive: true, displayModeBar: false });
    }

    populateDropdown() {
        if (!this.element) return;
        const select = this.element.querySelector('#ligand-select');
        select.innerHTML = "";
        this.renderVerdictBanner();
        
        if (this.ligandsList.length === 0) {
            select.innerHTML = `<option value="">No Ligands Loaded</option>`;
            select.disabled = this.selectedPDBs.length === 0;
            return;
        }
        select.disabled = false;

        const defaultOption = document.createElement('option');
        defaultOption.value = "";
        defaultOption.innerText = "Select a Ligand";
        select.appendChild(defaultOption);

        this.ligandsList.forEach(lig => {
            const opt = document.createElement('option');
            opt.value = lig.id;
            opt.innerText = `${lig.name} (Chain ${lig.chain}, Resi ${lig.resi})`;
            if (this.selectedLigandId === lig.id) {
                opt.selected = true;
            }
            select.appendChild(opt);
        });
    }

    renderVerdictBanner() {
        if (!this.element) return;
        const banner = this.element.querySelector('#ligand-verdict-banner');
        if (!banner) return;

        const currentPdb = this.selectedPDBs[this.currentStructureIndex];
        if (!currentPdb) {
            banner.classList.add('hidden');
            banner.classList.remove('flex');
            banner.innerHTML = '';
            return;
        }

        banner.classList.remove('hidden');
        banner.classList.add('flex');

        banner.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-label-sm text-label-sm uppercase tracking-wider text-secondary" data-field="title"></span>
                <span class="px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold" data-field="badge"></span>
            </div>
            <p class="font-body-sm text-body-sm text-primary leading-relaxed" data-field="desc"></p>
        `;

        const titleEl = banner.querySelector('[data-field="title"]');
        const badgeEl = banner.querySelector('[data-field="badge"]');
        const descEl = banner.querySelector('[data-field="desc"]');

        titleEl.textContent = `Binding Pocket Summary (${currentPdb})`;

        if (this.ligandsList.length > 0) {
            const names = [...new Set(this.ligandsList.map(l => l.name))].join(', ');
            badgeEl.className = "px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold bg-success/15 text-success border-success/30";
            badgeEl.textContent = `${this.ligandsList.length} Bound Ligand${this.ligandsList.length === 1 ? '' : 's'}`;

            descEl.innerHTML = '';
            descEl.appendChild(document.createTextNode(`Detected bound molecule${this.ligandsList.length === 1 ? '' : 's'} (`));
            const strongNames = document.createElement('strong');
            strongNames.className = 'font-mono';
            strongNames.textContent = names;
            descEl.appendChild(strongNames);
            descEl.appendChild(document.createTextNode(') in '));
            const strongPdb = document.createElement('strong');
            strongPdb.className = 'font-mono';
            strongPdb.textContent = currentPdb;
            descEl.appendChild(strongPdb);
            descEl.appendChild(document.createTextNode('. Select a ligand from the top-right dropdown to highlight its 3D binding pocket and inspect contacting amino acids.'));
        } else {
            badgeEl.className = "px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold bg-warning/15 text-warning border-warning/30";
            badgeEl.textContent = 'Apo Structure (No Bound Ligands)';

            descEl.innerHTML = '';
            descEl.appendChild(document.createTextNode('No small-molecule ligands are co-crystallized in '));
            const strongPdb = document.createElement('strong');
            strongPdb.className = 'font-mono';
            strongPdb.textContent = currentPdb;
            descEl.appendChild(strongPdb);
            descEl.appendChild(document.createTextNode('. Review the '));
            const strongCandidate = document.createElement('strong');
            strongCandidate.className = 'text-secondary';
            strongCandidate.textContent = 'Candidate binding pockets';
            descEl.appendChild(strongCandidate);
            descEl.appendChild(document.createTextNode(' section below to explore predicted surface cavities.'));
        }
    }

    clearTable() {
        if (!this.element) return;
        const desc = this.element.querySelector('#ligand-pocket-desc');
        if (desc) {
            desc.replaceChildren();
            if (this.selectedPDBs.length === 0) {
                desc.appendChild(document.createTextNode('Add 1 or more protein structures in the '));
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'ligand-goto-workspace-btn';
                btn.className = 'text-accent underline font-medium hover:opacity-80';
                btn.textContent = 'Workspace';
                desc.appendChild(btn);
                desc.appendChild(document.createTextNode(' to analyze bound drugs, pocket geometry, and ChEMBL bioactivity.'));
            } else {
                desc.appendChild(document.createTextNode(
                    this.ligandsList.length > 0
                        ? 'Choose a bound ligand above to inspect its 3D binding pocket, interactions, and ChEMBL potency.'
                        : 'Select candidate cavities or run PrankWeb geometry prediction below.'
                ));
            }
        }

        const interactionsSection = this.element.querySelector('#ligand-interactions-section');
        if (interactionsSection) {
            const hideEmpty = this.selectedPDBs.length === 0 || this.ligandsList.length === 0;
            interactionsSection.classList.toggle('hidden', hideEmpty);
        }

        const metricsRow = this.element.querySelector('#pocket-metrics-row');
        if (metricsRow) {
            metricsRow.classList.add('hidden');
            metricsRow.classList.remove('flex');
        }

        const d2Section = this.element.querySelector('#ligand-2d-section');
        if (d2Section) {
            d2Section.classList.add('hidden');
            d2Section.classList.remove('flex');
        }

        this.element.querySelector('#ligand-chemistry-info')?.classList.add('hidden');
        const analogsInfo = this.element.querySelector('#ligand-analogs-info');
        if (analogsInfo) {
            analogsInfo.classList.add('hidden');
            analogsInfo.classList.remove('flex');
            analogsInfo.innerHTML = '';
        }
        const bioInfo = this.element.querySelector('#ligand-bioactivity-info');
        if (bioInfo) {
            bioInfo.classList.add('hidden');
            bioInfo.classList.remove('flex');
            bioInfo.innerHTML = '';
        }
        const pharmInfo = this.element.querySelector('#ligand-pharmacology-info');
        if (pharmInfo) {
            pharmInfo.classList.add('hidden');
            pharmInfo.classList.remove('flex');
            pharmInfo.innerHTML = '';
        }
        this.lastPharmacology = null;
        this.element.querySelector('#interaction-count').innerText = "0 Found";
        this.lastContacts = [];
        
        this.element.querySelector('#interactions-table-body').innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                    Select a ligand to populate interactions.
                </td>
            </tr>
        `;
    }

    async loadInteractions(ligandId) {
        if (!this.element) return;
        this.selectedLigandId = ligandId;
        const reqToken = ++this._interactionToken;

        const interactionsSection = this.element.querySelector('#ligand-interactions-section');
        const tableBody = this.element.querySelector('#interactions-table-body');
        const desc = this.element.querySelector('#ligand-pocket-desc');
        const countBadge = this.element.querySelector('#interaction-count');
        const sasaBadge = this.element.querySelector('#ligand-sasa-badge');
        const volumeBadge = this.element.querySelector('#ligand-volume-badge');
        const hydroBadge = this.element.querySelector('#ligand-hydrophobic-badge');
        const metricsRow = this.element.querySelector('#pocket-metrics-row');

        if (!ligandId) {
            this.clearTable();
            this.onLigandSelected(this.currentStructureIndex, "");
            return;
        }

        interactionsSection?.classList.remove('hidden');
        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Analyzing interactions...
                </td>
            </tr>
        `;

        try {
            const targetPdbId = this.selectedPDBs[this.currentStructureIndex];
            const data = await fetchInteractions(targetPdbId, ligandId, this.currentRunId);
            if (reqToken !== this._interactionToken || this.selectedLigandId !== ligandId) return;

            const metadata = data?.interactions;
            if (!metadata || metadata.error) {
                throw new Error(metadata?.error || 'Could not compute interactions for this ligand.');
            }
            const contacts = metadata.interactions || [];
            this.lastContacts = contacts;

            this.onLigandSelected(this.currentStructureIndex, ligandId, contacts, this.pocketColorMode);

            const hydroCount = contacts.filter(c => isHydrophobicResidue(c.resn || c.residue)).length;
            const pct = contacts.length > 0 ? Math.round((hydroCount / contacts.length) * 100) : 0;
            desc.innerText = `Detected ${contacts.length} contacting residue${contacts.length === 1 ? '' : 's'} near ${metadata.ligand || ligandId.split('_')[0]} (${pct}% hydrophobic lining).`;

            void this.loadLigandChemistry(ligandId);

            if (metadata.pocket_sasa || contacts.length > 0) {
                if (sasaBadge) {
                    sasaBadge.innerText = metadata.pocket_sasa ? `${metadata.pocket_sasa.toFixed(1)} Å²` : '-- Å²';
                }
                if (volumeBadge) {
                    const estVol = metadata.pocket_sasa
                        ? Math.round(0.6 * Math.pow(metadata.pocket_sasa, 1.5))
                        : contacts.length * 45;
                    volumeBadge.innerText = `${estVol} Å³`;
                }
                if (hydroBadge) {
                    hydroBadge.innerText = `${pct}%`;
                }
                if (metricsRow) {
                    metricsRow.classList.remove('hidden');
                    metricsRow.classList.add('flex');
                }
            } else if (metricsRow) {
                metricsRow.classList.add('hidden');
            }

            const mapContainer = this.element.querySelector('#ligand-2d-contact-map-container');
            const d2Section = this.element.querySelector('#ligand-2d-section');
            const selectRowForResidue = (targetTr) => {
                this.element.querySelectorAll('#interactions-table-body tr').forEach(row => {
                    row.className = "hover:bg-surface-raised transition-colors cursor-pointer group";
                    for (const td of row.querySelectorAll('td')) {
                        td.classList.remove('text-tertiary', 'font-bold');
                    }
                });
                if (targetTr) {
                    targetTr.className = "row-selected cursor-pointer group";
                    targetTr.querySelectorAll('td').forEach(td => td.classList.add('text-tertiary', 'font-bold'));
                }
            };

            if (mapContainer && d2Section && contacts.length > 0) {
                d2Section.classList.remove('hidden');
                d2Section.classList.add('flex');
                render2DInteractionMap(mapContainer, metadata.ligand || ligandId.split('_')[0], contacts, (item) => {
                    const matchRow = tableBody.querySelector(`tr[data-contact-resi="${item.resi}"]`);
                    selectRowForResidue(matchRow);
                    this.onResidueSelected(this.currentStructureIndex, item.chain, item.resi, item.aligned_resi);
                });
            } else if (d2Section) {
                d2Section.classList.add('hidden');
            }

            countBadge.innerText = `${contacts.length} Found`;
            tableBody.innerHTML = "";

            if (contacts.length === 0) {
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                            No specific interaction contacts found.
                        </td>
                    </tr>
                `;
            } else {
                contacts.forEach((item) => {
                    const tr = buildContactRow(item);
                    tr.className = "hover:bg-surface-raised transition-colors cursor-pointer group";
                    tr.dataset.contactResi = String(item.resi ?? '');
                    tr.setAttribute('tabindex', '0');
                    tr.setAttribute('role', 'button');

                    const activateRow = () => {
                        selectRowForResidue(tr);
                        this.onResidueSelected(this.currentStructureIndex, item.chain, item.resi, item.aligned_resi);
                    };
                    tr.addEventListener('click', activateRow);
                    tr.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            activateRow();
                        }
                    });

                    tableBody.appendChild(tr);
                });
            }
        } catch (err) {
            if (reqToken !== this._interactionToken) return;
            console.error("Failed to load interactions:", err);
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center py-8 text-secondary font-body-sm">
                        Failed to calculate pocket site contacts.
                    </td>
                </tr>
            `;
        }
    }

    async loadLigandChemistry(ligandId) {
        const info = this.element.querySelector('#ligand-chemistry-info');
        const analogsInfo = this.element.querySelector('#ligand-analogs-info');
        const bioactivityInfo = this.element.querySelector('#ligand-bioactivity-info');
        const pharmInfo = this.element.querySelector('#ligand-pharmacology-info');
        if (!info) return;

        const chemToken = ++this._chemToken;
        const ligand = this.ligandsList.find(l => l.id === ligandId);
        const code = ligand ? ligand.name : ligandId.split('_')[0];

        info.textContent = 'Looking up ligand chemistry…';
        info.classList.remove('hidden');
        if (analogsInfo) {
            analogsInfo.classList.add('hidden');
            analogsInfo.classList.remove('flex');
            analogsInfo.innerHTML = "";
        }
        if (bioactivityInfo) {
            bioactivityInfo.classList.add('hidden');
            bioactivityInfo.classList.remove('flex');
            bioactivityInfo.innerHTML = "";
        }
        if (pharmInfo) {
            pharmInfo.classList.add('hidden');
            pharmInfo.classList.remove('flex');
            pharmInfo.innerHTML = "";
        }
        this.lastPharmacology = null;

        try {
            const [data, pharmData] = await Promise.all([
                fetchLigandInfo(code),
                fetchLigandPharmacology(code).catch(() => null),
            ]);
            if (chemToken !== this._chemToken || this.selectedLigandId !== ligandId) return;
            if (!data.chemistry) {
                info.textContent = `${code}: no chemistry data found.`;
                return;
            }
            const c = data.chemistry;
            const parts = [c.name, c.formula].filter(Boolean);
            info.textContent = parts.length > 0 ? parts.join(' · ') : `${code}: no chemistry data found.`;
            info.title = c.smiles ? `SMILES: ${c.smiles}` : '';
            this.renderLigandAnalogs(data.pubchem_analogs);
            this.renderLigandBioactivity(data.chembl_bioactivity);
            this.lastPharmacology = pharmData;
            this._syncPharmacologyVisibility();
        } catch (err) {
            if (chemToken !== this._chemToken) return;
            console.error("Failed to load ligand chemistry:", err);
            info.textContent = `${code}: chemistry lookup failed.`;
        }
    }

    _syncPharmacologyVisibility() {
        const pharmInfo = this.element?.querySelector('#ligand-pharmacology-info');
        if (!pharmInfo) return;
        if (!this.lastPharmacology || getExperienceMode() === 'explorer') {
            pharmInfo.classList.add('hidden');
            pharmInfo.classList.remove('flex');
            pharmInfo.innerHTML = '';
            return;
        }
        renderLigandPharmacologyInto(pharmInfo, this.lastPharmacology);
    }

    // Real structurally-similar known compounds from PubChem (see
    // fetch_pubchem_analogs) - useful for drug-repurposing/analog scouting
    // off this ligand. Only shown when at least one analog resolves.
    renderLigandAnalogs(analogs) {
        const analogsInfo = this.element.querySelector('#ligand-analogs-info');
        if (!analogsInfo || !analogs || analogs.length === 0) return;

        analogsInfo.classList.remove('hidden');
        analogsInfo.classList.add('flex');
        const label = document.createElement('span');
        label.textContent = 'Similar known compounds:';
        analogsInfo.appendChild(label);
        analogs.forEach(({ cid, url }) => {
            const link = document.createElement('a');
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'text-accent hover:underline';
            link.textContent = `CID ${cid}`;
            analogsInfo.appendChild(link);
        });
    }

    // Real bioactivity/potency data from ChEMBL (see fetch_chembl_bioactivity)
    // - a fundamentally different signal from the PubChem analogs above
    // (potency against a real target, not just structural similarity).
    // Only shown when at least one activity record resolves.
    renderLigandBioactivity(activities) {
        const bioactivityInfo = this.element.querySelector('#ligand-bioactivity-info');
        if (!bioactivityInfo || !activities || activities.length === 0) return;

        bioactivityInfo.classList.remove('hidden');
        bioactivityInfo.classList.add('flex');
        const label = document.createElement('span');
        label.className = "font-label-sm text-[11px] uppercase tracking-wider text-secondary";
        label.textContent = 'Known bioactivity (ChEMBL Potency Intelligence):';
        bioactivityInfo.appendChild(label);
        activities.forEach(({ target, type, value, units }) => {
            const row = document.createElement('div');
            row.className = "flex flex-wrap items-center justify-between gap-2 py-1 px-2 rounded bg-surface-raised border border-border-subtle";

            const mainSpan = document.createElement('span');
            mainSpan.className = "font-mono text-primary";
            mainSpan.textContent = `${target || 'Unknown target'}: ${type} ${value} ${units || ''}`.trim();
            row.appendChild(mainSpan);

            const numVal = Number(value);
            const normUnits = String(units || '').toLowerCase();
            if (!Number.isNaN(numVal) && (normUnits === 'nm' || normUnits === 'um' || normUnits === 'µm')) {
                const nmVal = normUnits === 'nm' ? numVal : numVal * 1000;
                const badge = document.createElement('span');
                if (nmVal < 100) {
                    badge.className = "px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold bg-success/15 text-success border-success/30";
                    badge.textContent = "High Potency (<100 nM)";
                } else if (nmVal <= 1000) {
                    badge.className = "px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold bg-accent-muted text-accent border-accent/30";
                    badge.textContent = "Moderate Potency (Sub-µM)";
                } else {
                    badge.className = "px-1.5 py-0.5 rounded border font-mono text-[10px] text-secondary border-border-subtle";
                    badge.textContent = "Micromolar Hit";
                }
                row.appendChild(badge);
            }

            bioactivityInfo.appendChild(row);
        });
    }
}
