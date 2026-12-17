import { fetchSequence, getAlignmentPdbUrl, getAlignmentFastaUrl, getAlignmentReportUrl, getLabNotebookUrl, getLabNotebookIpynbUrl, getCitationsUrl, getRmsdCsvUrl, getHeatmapPngUrl, getReportZipUrl, getNewickUrl, getPymolScriptUrl, getChimeraxScriptUrl, submitClustalOmegaJob, submitConservationJob, pollJobUntilDone } from '../api';
import { escapeHtml } from '../escapeHtml';
import { renderRosettaTooltip } from '../utils/rosettaStone';

const REPORT_SECTIONS = [
    { key: 'summary', label: 'Summary' },
    { key: 'insights', label: 'Insights' },
    { key: 'heatmap', label: 'RMSD Heatmap' },
    { key: 'tree', label: 'Phylogenetic Tree' },
    { key: 'matrix', label: 'RMSD Matrix' },
];

// A standard physicochemical grouping (the same broad categories WebLogo/
// Clustal color by) used only to pick a stable, distinguishable color per
// amino acid for the conservation sequence logo below - not a scientific
// claim beyond "residues in the same group look similar."
const AA_GROUP_COLOR = {
    hydrophobic: '#f4a636', polar: '#2ecc71', basic: '#3498db', acidic: '#e74c3c', special: '#9b59b6',
};
const AA_TO_GROUP = {
    A: 'hydrophobic', V: 'hydrophobic', L: 'hydrophobic', I: 'hydrophobic', M: 'hydrophobic', F: 'hydrophobic', W: 'hydrophobic', C: 'hydrophobic',
    S: 'polar', T: 'polar', N: 'polar', Q: 'polar', Y: 'polar',
    K: 'basic', R: 'basic', H: 'basic',
    D: 'acidic', E: 'acidic',
    G: 'special', P: 'special',
};
function colorForResidue(aa) {
    return AA_GROUP_COLOR[AA_TO_GROUP[aa]] || '#7f8c8d';
}

export class SequenceTab {
    currentRunId = null;
    element = null;
    stats = { rmsd: null, aligned_length: null, seq_identity: null, seq_similarity: null };
    motifMatches = null;
    highlightChains = null;
    _lastToolRunId = null;
    _cachedClustalFasta = null;
    _cachedConservation = null;
    _cachedMotifQuery = '';
    _cachedMotifHtml = '';

    constructor(props = {}) {
        this.onHighlightResidues = props.onHighlightResidues || (() => {});
        this.onOpenExportStudio = props.onOpenExportStudio || (() => {});
        this.onGoToWorkspace = props.onGoToWorkspace || (() => {});
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-sequence-container";
        
        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Alignment Report</span>
                    <h2 class="section-title">Sequence &amp; identity</h2>
                </div>
            </header>

            <div class="section-body flex flex-col gap-10">
                <div id="sequence-verdict-banner" class="hidden flex-col gap-2 p-4 rounded-lg bg-surface-raised border border-border-subtle"></div>

                <div id="alignment-stats-container" class="grid grid-cols-2 sm:grid-cols-4 gap-6">
                    <div class="stat-row stat-primary">
                        <span class="stat-key">${renderRosettaTooltip('rmsd', 'RMSD')}</span>
                        <span id="stat-rmsd" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Aligned length</span>
                        <span id="stat-length" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Seq identity</span>
                        <span id="stat-identity" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Seq similarity</span>
                        <span id="stat-similarity" class="stat-value">--</span>
                    </div>
                </div>

                <div class="flex flex-col gap-3">
                    <span class="eyebrow">Sequence alignment view</span>
                    <div class="font-body-sm text-body-sm text-secondary leading-relaxed">
                        Coloring shows identity across the structures loaded in this run, not true evolutionary conservation - see "True sequence-only MSA" below for a real homolog-based conservation profile.
                    </div>
                    <div id="sequence-alignment-grid-wrapper" class="overflow-x-auto rounded-md max-h-[350px]">
                        <div class="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-3">
                            <span class="material-symbols-outlined text-[28px] text-accent">format_align_left</span>
                            <div class="flex flex-col gap-1 max-w-md">
                                <span class="font-body-md text-body-md font-semibold text-primary">Awaiting Structural Alignment</span>
                                <span class="font-body-sm text-body-sm text-secondary">Add 2 or more structures in the Workspace to generate aligned sequence positions, conservation scores, and export files.</span>
                            </div>
                            <button type="button" id="sequence-goto-workspace-btn" class="btn-primary py-1.5 px-4 rounded-md font-label-md text-label-md mt-1">Go to Workspace</button>
                        </div>
                    </div>
                </div>

                <div id="sequence-export-section" class="flex flex-col gap-4 border-t border-border pt-6">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Export &amp; reports</span>
                        <button id="sequence-open-export-studio-btn" type="button" class="btn-secondary px-3 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[15px] text-accent">tune</span>
                            <span>Open Export Studio</span>
                        </button>
                    </div>

                    <div id="sequence-quick-exports" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <a id="download-report-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">picture_as_pdf</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">PDF Summary Report</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">mustang_report.pdf</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">Download PDF</span>
                        </a>
                        <a id="download-pdb-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">view_in_ar</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">Superimposed 3D PDB</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">alignment.pdb</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">View PDB</span>
                        </a>
                        <a id="download-notebook-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">menu_book</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">Interactive HTML Notebook</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">lab_notebook.html</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">View Notebook</span>
                        </a>
                        <a id="download-zip-link" href="#" target="_blank" rel="noopener noreferrer" class="p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent transition-colors flex items-center justify-between gap-3 opacity-55 pointer-events-none">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="material-symbols-outlined text-[18px] text-accent shrink-0">folder_zip</span>
                                <div class="flex flex-col min-w-0">
                                    <span class="font-label-md text-label-md text-primary truncate">Complete Results Bundle</span>
                                    <span class="font-mono text-[11px] text-secondary truncate">everything.zip</span>
                                </div>
                            </div>
                            <span class="font-label-sm text-[11px] text-accent shrink-0">Download Everything</span>
                        </a>
                    </div>

                    <details id="sequence-all-exports-disclosure" class="group pt-1">
                        <summary class="flex items-center gap-1.5 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                            <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                            <span>All individual files &amp; PDF section filters (FASTA, CSV, PyMOL, ChimeraX, Jupyter, Citations)</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">alignment.fasta</span>
                                    <a id="download-fasta-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">View FASTA</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">lab_notebook.ipynb</span>
                                    <a id="download-notebook-ipynb-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download Jupyter Notebook</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">rmsd_matrix.csv</span>
                                    <a id="download-rmsd-csv-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download CSV</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">rmsd_heatmap.png</span>
                                    <a id="download-heatmap-png-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download PNG</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">tree.newick</span>
                                    <a id="download-newick-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download Tree</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">session.pml</span>
                                    <a id="download-pymol-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download PyMOL Script</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">session.cxc</span>
                                    <a id="download-chimerax-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Download ChimeraX Script</a>
                                </div>
                                <div class="flex items-center justify-between py-1.5 border-b border-border-subtle">
                                    <span class="font-body-sm text-body-sm text-primary font-mono">citations.txt</span>
                                    <a id="download-citations-link" href="#" target="_blank" rel="noopener noreferrer" class="text-accent text-body-sm hover:underline opacity-55 pointer-events-none">Export Citations</a>
                                </div>
                            </div>
                            <div id="report-section-checklist" class="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                                ${REPORT_SECTIONS.map(s => `
                                    <label class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary cursor-pointer">
                                        <input type="checkbox" class="report-section-checkbox rounded border-border bg-surface-raised text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1" value="${s.key}" checked/>
                                        ${s.label}
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                    </details>
                </div>

                <div id="sequence-tools-section" class="flex flex-col gap-3 border-t border-border pt-6">
                    <span class="font-label-sm text-[11px] font-mono uppercase tracking-wider text-muted">Optional Sequence Tools</span>

                    <details id="sequence-motif-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Sequence motif search
                            </span>
                            <span class="font-mono text-[10px] text-muted">Find &amp; highlight patterns in 3D</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="font-body-sm text-body-sm text-secondary leading-relaxed">
                                Search for a residue motif (e.g. <code>RYY</code>, <code>G.G</code>, <code>G-X-P</code> — <code>X</code>/<code>.</code>/<code>-</code> act as single-residue wildcards) and highlight every match in the 3D viewer.
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <input id="motif-search-input" type="text" placeholder="e.g. RYY or G.G" aria-label="Residue motif to search for" class="flex-1 min-w-[160px] bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary uppercase" />
                                <button id="motif-search-btn" class="btn-primary py-2 px-4 rounded-md font-label-md text-label-md" disabled>Search</button>
                            </div>
                            <div id="motif-results-container"></div>
                        </div>
                    </details>

                    <details id="sequence-clustalo-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                True sequence-only MSA (Clustal Omega)
                            </span>
                            <span class="font-mono text-[10px] text-muted">Compare pure sequence vs. 3D alignment</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="font-body-sm text-body-sm text-secondary leading-relaxed flex-1">
                                    Independent of Mustang's structural alignment above - a real multiple sequence alignment computed purely from each structure's own sequence, via EBI's public Clustal Omega service. Can disagree with the structural alignment for divergent sequences with similar folds.
                                </div>
                                <button id="clustalo-run-btn" class="btn-secondary py-1.5 px-3 rounded-md font-label-md text-label-md shrink-0" disabled>Run true sequence alignment</button>
                            </div>
                            <details class="webhook-disclosure group mt-1">
                                <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                                    <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                                    <span>Advanced: Webhook notification when job finishes (optional)</span>
                                </summary>
                                <div class="pt-2 pl-4">
                                    <input id="clustalo-webhook-url" type="url" aria-label="Webhook URL for Clustal Omega completion notification" placeholder="https://..." class="max-w-[320px] bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                                </div>
                            </details>
                            <div id="clustalo-result-wrapper" class="overflow-x-auto rounded-md max-h-[350px]"></div>
                        </div>
                    </details>

                    <details id="sequence-conservation-disclosure" class="group rounded-lg bg-surface border border-border-subtle p-3.5">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Real evolutionary conservation (NCBI BLAST)
                            </span>
                            <span class="font-mono text-[10px] text-muted">Shannon entropy across homologs</span>
                        </summary>
                        <div class="flex flex-col gap-3 pt-3 pl-5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="font-body-sm text-body-sm text-secondary leading-relaxed flex-1">
                                    Searches NCBI BLAST for real homologs of the selected structure's sequence, then scores real per-position conservation from their alignments (Shannon entropy) - genuinely different from the identity-based coloring above. Real BLAST searches commonly take several minutes.
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <select id="conservation-structure-select" aria-label="Structure to show conservation mapping for" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[160px]" disabled></select>
                                    <button id="conservation-run-btn" class="btn-secondary py-1.5 px-3 rounded-md font-label-md text-label-md" disabled>Find real homologs</button>
                                </div>
                            </div>
                            <details class="webhook-disclosure group mt-1">
                                <summary class="flex items-center gap-1 cursor-pointer select-none font-label-sm text-[11px] text-secondary hover:text-primary list-none [&::-webkit-details-marker]:hidden w-fit">
                                    <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-90">chevron_right</span>
                                    <span>Advanced: Webhook notification when job finishes (optional)</span>
                                </summary>
                                <div class="pt-2 pl-4">
                                    <input id="conservation-webhook-url" type="url" aria-label="Webhook URL for NCBI BLAST completion notification" placeholder="https://..." class="max-w-[320px] bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                                </div>
                            </details>
                            <div id="conservation-result-wrapper" class="overflow-x-auto rounded-md max-h-[350px]"></div>
                            <div id="conservation-logo-plotly" class="w-full h-[160px] hidden"></div>
                        </div>
                    </details>
                </div>
            </div>
        `;
        this.element = div;
        this.setupEventListeners();
        this.refreshStats();
        return div;
    }

    setupEventListeners() {
        this.element.addEventListener('click', (e) => {
            if (e.target && e.target.closest('#sequence-goto-workspace-btn')) {
                this.onGoToWorkspace();
            }
        });

        this.element.querySelectorAll('.report-section-checkbox').forEach(cb => {
            cb.addEventListener('change', () => this.updateReportLink());
        });

        const motifInput = this.element.querySelector('#motif-search-input');
        const motifBtn = this.element.querySelector('#motif-search-btn');
        motifBtn.addEventListener('click', () => this.searchMotif(motifInput.value));
        motifInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.searchMotif(motifInput.value);
        });

        this.element.querySelector('#clustalo-run-btn').addEventListener('click', () => this.runClustalOmegaAlignment());
        this.element.querySelector('#conservation-run-btn').addEventListener('click', () => this.runConservationSearch());
        this.element.querySelector('#sequence-open-export-studio-btn')?.addEventListener('click', () => this.onOpenExportStudio());
    }

    async searchMotif(query) {
        if (!this.currentRunId || !query?.trim()) return;

        const resultsContainer = this.element.querySelector('#motif-results-container');
        resultsContainer.innerHTML = `
            <div class="text-center py-4 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Searching...
            </div>
        `;

        try {
            const cleanQuery = query.trim();
            const data = await fetchSequence(this.currentRunId, cleanQuery);
            this._cachedMotifQuery = cleanQuery;
            this.motifMatches = data.motif_matches || {};
            this.highlightChains = data.highlight_chains || {};
            this.renderMotifResults();
        } catch (err) {
            console.error("Motif search failed:", err);
            resultsContainer.innerHTML = `
                <div class="text-center py-4 text-error font-body-sm">
                    Motif search failed.
                </div>
            `;
        }
    }

    renderMotifResults() {
        const resultsContainer = this.element.querySelector('#motif-results-container');
        const matches = this.motifMatches || {};
        const names = Object.keys(matches);

        if (names.length === 0) {
            resultsContainer.innerHTML = `
                <div class="text-center py-4 text-secondary font-body-sm">
                    No matches found for this motif pattern.
                </div>
            `;
            return;
        }

        const totalHits = names.reduce((sum, name) => sum + matches[name].length, 0);

        resultsContainer.innerHTML = "";

        const summary = document.createElement('div');
        summary.className = "text-success font-body-sm";
        summary.textContent = `Found ${totalHits} matching residue position${totalHits === 1 ? '' : 's'} across ${names.length} structure${names.length === 1 ? '' : 's'}.`;
        resultsContainer.appendChild(summary);

        const table = document.createElement('table');
        table.className = "w-full text-left border-collapse mt-2";
        const tbody = document.createElement('tbody');
        names.forEach(name => {
            const tr = document.createElement('tr');
            tr.className = "border-b border-border-subtle";
            const nameCell = document.createElement('td');
            nameCell.className = "py-1.5 pr-4 font-body-sm font-mono text-primary";
            nameCell.textContent = name;
            const colsCell = document.createElement('td');
            colsCell.className = "py-1.5 font-body-sm font-mono text-secondary";
            colsCell.textContent = matches[name].join(', ');
            tr.appendChild(nameCell);
            tr.appendChild(colsCell);
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        resultsContainer.appendChild(table);

        const highlightBtn = document.createElement('button');
        highlightBtn.className = "btn-primary py-2 px-4 rounded-md font-label-md text-label-md mt-3";
        highlightBtn.textContent = "Highlight Motif in 3D Viewer";
        highlightBtn.addEventListener('click', () => this.onHighlightResidues(this.highlightChains));
        resultsContainer.appendChild(highlightBtn);
    }

    updateReportLink() {
        if (!this.element) return;
        const reportLink = this.element.querySelector('#download-report-link');
        if (!this.currentRunId) return;

        const checkboxes = Array.from(this.element.querySelectorAll('.report-section-checkbox'));
        const selected = checkboxes.filter(cb => cb.checked).map(cb => cb.value);

        if (selected.length === 0) {
            reportLink.classList.add('opacity-55', 'pointer-events-none');
            return;
        }

        reportLink.classList.remove('opacity-55', 'pointer-events-none');
        const allChecked = selected.length === checkboxes.length;
        reportLink.href = getAlignmentReportUrl(this.currentRunId, allChecked ? null : selected);
    }

    _restoreCachedToolsUI() {
        const motifInput = this.element.querySelector('#motif-search-input');
        if (motifInput) motifInput.value = this._cachedMotifQuery;
        if (this.motifMatches != null) this.renderMotifResults();
        if (this._cachedClustalFasta) this.renderClustalOmegaResult(this._cachedClustalFasta);
        if (this._cachedConservation) {
            const { header, profile, numHits } = this._cachedConservation;
            this.renderConservationResult(header, profile, numHits);
        }
    }

    _clearToolsUI() {
        const motifInput = this.element.querySelector('#motif-search-input');
        const motifBox = this.element.querySelector('#motif-results-container');
        if (motifInput) motifInput.value = "";
        if (motifBox) motifBox.innerHTML = "";
        this.element.querySelector('#clustalo-result-wrapper').innerHTML = "";
        this.element.querySelector('#conservation-result-wrapper').innerHTML = "";
        const select = this.element.querySelector('#conservation-structure-select');
        select.innerHTML = "";
        select.disabled = true;
        const logo = this.element.querySelector('#conservation-logo-plotly');
        logo.innerHTML = "";
        logo.classList.add('hidden');
    }

    updateResults(runId, stats) {
        const isSameRun = runId != null && runId === this._lastToolRunId;
        this.currentRunId = runId;
        this.stats = stats || {};
        if (!isSameRun) {
            this.motifMatches = null;
            this.highlightChains = null;
            this._cachedClustalFasta = null;
            this._cachedConservation = null;
            this._cachedMotifQuery = '';
            this._cachedMotifHtml = '';
            this._lastToolRunId = runId || null;
        }
        this.refreshStats();
        this.loadSequenceGrid();
        if (!this.element) return;
        if (isSameRun) {
            this._restoreCachedToolsUI();
        } else {
            this._clearToolsUI();
        }
    }

    _computeSequenceVerdict(rmsd, identity, length) {
        let badge;
        let badgeClass;
        let headline;
        if (rmsd < 2.0) {
            badge = 'High 3D Shape Match';
            badgeClass = 'bg-success/15 text-success border-success/30';
            headline = `Nearly identical 3D fold (${rmsd.toFixed(2)} Å RMSD)`;
        } else if (rmsd <= 4.0) {
            badge = 'Moderate 3D Match';
            badgeClass = 'bg-tertiary/15 text-tertiary border-tertiary/30';
            headline = `Shared structural core with local divergence (${rmsd.toFixed(2)} Å RMSD)`;
        } else {
            badge = 'Divergent 3D Shapes';
            badgeClass = 'bg-error/15 text-error border-error/30';
            headline = `Significant 3D structural divergence (${rmsd.toFixed(2)} Å RMSD)`;
        }

        const lengthPart = length != null ? ` across ${length} aligned residues` : '';
        const idPart = identity != null ? ` (${identity.toFixed(1)}% sequence identity)` : '';
        let takeaway;
        if (rmsd < 2.5 && identity != null && identity < 40) {
            takeaway = `Evolutionary insight: despite low sequence identity (${identity.toFixed(1)}%), these proteins fold into nearly the same 3D architecture — demonstrating that 3D structure is conserved far longer than sequence.`;
        } else if (rmsd < 2.0) {
            takeaway = `These structures align closely${length != null ? ` across ${length} residues` : ''}${idPart}. Click any column in the sequence grid below to highlight that residue position in the 3D viewer.`;
        } else if (rmsd <= 4.0) {
            takeaway = `These proteins share a common architectural core${lengthPart}${idPart}, with flexible loops or local shifts contributing to the ${rmsd.toFixed(2)} Å difference.`;
        } else {
            takeaway = `These structures adopt substantially different conformations${idPart}. Check Analytics → Phylogeny & RMSF to inspect where they diverge.`;
        }

        return { badge, badgeClass, headline, takeaway };
    }

    _renderVerdictBanner() {
        const banner = this.element?.querySelector('#sequence-verdict-banner');
        if (!banner) return;

        const rmsd = this.stats.rmsd != null ? Number.parseFloat(this.stats.rmsd) : null;
        if (!this.currentRunId || rmsd == null || Number.isNaN(rmsd)) {
            banner.classList.add('hidden');
            banner.classList.remove('flex');
            banner.innerHTML = '';
            return;
        }

        const identity = this.stats.seq_identity != null ? Number.parseFloat(this.stats.seq_identity) : null;
        const length = this.stats.aligned_length ?? null;
        const { badge, badgeClass, headline, takeaway } = this._computeSequenceVerdict(rmsd, identity, length);

        banner.innerHTML = `
            <div class="flex items-center gap-2 flex-wrap">
                <span data-field="badge" class="px-2 py-0.5 rounded border font-mono text-[10px] uppercase tracking-wider ${badgeClass}"></span>
                <span data-field="headline" class="font-label-md text-label-md text-primary"></span>
            </div>
            <p data-field="takeaway" class="font-body-sm text-[12px] text-secondary leading-relaxed"></p>
        `;
        banner.querySelector('[data-field="badge"]').textContent = badge;
        banner.querySelector('[data-field="headline"]').textContent = headline;
        banner.querySelector('[data-field="takeaway"]').textContent = takeaway;
        banner.classList.remove('hidden');
        banner.classList.add('flex');
    }

    _renderEmptySequenceGrid(wrapper) {
        if (!wrapper) return;
        wrapper.innerHTML = `
            <div class="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-3">
                <span class="material-symbols-outlined text-[28px] text-accent">format_align_left</span>
                <div class="flex flex-col gap-1 max-w-md">
                    <span class="font-body-md text-body-md font-semibold text-primary">Awaiting Structural Alignment</span>
                    <span class="font-body-sm text-body-sm text-secondary">Add 2 or more structures in the Workspace to generate aligned sequence positions, conservation scores, and export files.</span>
                </div>
                <button type="button" id="sequence-goto-workspace-btn" class="btn-primary py-1.5 px-4 rounded-md font-label-md text-label-md mt-1">Go to Workspace</button>
            </div>
        `;
    }

    refreshStats() {
        if (!this.element) return;

        this._renderVerdictBanner();
        const hasRun = Boolean(this.currentRunId);
        this.element.querySelector('#alignment-stats-container')?.classList.toggle('hidden', !hasRun);
        this.element.querySelector('#sequence-export-section')?.classList.toggle('hidden', !hasRun);
        this.element.querySelector('#sequence-tools-section')?.classList.toggle('hidden', !hasRun);

        const formatFloat = (val, digits, suffix) => {
            if (!hasRun || val == null) return '--';
            const num = Number.parseFloat(val);
            return Number.isNaN(num) ? '--' : `${num.toFixed(digits)}${suffix}`;
        };

        this.element.querySelector('#stat-rmsd').innerText = formatFloat(this.stats.rmsd, 2, ' Å');
        this.element.querySelector('#stat-length').innerText = (hasRun && this.stats.aligned_length != null) ? this.stats.aligned_length : '--';
        this.element.querySelector('#stat-identity').innerText = formatFloat(this.stats.seq_identity, 1, '%');
        this.element.querySelector('#stat-similarity').innerText = formatFloat(this.stats.seq_similarity, 1, '%');

        const linkPairs = [
            ['#download-pdb-link', () => getAlignmentPdbUrl(this.currentRunId)],
            ['#download-fasta-link', () => getAlignmentFastaUrl(this.currentRunId)],
            ['#download-notebook-link', () => getLabNotebookUrl(this.currentRunId)],
            ['#download-notebook-ipynb-link', () => getLabNotebookIpynbUrl(this.currentRunId)],
            ['#download-citations-link', () => getCitationsUrl(this.currentRunId)],
            ['#download-rmsd-csv-link', () => getRmsdCsvUrl(this.currentRunId)],
            ['#download-heatmap-png-link', () => getHeatmapPngUrl(this.currentRunId)],
            ['#download-newick-link', () => getNewickUrl(this.currentRunId)],
            ['#download-pymol-link', () => getPymolScriptUrl(this.currentRunId)],
            ['#download-chimerax-link', () => getChimeraxScriptUrl(this.currentRunId)],
            ['#download-zip-link', () => getReportZipUrl(this.currentRunId)],
        ];

        this.element.querySelector('#motif-search-btn').disabled = !hasRun;
        this.element.querySelector('#clustalo-run-btn').disabled = !hasRun;
        this.element.querySelector('#conservation-run-btn').disabled = !hasRun;

        const reportLink = this.element.querySelector('#download-report-link');
        if (hasRun) {
            for (const [sel, buildHref] of linkPairs) {
                const el = this.element.querySelector(sel);
                if (!el) continue;
                el.href = buildHref();
                el.classList.remove('opacity-55', 'pointer-events-none');
                el.removeAttribute('aria-disabled');
                el.tabIndex = 0;
            }
            reportLink.removeAttribute('aria-disabled');
            reportLink.tabIndex = 0;
            this.element.querySelectorAll('.report-section-checkbox').forEach(cb => { cb.checked = true; });
            this.updateReportLink();
        } else {
            for (const [sel] of linkPairs) {
                const el = this.element.querySelector(sel);
                if (!el) continue;
                el.href = "#";
                el.classList.add('opacity-55', 'pointer-events-none');
                el.setAttribute('aria-disabled', 'true');
                el.tabIndex = -1;
            }
            reportLink.href = "#";
            reportLink.classList.add('opacity-55', 'pointer-events-none');
            reportLink.setAttribute('aria-disabled', 'true');
            reportLink.tabIndex = -1;
        }
    }

    _buildPositionRulerRow(seqLength) {
        const tr = document.createElement('tr');
        tr.className = 'border-b border-border-subtle';
        const label = document.createElement('th');
        label.className = 'sticky left-0 z-20 bg-surface text-muted pr-4 pl-2 font-mono text-[10px] border-r border-border text-left';
        label.textContent = 'Position';
        tr.appendChild(label);
        for (let i = 0; i < seqLength; i++) {
            const colNum = i + 1;
            const th = document.createElement('th');
            th.className = 'text-center font-mono text-[9px] text-muted select-none px-0 py-0.5';
            th.style.minWidth = '22px';
            th.textContent = colNum === 1 || colNum % 10 === 0 ? String(colNum) : '';
            tr.appendChild(th);
        }
        return tr;
    }

    _buildSequenceRow(header, seq, conservation) {
        const tr = document.createElement('tr');
        tr.className = 'border-b border-border-subtle';
        const headCell = document.createElement('td');
        headCell.className = 'sticky left-0 z-20 bg-surface-raised text-primary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm';
        headCell.textContent = header;
        tr.appendChild(headCell);

        for (let i = 0; i < seq.length; i++) {
            const char = seq[i];
            const score = conservation[i];
            const { bg, fg } = this._cellColorsFor(char, score);
            const resClass = (score > 0.5 || char === '-') ? 'res-val ' : '';
            const td = document.createElement('td');
            td.dataset.col = String(i);
            td.tabIndex = 0;
            td.setAttribute('role', 'button');
            td.setAttribute('aria-label', `Column ${i + 1}, residue ${char}`);
            td.className = `${resClass}seq-res-cell text-center font-mono border border-border-subtle cursor-pointer hover:ring-1 hover:ring-accent focus:outline-none focus:ring-2 focus:ring-accent transition-all relative`;
            td.style.backgroundColor = bg;
            td.style.minWidth = '22px';
            td.style.height = '24px';
            td.style.fontSize = '12px';
            td.style.color = fg;
            td.textContent = char;
            tr.appendChild(td);
        }
        return tr;
    }

    _cellColorsFor(char, score) {
        if (char === '-') return { bg: '#2f3542', fg: '#fff' };
        if (score === 1.0) return { bg: '#ff4757', fg: '#fff' };
        if (score > 0.7) return { bg: '#ffa502', fg: '#100E0B' };
        return { bg: 'transparent', fg: '#fff' };
    }

    _buildConsensusRow(conservation) {
        const tr = document.createElement('tr');
        tr.className = 'bg-surface';
        const headCell = document.createElement('td');
        headCell.className = 'sticky left-0 z-20 bg-surface text-secondary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm';
        headCell.textContent = 'Consensus';
        tr.appendChild(headCell);

        conservation.forEach((score, i) => {
            let symbol = '\u00A0';
            if (score === 1.0) symbol = '*';
            else if (score > 0.7) symbol = ':';
            else if (score > 0.5) symbol = '.';
            const td = document.createElement('td');
            td.dataset.col = String(i);
            td.className = 'text-center font-mono font-bold text-secondary';
            td.style.minWidth = '22px';
            td.style.height = '20px';
            td.textContent = symbol;
            tr.appendChild(td);
        });
        return tr;
    }

    _buildSequenceGridTable(sequences, conservation) {
        const table = document.createElement('table');
        table.className = 'text-left border-collapse';
        const tbody = document.createElement('tbody');
        const seqLength = Math.max(0, ...Object.values(sequences).map(s => s.length));
        if (seqLength > 0) {
            tbody.appendChild(this._buildPositionRulerRow(seqLength));
        }
        Object.keys(sequences).forEach(header => {
            tbody.appendChild(this._buildSequenceRow(header, sequences[header], conservation));
        });
        tbody.appendChild(this._buildConsensusRow(conservation));
        table.appendChild(tbody);
        return table;
    }

    async loadSequenceGrid() {
        if (!this.element) return;
        const wrapper = this.element.querySelector('#sequence-alignment-grid-wrapper');
        if (!this.currentRunId) {
            this.sequences = null;
            this._renderEmptySequenceGrid(wrapper);
            return;
        }

        wrapper.innerHTML = `
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Parsing sequence alignment...
            </div>
        `;

        try {
            const data = await fetchSequence(this.currentRunId);
            const { sequences, conservation } = data;
            this.sequences = sequences;
            this._populateConservationStructureSelect(Object.keys(sequences));

            const table = this._buildSequenceGridTable(sequences, conservation);
            wrapper.innerHTML = '';
            wrapper.appendChild(table);

            const activateCol = (cell) => {
                const colIdx = parseInt(cell.dataset.col, 10);
                if (Number.isNaN(colIdx)) return;
                this.highlightColumn(colIdx);
                const mapping = this.mapColumnToResidues(colIdx);
                if (Object.keys(mapping).length > 0) {
                    this.onHighlightResidues(mapping);
                }
            };

            wrapper.querySelectorAll('.seq-res-cell').forEach(cell => {
                cell.addEventListener('click', () => activateCol(cell));
                cell.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        activateCol(cell);
                    }
                });
            });
        } catch (err) {
            console.error("Failed to render sequence alignment viewer:", err);
            wrapper.innerHTML = `
                <div class="text-center py-8 text-error font-body-sm">
                    Failed to parse alignment FASTA data.
                </div>
            `;
        }
    }

    mapColumnToResidues(colIdx) {
        if (!this.sequences) return {};
        const mapping = {};
        const headers = Object.keys(this.sequences);
        headers.forEach((header, seqIdx) => {
            const chainId = String.fromCharCode(65 + seqIdx);
            const seq = this.sequences[header];
            if (colIdx >= 0 && colIdx < seq.length && seq[colIdx] !== '-') {
                let resi = 0;
                for (let j = 0; j <= colIdx; j++) {
                    if (seq[j] !== '-') resi++;
                }
                mapping[chainId] = [resi];
            }
        });
        return mapping;
    }

    highlightColumn(colIdx) {
        if (!this.element) return;
        this.element.querySelectorAll('.seq-res-cell').forEach(cell => {
            const active = parseInt(cell.dataset.col, 10) === colIdx;
            cell.classList.toggle('ring-2', active);
            cell.classList.toggle('ring-amber-400', active);
            cell.classList.toggle('z-10', active);
        });

        const targetCell = this.element.querySelector(`.seq-res-cell[data-col="${colIdx}"]`);
        if (targetCell) {
            targetCell.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }

    highlightColumnByResidue(chain, resi) {
        if (!this.sequences || !resi) return;
        const headers = Object.keys(this.sequences);
        const chainIdx = Math.max(0, (chain || 'A').toUpperCase().charCodeAt(0) - 65);
        const header = headers[chainIdx] || headers[0];
        const seq = this.sequences[header];
        if (!seq) return;

        let currentResi = 0;
        for (let i = 0; i < seq.length; i++) {
            if (seq[i] !== '-') {
                currentResi++;
                if (currentResi === Number(resi)) {
                    this.highlightColumn(i);
                    break;
                }
            }
        }
    }

    static _parseFasta(text) {
        const result = {};
        let current = null;
        (text || '').split(/\r?\n/).forEach(line => {
            if (line.startsWith('>')) {
                current = line.slice(1).trim();
                result[current] = '';
            } else if (current) {
                result[current] += line.trim();
            }
        });
        return result;
    }

    // Independent of loadSequenceGrid() above - reuses the same run's raw
    // sequences (gaps stripped, since Mustang's structural correspondence
    // is exactly what this alignment must NOT depend on) but submits them
    // fresh to EBI's Clustal Omega service for a real sequence-only MSA,
    // rather than reading anything Mustang already computed.
    async runClustalOmegaAlignment() {
        if (!this.currentRunId) return;
        const btn = this.element.querySelector('#clustalo-run-btn');
        const wrapper = this.element.querySelector('#clustalo-result-wrapper');

        btn.disabled = true;
        wrapper.innerHTML = `
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Submitting sequences to EBI Clustal Omega…
            </div>
        `;

        try {
            const data = await fetchSequence(this.currentRunId);
            const ungapped = Object.fromEntries(
                Object.entries(data.sequences || {}).map(([id, seq]) => [id, seq.replaceAll('-', '')])
            );

            if (Object.keys(ungapped).length < 2) {
                wrapper.innerHTML = `<div class="text-center py-8 text-secondary font-body-sm">Need at least 2 structures for a sequence alignment.</div>`;
                return;
            }

            const webhookUrl = this.element.querySelector('#clustalo-webhook-url')?.value.trim();
            const submission = webhookUrl
                ? await submitClustalOmegaJob(ungapped, webhookUrl)
                : await submitClustalOmegaJob(ungapped);
            wrapper.innerHTML = `
                <div class="text-center py-8 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Waiting on EBI Clustal Omega (this can take a couple of minutes)…
                </div>
            `;

            const job = await pollJobUntilDone(submission.job_id, { intervalMs: 5000 });
            if (job.status === 'failed') {
                wrapper.innerHTML = `<div class="text-center py-8 text-error font-body-sm">Clustal Omega alignment failed: ${escapeHtml(job.error || 'unknown error')}</div>`;
                return;
            }

            this._cachedClustalFasta = job.aligned_fasta;
            this.renderClustalOmegaResult(job.aligned_fasta);
        } catch (err) {
            console.error("Clustal Omega alignment failed:", err);
            wrapper.innerHTML = `<div class="text-center py-8 text-error font-body-sm">Failed to run sequence-only alignment: ${escapeHtml(err.message || 'unknown error')}</div>`;
        } finally {
            btn.disabled = !this.currentRunId;
        }
    }

    renderClustalOmegaResult(alignedFastaText) {
        const wrapper = this.element.querySelector('#clustalo-result-wrapper');
        const sequences = SequenceTab._parseFasta(alignedFastaText);
        const headers = Object.keys(sequences);

        if (headers.length === 0) {
            wrapper.innerHTML = `<div class="text-center py-8 text-error font-body-sm">Could not parse the returned alignment.</div>`;
            return;
        }

        const seqLen = Math.max(...headers.map(h => sequences[h].length));
        let rowsHtml = "";
        headers.forEach(header => {
            const seq = sequences[header];
            let residuesHtml = "";
            for (let i = 0; i < seqLen; i++) {
                const char = seq[i] || '-';
                const isConservedColumn = char !== '-' && headers.every(h => (sequences[h][i] || '-') === char);
                let bgColor;
                if (isConservedColumn) {
                    bgColor = "#ff4757";
                } else if (char === '-') {
                    bgColor = "#2f3542";
                } else {
                    bgColor = "transparent";
                }
                residuesHtml += `<td class="text-center font-mono border border-border-subtle" style="background-color: ${bgColor}; min-width: 22px; height: 24px; font-size: 12px; color: #fff;">${escapeHtml(char)}</td>`;
            }
            rowsHtml += `
                <tr class="border-b border-border-subtle">
                    <td class="sticky left-0 z-20 bg-surface-raised text-primary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm">${escapeHtml(header)}</td>
                    ${residuesHtml}
                </tr>
            `;
        });

        wrapper.innerHTML = `
            <table class="text-left border-collapse">
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>
        `;
    }

    _populateConservationStructureSelect(headers) {
        const select = this.element.querySelector('#conservation-structure-select');
        const previousValue = select.value;
        select.innerHTML = "";
        headers.forEach(header => {
            const opt = document.createElement('option');
            opt.value = header;
            opt.textContent = header;
            select.appendChild(opt);
        });
        select.disabled = headers.length === 0;
        if (headers.includes(previousValue)) {
            select.value = previousValue;
        }
    }

    // Independent of both loadSequenceGrid() and runClustalOmegaAlignment()
    // above - searches a real external homolog database (NCBI BLAST) for
    // just the one selected structure's sequence, rather than comparing
    // sequences already loaded in this workspace against each other.
    async runConservationSearch() {
        if (!this.currentRunId) return;
        const select = this.element.querySelector('#conservation-structure-select');
        const header = select.value;
        const btn = this.element.querySelector('#conservation-run-btn');
        const wrapper = this.element.querySelector('#conservation-result-wrapper');

        if (!header) {
            wrapper.innerHTML = `<div class="text-center py-8 text-secondary font-body-sm">No structure available to search.</div>`;
            return;
        }

        btn.disabled = true;
        wrapper.innerHTML = `
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Submitting ${escapeHtml(header)}'s sequence to NCBI BLAST…
            </div>
        `;

        try {
            const data = await fetchSequence(this.currentRunId);
            const sequence = (data.sequences?.[header] || '').replaceAll('-', '');

            if (sequence.length < 10) {
                wrapper.innerHTML = `<div class="text-center py-8 text-secondary font-body-sm">Sequence too short for a BLAST search.</div>`;
                return;
            }

            const webhookUrl = this.element.querySelector('#conservation-webhook-url')?.value.trim();
            const submission = webhookUrl
                ? await submitConservationJob(sequence, webhookUrl)
                : await submitConservationJob(sequence);
            wrapper.innerHTML = `
                <div class="text-center py-8 text-secondary font-body-sm">
                    <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                    Waiting on NCBI BLAST (real searches commonly take several minutes)…
                </div>
            `;

            const job = await pollJobUntilDone(submission.job_id, { intervalMs: 15000 });
            if (job.status === 'failed') {
                wrapper.innerHTML = `<div class="text-center py-8 text-error font-body-sm">BLAST conservation search failed: ${escapeHtml(job.error || 'unknown error')}</div>`;
                return;
            }

            this._cachedConservation = { header, profile: job.conservation_profile, numHits: job.num_hits };
            this.renderConservationResult(header, job.conservation_profile, job.num_hits);
        } catch (err) {
            console.error("Conservation search failed:", err);
            const logoBox = this.element?.querySelector('#conservation-logo-plotly');
            if (logoBox) {
                logoBox.innerHTML = '';
                logoBox.classList.add('hidden');
            }
            wrapper.innerHTML = `<div class="text-center py-8 text-error font-body-sm">Failed to run conservation search: ${escapeHtml(err.message || 'unknown error')}</div>`;
        } finally {
            btn.disabled = !this.currentRunId;
        }
    }

    renderConservationResult(header, profile, numHits) {
        const wrapper = this.element.querySelector('#conservation-result-wrapper');
        if (!profile || profile.length === 0) {
            const logoBox = this.element?.querySelector('#conservation-logo-plotly');
            if (logoBox) {
                logoBox.innerHTML = '';
                logoBox.classList.add('hidden');
            }
            wrapper.innerHTML = `<div class="text-center py-8 text-error font-body-sm">No conservation profile returned.</div>`;
            return;
        }

        let residuesHtml = "";
        profile.forEach(p => {
            const score = p.conservation;
            const char = p.most_common || '-';
            const bgColor = score == null ? "#2f3542" : `rgba(255, 71, 87, ${score.toFixed(2)})`;
            const title = score == null
                ? 'No homolog coverage at this position'
                : `Conservation: ${(score * 100).toFixed(1)}% (${p.num_homologs} homologs)`;
            residuesHtml += `<td class="text-center font-mono border border-border-subtle" style="background-color: ${bgColor}; min-width: 22px; height: 24px; font-size: 12px; color: #fff;" title="${escapeHtml(title)}">${escapeHtml(char)}</td>`;
        });

        wrapper.innerHTML = `
            <div class="font-body-sm text-[11px] text-secondary pb-2">${escapeHtml(numHits)} real homolog(s) found via NCBI BLAST</div>
            <table class="text-left border-collapse">
                <tbody>
                    <tr class="border-b border-border-subtle">
                        <td class="sticky left-0 z-20 bg-surface-raised text-primary pr-4 pl-2 font-bold font-mono border-r border-border whitespace-nowrap min-w-[120px] text-body-sm">${escapeHtml(header)}</td>
                        ${residuesHtml}
                    </tr>
                </tbody>
            </table>
        `;
        this.renderConservationLogo(profile);
    }

    // A sequence logo (per-position stacked, frequency-scaled amino-acid
    // distribution) built from the same `residue_counts` the compact table
    // above collapses to a single "most_common" glyph - shown alongside,
    // not instead of, that compact view since some users just want the
    // quick scan. Built as Plotly stacked bars (already a dependency) with
    // in-segment letter labels, rather than hand-rolled SVG/canvas glyphs -
    // there's no existing sequence-logo rendering utility in this codebase
    // to reuse.
    renderConservationLogo(profile) {
        const container = this.element.querySelector('#conservation-logo-plotly');
        if (!container || typeof Plotly === 'undefined') return;

        const positions = profile.map(p => p.position);
        const allResidues = new Set();
        profile.forEach(p => Object.keys(p.residue_counts || {}).forEach(aa => allResidues.add(aa)));

        if (allResidues.size === 0) {
            container.classList.add('hidden');
            container.innerHTML = "";
            return;
        }

        const traces = Array.from(allResidues).sort((a, b) => a.localeCompare(b)).map(aa => {
            const y = profile.map(p => {
                const total = p.num_homologs || 0;
                return total > 0 ? (p.residue_counts?.[aa] || 0) / total : 0;
            });
            const text = y.map(v => (v > 0.08 ? aa : ''));
            return {
                x: positions,
                y,
                name: aa,
                type: 'bar',
                marker: { color: colorForResidue(aa) },
                text,
                textposition: 'inside',
                insidetextfont: { color: '#100E0B', size: 10 },
                hovertemplate: `${aa}: %{y:.0%}<extra></extra>`,
            };
        });

        const layout = {
            barmode: 'stack',
            height: 160,
            margin: { l: 40, r: 10, t: 10, b: 30 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" },
            showlegend: false,
            xaxis: { title: 'Position', tickmode: 'linear', dtick: Math.max(1, Math.round(positions.length / 30)) },
            yaxis: { title: 'Frequency', range: [0, 1], tickformat: '.0%' },
        };

        container.classList.remove('hidden');
        Plotly.newPlot(container, traces, layout, { responsive: true, displayModeBar: false });
    }
}
