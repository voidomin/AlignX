import { fetchAnnotations, fetchContactMap, fetchDifferenceDistance, fetchMutationImpact, resolveVariantImpact, fetchVariantLandscape, fetchClinicalLandscape, fetchGtexExpression, fetchLiterature, fetchStrucmotifSearch, fetchPae, fetchFlexibility, submitDdgStabilityJob, submitInterproscanJob, pollJobUntilDone } from '../api';
import { renderDomainList, renderGoTermList, renderFeatureList, renderCatalyticSiteList, renderFunctionSummary } from '../utils/annotationRenderers';
import { renderVariantLandscapeInto, renderClinicalLandscapeInto } from '../utils/pharmacologyRenderers';
import { renderGtexExpressionInto, renderLiteratureInto, renderStrucmotifMatchesInto } from '../utils/intelligenceRenderers';
import { createInsightIconSvg } from '../utils/insightIcons';
import { wireArrowKeyNavigation } from '../utils/tabKeyboardNav';
import { escapeHtml } from '../escapeHtml';
import { renderRosettaTooltip } from '../utils/rosettaStone';
import { getExperienceMode, onExperienceModeChange } from '../utils/experienceMode';

// Renders one insight string's markdown-lite **bold** segments as real
// <strong> DOM nodes, built via createElement/createTextNode rather than
// any HTML-string sink (innerHTML/insertAdjacentHTML) - this is what
// makes it safe against injection regardless of what the string
// contains, not reliant on a string-escaping step a static analyzer
// can't verify survives a subsequent regex-based HTML reconstruction.
function appendMarkdownLiteBold(parent, text) {
    const parts = String(text ?? '').split(/\*\*(.+?)\*\*/g);
    parts.forEach((part, i) => {
        if (part === '') return;
        if (i % 2 === 1) {
            const strong = document.createElement('strong');
            strong.textContent = part;
            parent.appendChild(strong);
        } else {
            parent.appendChild(document.createTextNode(part));
        }
    });
}

// insights.py leads each insight with a "[[icon_name]] " marker (a real
// Material Symbols icon name, matching the icon font already used
// everywhere else in this app's UI) instead of an emoji character -
// this pulls that marker off and returns the icon name plus the
// remaining display text, or null for the icon if a string has no
// marker at all (so a malformed/legacy string still renders as plain
// text rather than breaking).
const INSIGHT_ICON_PATTERN = /^\[\[([a-z0-9_]+)\]\]\s*/;
function splitInsightIcon(text) {
    const match = INSIGHT_ICON_PATTERN.exec(String(text ?? ''));
    if (!match) return { icon: null, text: text ?? '' };
    return { icon: match[1], text: text.slice(match[0].length) };
}

// The Annotations sub-tab stacks ~12 real data blocks for a well-annotated
// protein (function summary, domains, GO terms, PTM sites, ...) with no
// navigation between them - wraps each in its own <details>/<summary>
// (matching the pattern already used by the color-scheme picker and
// toolbar popovers elsewhere in this app) so the two most broadly useful
// blocks can default open while the denser/narrower ones stay collapsed
// until asked for. Returns '' when the block itself has nothing to show,
// same as the block-rendering functions this wraps.
function wrapAnnotationBlock(label, html, open = false) {
    if (!html) return '';
    return `
        <details ${open ? 'open' : ''} class="group border-b border-border-subtle">
            <summary class="flex items-center gap-1.5 py-2 cursor-pointer select-none font-label-sm text-label-sm text-secondary uppercase tracking-wider list-none [&::-webkit-details-marker]:hidden">
                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                ${escapeHtml(label)}
            </summary>
            <div class="pb-2 pl-1">${html}</div>
        </details>
    `;
}

const SUB_TABS = [
    { key: 'quality', label: 'Quality', tooltip: 'Backbone geometry (Ramachandran) & overall fold similarity (TM-score)' },
    { key: 'rmsf', label: 'RMSF', tooltip: 'Per-residue structural fluctuation across aligned positions' },
    { key: 'rmsd', label: 'RMSD Matrix', tooltip: 'Pairwise 3D structural distance heatmap across all structures' },
    { key: 'phylo', label: 'Phylogeny', tooltip: 'Hierarchical structural similarity tree (dendrogram)' },
    { key: 'insights', label: 'Insights', tooltip: 'Automated plain-English biochemical takeaways' },
    { key: 'annotations', label: 'Annotations', tooltip: 'Protein domains, Gene Ontology (GO) terms & catalytic sites' },
];

// Mirrors annotation_aggregator.py's PTM_FEATURE_TYPES exactly - which of
// the UniProt feature types this app already fetches specifically mean
// "a residue was chemically modified after translation," used to split
// one combined feature list into a distinct "PTM sites" section.
const PTM_FEATURE_TYPES = new Set(['Modified residue', 'Disulfide bond', 'Glycosylation', 'Lipidation', 'Cross-link']);

export class AnalyticsTab {
    element = null;
    currentRunId = null;
    heatmapFig = null;
    treeFig = null;
    ramachandranStats = null;
    secondaryStructureStats = null;
    tmScoreMatrix = null;
    rmsfValues = [];
    insights = [];
    qualityMetrics = null;
    activeSubTab = 'quality';
    viewMode = 'simple';
    // One entry per structure in the workspace: { pdbId, chain }. chain is
    // only needed for plain PDB IDs (a real SIFTS lookup); AlphaFold/SWISS-
    // MODEL IDs resolve their UniProt accession from the ID string alone.
    // Annotations work from this list alone (fetchAnnotations takes no
    // run_id at all) - unlike Quality/RMSF/RMSD/Phylogeny/Insights below,
    // which are genuinely N>=2-only and stay gated on a real currentRunId.
    structures = [];
    annotationsCache = {};
    // Keyed on the structure list's own identity (pdbIds joined), not
    // runId - two single-structure workspaces both have runId===null, so
    // keying on runId alone couldn't tell "already loaded for THIS
    // structure" apart from "already loaded for a different one".
    annotationsLoadedForKey = null;
    annotationsLoading = false;
    _annotationsToken = 0;
    interproscanCache = {};
    variantLandscapeCache = {};
    clinicalLandscapeCache = {};
    gtexExpressionCache = {};
    literatureCache = {};
    _mutationBusy = false;
    _ddgBusy = false;

    constructor(props = {}) {
        this.onHighlightResidues = props.onHighlightResidues || (() => {});
        this.onHighlightAuthorResidues = props.onHighlightAuthorResidues || null;
        this.onColorSchemeRequest = props.onColorSchemeRequest || null;
        this.onDrawResiduePair = props.onDrawResiduePair || null;
        this.onSoloStructurePair = props.onSoloStructurePair || null;
        this.onPreviewHit = props.onPreviewHit || null;
        this.onAddHit = props.onAddHit || null;
        this.onGoToWorkspace = props.onGoToWorkspace || (() => {});
        this._unsubscribeMode = onExperienceModeChange(() => {
            this._syncBiotechModeVisibility();
        });
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-analytics-container";

        div.innerHTML = `
            <header class="section-head flex flex-wrap justify-between items-center gap-4">
                <div>
                    <span class="eyebrow">Fig. — Structural Analytics</span>
                    <h2 class="section-title">Quality, fluctuation &amp; phylogeny</h2>
                </div>
                <div id="analytics-viewmode-toggle" class="flex items-center gap-1 bg-surface-raised border border-border p-1 rounded-md shrink-0">
                    <button id="viewmode-btn-simple" data-mode="simple" aria-pressed="${this.viewMode === 'simple'}" class="px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${this.viewMode === 'simple' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'}" title="Simple Overview: collapses optional Deep Dive panels so summaries and primary charts stay prominent">Simple Overview</button>
                    <button id="viewmode-btn-deep" data-mode="deep" aria-pressed="${this.viewMode === 'deep'}" class="px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${this.viewMode === 'deep' ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'}" title="Deep Dive: expands PAE, flexibility, contact map, difference-distance, and mutation analysis panels">Deep Dive</button>
                </div>
            </header>` + `
            <div class="section-body flex flex-col gap-6">
                <div id="analytics-verdict-banner" class="hidden flex-col gap-2 p-4 rounded-lg bg-surface-raised border border-border-subtle"></div>

                <!-- Sub-tab strip -->
                <div id="analytics-subtab-strip" role="tablist" class="flex flex-wrap gap-1 border border-border rounded-md p-1 shrink-0">
                    ${SUB_TABS.map(t => `
                        <button data-subtab="${t.key}" id="analytics-subtab-tab-${t.key}" role="tab" aria-controls="analytics-subtab-panel-${t.key}" title="${t.tooltip}" class="analytics-subtab-btn flex-1 min-w-[84px] py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors" aria-selected="${t.key === 'quality'}" tabindex="${t.key === 'quality' ? '0' : '-1'}">${t.label}</button>
                    `).join('')}
                </div>

                <!-- Ramachandran / Quality Report -->
                <div data-panel="quality" class="flex flex-col gap-4 shrink-0">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div class="stat-row stat-primary">
                            <span class="stat-key">${renderRosettaTooltip('ramachandran', 'Ramachandran score')}</span>
                            <span id="ramachandran-score" class="stat-value">--</span>
                        </div>
                        <div class="stat-row">
                            <span class="stat-key">Outlier residues</span>
                            <span id="ramachandran-outliers" class="stat-value">--</span>
                        </div>
                    </div>
                    <div id="ramachandran-outliers-list-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">Top outliers</span>
                        <div id="ramachandran-outliers-list" class="flex flex-wrap gap-1.5">
                            <!-- Outlier chips -->
                        </div>
                    </div>
                    <div id="quality-metrics-table-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">${renderRosettaTooltip('tmScore', 'Alignment quality (TM-score / GDT-TS)')}</span>
                        <table class="w-full font-body-sm text-body-sm">
                            <thead>
                                <tr class="text-secondary text-left border-b border-border-subtle">
                                    <th class="font-normal py-1">Structure</th>
                                    <th class="font-normal py-1">TM-score</th>
                                    <th class="font-normal py-1">GDT-TS</th>
                                </tr>
                            </thead>
                            <tbody id="quality-metrics-table-body"></tbody>
                        </table>
                    </div>
                    <div id="secondary-structure-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">Secondary structure (backbone-torsion approximation, not DSSP)</span>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div class="stat-row"><span class="stat-key">Helix</span><span id="ss-helix-percent" class="stat-value">--</span></div>
                            <div class="stat-row"><span class="stat-key">Sheet</span><span id="ss-sheet-percent" class="stat-value">--</span></div>
                            <div class="stat-row"><span class="stat-key">Coil</span><span id="ss-coil-percent" class="stat-value">--</span></div>
                        </div>
                    </div>
                    <div id="pairwise-tm-score-card" class="flex flex-col gap-2 hidden border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">${renderRosettaTooltip('tmScore', 'Pairwise TM-score')}</span>
                        <table class="w-full font-body-sm text-body-sm">
                            <thead>
                                <tr class="text-secondary text-left border-b border-border-subtle">
                                    <th class="font-normal py-1">Pair</th>
                                    <th class="font-normal py-1">TM-score</th>
                                </tr>
                            </thead>
                            <tbody id="pairwise-tm-score-table-body"></tbody>
                        </table>
                    </div>
                    <details id="analytics-pae-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Predicted aligned error (AlphaFold structures only - AlphaFold's own confidence in each residue pair's relative position, lower is better)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="pae-pdb-select" aria-label="Structure for PAE view" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="pae-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="pae-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select an AlphaFold structure and load to view its per-residue-pair confidence.
                                </div>
                            </div>
                        </div>
                    </details>
                    <details id="analytics-flexibility-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Predicted flexibility (Gaussian Network Model - a computational prediction from geometry alone, not a measurement)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="flexibility-pdb-select" aria-label="Structure for predicted flexibility view" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="flexibility-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="flexibility-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select a structure and load to view its predicted per-residue flexibility.
                                </div>
                            </div>
                        </div>
                    </details>
                </div>

                <!-- Residue Fluctuation (Plotly Line Chart) -->
                <div data-panel="rmsf" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px]">
                    <div id="rmsf-plotly-chart" class="w-full h-[280px]">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display interactive RMSF chart.
                        </div>
                    </div>
                </div>

                <!-- Pairwise RMSD Matrix (Plotly Heatmap) -->
                <div data-panel="rmsd" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px] flex flex-col gap-4">
                    <div id="rmsd-plotly-heatmap" class="w-full h-[280px]">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display interactive heatmap.
                        </div>
                    </div>

                    <details id="analytics-contact-map-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Contact map (CA-CA, 8&Aring; default)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="contact-map-pdb-select" aria-label="Structure for contact map" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="contact-map-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="contact-map-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select a structure and load to view its contact map.
                                </div>
                            </div>
                        </div>
                    </details>

                    <details id="analytics-diff-distance-disclosure" data-deep-dive-section class="group border-t border-border-subtle pt-4">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-sm text-label-sm text-secondary group-hover:text-primary uppercase">
                                <span class="material-symbols-outlined text-[15px] transition-transform group-open:rotate-90">chevron_right</span>
                                Difference-distance matrix
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2 pt-3 pl-5">
                            <div class="flex gap-2 items-center">
                                <select id="diff-distance-pdb-a-select" aria-label="First structure to compare distances between" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <select id="diff-distance-pdb-b-select" aria-label="Second structure to compare distances between" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                    <option value="">Select a structure</option>
                                </select>
                                <button id="diff-distance-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Load</button>
                            </div>
                            <div id="diff-distance-plotly" class="w-full min-h-[36px]">
                                <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                    Select two structures and load to view their difference-distance matrix.
                                </div>
                            </div>
                        </div>
                    </details>
                </div>

                <!-- Phylogenetic Tree (Plotly Dendrogram) -->
                <div data-panel="phylo" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px]">
                    <div id="phylo-plotly-tree" class="w-full h-[280px]">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display interactive dendrogram.
                        </div>
                    </div>
                </div>

                <!-- Automated Insights (plain-language summary bullets) -->
                <div data-panel="insights" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px] flex flex-col gap-4">
                    <ul id="analytics-insights-list" class="flex flex-col gap-2"></ul>
                    <div id="analytics-insights-empty" class="flex items-center justify-center h-full text-secondary font-body-sm">
                        Run alignment to display automated insights.
                    </div>

                    <div class="flex flex-col gap-2 border-t border-border-subtle pt-4">
                        <span class="font-label-sm text-label-sm text-secondary uppercase">Describe the difference between two structures</span>
                        <div class="flex gap-2 items-center">
                            <select id="diff-narrative-pdb-a-select" aria-label="First structure for narrative diff" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                <option value="">Select a structure</option>
                            </select>
                            <select id="diff-narrative-pdb-b-select" aria-label="Second structure for narrative diff" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm">
                                <option value="">Select a structure</option>
                            </select>
                            <button id="diff-narrative-load-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm" disabled>Describe</button>
                        </div>
                        <p id="diff-narrative-text" class="font-body-sm text-body-sm text-secondary">
                            Select two structures above to get a plain-English summary of how they differ.
                        </p>
                    </div>
                </div>

                <!-- Functional Annotation (InterPro domains / GO terms / Reactome pathways) -->
                <div data-panel="annotations" class="border border-border rounded-lg p-4 shrink-0 min-h-[320px] flex flex-col gap-4">
                    <div class="flex items-center justify-between">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Functional annotation</span>
                        <select id="annotations-structure-select" aria-label="Structure to show functional annotation for" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono max-w-[160px]"></select>
                    </div>
                    <div id="annotations-content" class="flex flex-col gap-3">
                        <div class="flex items-center justify-center h-full text-secondary font-body-sm">
                            Run alignment to display functional annotation.
                        </div>
                    </div>
                    <div id="annotations-shared-section" class="hidden flex-col gap-3 pt-3 border-t border-border-subtle">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Shared across all structures</span>
                        <div id="annotations-shared-content"></div>
                    </div>

                    <details id="analytics-mutation-disclosure" data-deep-dive-section class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Map a mutation
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Deep Dive</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <span class="font-body-sm text-body-sm text-secondary">Resolve a clinical variant ID (<span class="font-mono text-primary">rs334</span>, <span class="font-mono text-primary">p.Glu6Val</span>, <span class="font-mono text-primary">E6V</span>) or enter a structure residue &amp; mutant amino acid directly:</span>
                            <div class="flex items-end gap-2 flex-wrap pb-2 border-b border-border-subtle">
                                <label class="flex flex-col gap-1 flex-1 min-w-[180px] max-w-[280px]">
                                    <span class="font-label-sm text-label-sm text-secondary">Clinical Variant / rsID / HGVS</span>
                                    <input id="mutation-smart-query-input" type="text" placeholder="e.g. rs334, p.Glu6Val, E6V" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono" />
                                </label>
                                <button id="mutation-smart-resolve-btn" type="button" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Resolve Variant</button>
                            </div>
                            <div class="flex items-end gap-2 flex-wrap">
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Residue #</span>
                                    <input id="mutation-resi-input" type="number" min="1" class="w-24 bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono" />
                                </label>
                                <label class="flex flex-col gap-1">
                                    <span class="font-label-sm text-label-sm text-secondary">Mutant residue</span>
                                    <input id="mutation-mutant-input" type="text" maxlength="1" class="w-16 bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono uppercase" />
                                </label>
                                <button id="mutation-map-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Map</button>
                                <button id="mutation-ddg-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Predict stability impact</button>
                            </div>
                            <div id="mutation-impact-result" class="font-body-sm text-body-sm text-secondary flex flex-col gap-1"></div>
                            <div id="mutation-ddg-result" class="font-body-sm text-body-sm text-secondary flex flex-col gap-1"></div>
                        </div>
                    </details>

                    <details id="analytics-variant-landscape-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Clinical variant hotspot map (ClinVar)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Biotech</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <span class="font-body-sm text-body-sm text-secondary">Aggregates all documented human Pathogenic, VUS, and Benign variants across the selected protein and projects them onto 3D coordinates.</span>
                                <button id="variant-landscape-load-btn" type="button" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm shrink-0">Load Hotspot Map</button>
                            </div>
                            <div id="variant-landscape-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>

                    <details id="analytics-clinical-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Therapeutic drugs &amp; clinical trials
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Biotech</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <span class="font-body-sm text-body-sm text-secondary">Queries Open Targets v4 clinical candidates, openFDA drug labels, and active ClinicalTrials.gov studies for this target.</span>
                                <button id="clinical-landscape-load-btn" type="button" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm shrink-0">Load Clinical Data</button>
                            </div>
                            <div id="clinical-landscape-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>

                    <details id="analytics-gtex-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                54-tissue baseline expression (GTEx v10)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Genomics</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <span class="font-body-sm text-body-sm text-secondary">Quantitative median mRNA expression (TPM) across 54 healthy adult human tissues from GTEx Portal API V2.</span>
                                <button id="gtex-expression-load-btn" type="button" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm shrink-0">Load Tissue TPM</button>
                            </div>
                            <div id="gtex-expression-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>

                    <details id="analytics-strucmotif-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                3D active-site motif search (RCSB StrucMotif)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">3D Motif</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <span class="font-body-sm text-body-sm text-secondary">Discover unrelated PDB structures sharing the exact 3D sidechain geometry of 2–10 catalytic or pocket residues (e.g. Ser-His-Asp triad <span class="font-mono text-primary">57, 102, 195</span>):</span>
                            <div class="flex items-end gap-2 flex-wrap">
                                <label class="flex flex-col gap-1 flex-1 min-w-[180px] max-w-[260px]">
                                    <span class="font-label-sm text-label-sm text-secondary">Author Residue Numbers</span>
                                    <input id="strucmotif-residues-input" type="text" placeholder="e.g. 57, 102, 195" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-mono" />
                                </label>
                                <button id="strucmotif-autofill-btn" type="button" class="btn-secondary px-2.5 py-1.5 rounded-md font-label-sm text-label-sm" title="Auto-fill from M-CSA catalytic residues if available">Use Catalytic Sites</button>
                                <button id="strucmotif-search-btn" type="button" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Search 3D Motif</button>
                            </div>
                            <div id="strucmotif-results-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>

                    <details id="analytics-literature-disclosure" data-deep-dive-section data-biotech-panel class="group pt-3 border-t border-border-subtle">
                        <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                            <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                                <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                                Scientific literature &amp; preprints (Europe PMC)
                            </span>
                            <span class="px-1.5 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-muted shrink-0">Literature</span>
                        </summary>
                        <div class="flex flex-col gap-2.5 pt-3 pl-5">
                            <div class="flex items-end gap-2 flex-wrap">
                                <label class="flex flex-col gap-1 flex-1 min-w-[180px] max-w-[280px]">
                                    <span class="font-label-sm text-label-sm text-secondary">Optional Topic / Ligand / Mutation Filter</span>
                                    <input id="literature-topic-input" type="text" placeholder="e.g. resistance, inhibitor, E6V" class="bg-surface-raised border border-border rounded-md text-body-sm text-primary py-1.5 px-3 focus:outline-none focus:border-accent font-body-sm" />
                                </label>
                                <button id="literature-search-btn" type="button" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md">Find Papers</button>
                            </div>
                            <div id="literature-results-content" class="flex flex-col gap-2 font-body-sm text-body-sm text-secondary"></div>
                        </div>
                    </details>
                </div>
            </div>
        `;

        this.element = div;
        this.setupViewModeToggle();
        this.setupSubTabs();
        this.setupAnnotationsPicker();
        this.setupContactMapControls();
        this.setupPaeControls();
        this.setupFlexibilityControls();
        this.setupDiffNarrativeControls();
        this.setupDisclosureResizeListeners();
        this.syncDeepDiveSections();
        this._syncBiotechModeVisibility();
        this.renderVisuals();
        return div;
    }

    _syncBiotechModeVisibility() {
        if (!this.element) return;
        const hideBiotech = getExperienceMode() === 'explorer';
        this.element.querySelectorAll('[data-biotech-panel]').forEach(el => {
            el.classList.toggle('hidden', hideBiotech);
        });
    }

    setupDisclosureResizeListeners() {
        if (!this.element) return;
        const chartIdsByDetails = {
            'analytics-pae-disclosure': 'pae-plotly',
            'analytics-flexibility-disclosure': 'flexibility-plotly',
            'analytics-contact-map-disclosure': 'contact-map-plotly',
            'analytics-diff-distance-disclosure': 'diff-distance-plotly',
        };
        Object.entries(chartIdsByDetails).forEach(([detailsId, chartId]) => {
            const details = this.element.querySelector(`#${detailsId}`);
            details?.addEventListener('toggle', () => {
                if (!details.open || typeof Plotly === 'undefined') return;
                const chartDiv = this.element?.querySelector(`#${chartId}`);
                if (chartDiv?.data) Plotly.Plots.resize(chartDiv);
            });
        });
    }

    syncDeepDiveSections() {
        const isDeep = this.viewMode === 'deep';
        this.element?.querySelectorAll('details[data-deep-dive-section]').forEach(detailsEl => {
            detailsEl.open = isDeep;
        });
    }

    setupViewModeToggle() {
        const simpleBtn = this.element.querySelector('#viewmode-btn-simple');
        const deepBtn = this.element.querySelector('#viewmode-btn-deep');
        simpleBtn?.addEventListener('click', () => this.setViewMode('simple'));
        deepBtn?.addEventListener('click', () => this.setViewMode('deep'));
    }

    _updateViewModeButtonUI(btn, isActive) {
        if (!btn) return;
        btn.setAttribute('aria-pressed', String(isActive));
        btn.className = `px-3 py-1 rounded-md font-label-sm text-label-sm transition-colors ${
            isActive ? 'bg-surface text-primary shadow-xs font-semibold' : 'text-secondary hover:text-primary'
        }`;
    }

    setViewMode(mode) {
        this.viewMode = mode;
        this._updateViewModeButtonUI(this.element?.querySelector('#viewmode-btn-simple'), mode === 'simple');
        this._updateViewModeButtonUI(this.element?.querySelector('#viewmode-btn-deep'), mode === 'deep');
        this.syncDeepDiveSections();
    }

    setupDiffNarrativeControls() {
        this.element.querySelector('#diff-narrative-load-btn').addEventListener('click', () => this.describeStructureDiff());
        ['#diff-narrative-pdb-a-select', '#diff-narrative-pdb-b-select'].forEach(sel => {
            this.element.querySelector(sel).addEventListener('change', () => {
                this.updateDiffNarrativeButtonState();
            });
        });
    }

    updateDiffNarrativeButtonState() {
        if (!this.element) return;
        const a = this.element.querySelector('#diff-narrative-pdb-a-select')?.value;
        const b = this.element.querySelector('#diff-narrative-pdb-b-select')?.value;
        const btn = this.element.querySelector('#diff-narrative-load-btn');
        if (btn) btn.disabled = !this.currentRunId || !a || !b || a === b;
    }

    setupContactMapControls() {
        this.element.querySelector('#contact-map-load-btn').addEventListener('click', () => { void this.loadContactMap(); });
        this.element.querySelector('#diff-distance-load-btn').addEventListener('click', () => { void this.loadDifferenceDistance(); });
        ['#contact-map-pdb-select', '#diff-distance-pdb-a-select', '#diff-distance-pdb-b-select'].forEach(sel => {
            this.element.querySelector(sel).addEventListener('change', () => this.updateContactMapButtonStates());
        });
    }

    setupPaeControls() {
        this.element.querySelector('#pae-load-btn').addEventListener('click', () => { void this.loadPae(); });
        this.element.querySelector('#pae-pdb-select').addEventListener('change', (e) => {
            this.element.querySelector('#pae-load-btn').disabled = !e.target.value;
        });
    }

    setupFlexibilityControls() {
        this.element.querySelector('#flexibility-load-btn').addEventListener('click', () => { void this.loadFlexibility(); });
        this.element.querySelector('#flexibility-pdb-select').addEventListener('change', (e) => {
            this.element.querySelector('#flexibility-load-btn').disabled = !e.target.value;
        });
    }

    setupSubTabs() {
        this.element.querySelectorAll('.analytics-subtab-btn').forEach(btn => {
            btn.addEventListener('click', () => this.switchSubTab(btn.dataset.subtab));
        });
        // Panels are co-located with their tabs in this component (unlike
        // TopBar's tabs, which swap in entirely different components
        // elsewhere in the DOM), so a real role="tabpanel"/aria-labelledby
        // pairing is possible here.
        SUB_TABS.forEach(t => {
            const panel = this.element.querySelector(`[data-panel="${t.key}"]`);
            if (panel) {
                panel.id = `analytics-subtab-panel-${t.key}`;
                panel.setAttribute('role', 'tabpanel');
                panel.setAttribute('aria-labelledby', `analytics-subtab-tab-${t.key}`);
            }
        });
        wireArrowKeyNavigation(this.element.querySelector('#analytics-subtab-strip'), '.analytics-subtab-btn', (btn) => this.switchSubTab(btn.dataset.subtab));
        this.updateSubTabView();
    }

    setupAnnotationsPicker() {
        const select = this.element.querySelector('#annotations-structure-select');
        select.addEventListener('change', () => {
            this.renderAnnotationsPanel();
            this._refreshCachedBiotechPanels();
        });
        this.element.querySelector('#mutation-map-btn').addEventListener('click', () => { void this.loadMutationImpact(); });
        this.element.querySelector('#mutation-ddg-btn').addEventListener('click', () => { void this.loadDdgStability(); });
        const smartBtn = this.element.querySelector('#mutation-smart-resolve-btn');
        const smartInput = this.element.querySelector('#mutation-smart-query-input');
        smartBtn?.addEventListener('click', () => { void this.loadSmartVariantImpact(); });
        smartInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                void this.loadSmartVariantImpact();
            }
        });
        this.element.querySelector('#variant-landscape-load-btn')?.addEventListener('click', () => { void this.loadVariantLandscape(); });
        this.element.querySelector('#clinical-landscape-load-btn')?.addEventListener('click', () => { void this.loadClinicalLandscape(); });
        this.element.querySelector('#gtex-expression-load-btn')?.addEventListener('click', () => { void this.loadGtexExpression(); });
        this.element.querySelector('#strucmotif-autofill-btn')?.addEventListener('click', () => this.autofillCatalyticMotif());
        this.element.querySelector('#strucmotif-search-btn')?.addEventListener('click', () => { void this.loadStrucmotifSearch(); });
        this.element.querySelector('#literature-search-btn')?.addEventListener('click', () => { void this.loadContextualLiterature(); });
    }

    switchSubTab(key) {
        this.activeSubTab = key;
        this.updateSubTabView();

        // Plotly may not auto-detect a container going from hidden -> visible;
        // resize defensively so the chart in the panel just shown renders correctly.
        const chartIdByPanel = { rmsf: 'rmsf-plotly-chart', rmsd: 'rmsd-plotly-heatmap', phylo: 'phylo-plotly-tree' };
        const chartId = chartIdByPanel[key];
        if (chartId && typeof Plotly !== 'undefined') {
            const chartDiv = this.element.querySelector(`#${chartId}`);
            if (chartDiv?.data) {
                Plotly.Plots.resize(chartDiv);
            }
        }

        // Annotation lookups are real network calls (InterPro/QuickGO/
        // Reactome/SIFTS) - fetched lazily on first visit to this sub-tab,
        // not for every run whether or not anyone looks, and only once per
        // structure set (annotationsLoadedForKey guards a re-fetch on every
        // click). Available whenever there's at least one structure, not
        // just after a completed alignment - fetchAnnotations needs no run.
        if (key === 'annotations' && this.structures.length > 0 && this.annotationsLoadedForKey !== this._structuresKey()) {
            void this.loadAllAnnotations();
        }
    }

    updateSubTabView() {
        this.element.querySelectorAll('.analytics-subtab-btn').forEach(btn => {
            const isActive = btn.dataset.subtab === this.activeSubTab;
            btn.className = `analytics-subtab-btn flex-1 min-w-[84px] py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors ${isActive ? 'bg-accent-muted text-accent' : 'text-secondary hover:text-primary'}`;
            btn.setAttribute('aria-selected', String(isActive));
            btn.tabIndex = isActive ? 0 : -1;
        });
        this.element.querySelectorAll('[data-panel]').forEach(panel => {
            panel.classList.toggle('hidden', panel.dataset.panel !== this.activeSubTab);
        });
    }

    // `figures` bundles { heatmap, tree } (previously two positional params)
    // and `structures` is an array of { pdbId, chain } pairs the caller
    // builds from its own selectedPDBs/chainSelections state (previously
    // two more positional params) - both consolidations exist purely to
    // keep this under SonarCloud's max-7-parameter threshold (S107), not
    // for any behavioral reason.
    _structuresKey(structures = this.structures) {
        return (structures || []).map(s => `${s.pdbId}:${s.chain || ''}`).join('|');
    }

    _resetDeepDivePanels() {
        if (!this.element) return;
        const resetMsg = (sel, text) => {
            const el = this.element.querySelector(sel);
            if (!el) return;
            el.className = 'w-full min-h-[36px]';
            el.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">${escapeHtml(text)}</div>`;
        };
        resetMsg('#pae-plotly', 'Select an AlphaFold structure and load to view its per-residue-pair confidence.');
        resetMsg('#flexibility-plotly', 'Select a structure and load to view its predicted per-residue flexibility.');
        resetMsg('#contact-map-plotly', 'Select a structure and load to view its contact map.');
        resetMsg('#diff-distance-plotly', 'Select two structures and load to view their difference-distance matrix.');
        const narrativeEl = this.element.querySelector('#diff-narrative-text');
        if (narrativeEl) {
            narrativeEl.textContent = 'Select two structures above to get a plain-English summary of how they differ.';
        }
        const mutImpact = this.element.querySelector('#mutation-impact-result');
        if (mutImpact) mutImpact.innerHTML = '';
        const mutDdg = this.element.querySelector('#mutation-ddg-result');
        if (mutDdg) mutDdg.innerHTML = '';
        const varContent = this.element.querySelector('#variant-landscape-content');
        if (varContent) varContent.innerHTML = '';
        const clinContent = this.element.querySelector('#clinical-landscape-content');
        if (clinContent) clinContent.innerHTML = '';
        const gtexContent = this.element.querySelector('#gtex-expression-content');
        if (gtexContent) gtexContent.innerHTML = '';
        const motifContent = this.element.querySelector('#strucmotif-results-content');
        if (motifContent) motifContent.innerHTML = '';
        const litContent = this.element.querySelector('#literature-results-content');
        if (litContent) litContent.innerHTML = '';
    }

    updateResults(runId, figures, structuralStats, rmsfValues, insights, qualityMetrics, structures) {
        const newStructures = structures || [];
        const newKey = this._structuresKey(newStructures);
        const structuresChanged = newKey !== this._structuresKey();
        const runChanged = (runId || null) !== (this.currentRunId || null);
        if (structuresChanged) {
            this.annotationsCache = {};
            this.annotationsLoadedForKey = null;
            this.interproscanCache = {};
            this.variantLandscapeCache = {};
            this.clinicalLandscapeCache = {};
            this.gtexExpressionCache = {};
            this.literatureCache = {};
            this.annotationsLoading = false;
            this._annotationsToken += 1;
        }
        this.currentRunId = runId;
        this.heatmapFig = figures?.heatmap ?? null;
        this.treeFig = figures?.tree ?? null;
        this.ramachandranStats = structuralStats?.ramachandran ?? null;
        this.secondaryStructureStats = structuralStats?.secondaryStructure ?? null;
        this.tmScoreMatrix = structuralStats?.tmScoreMatrix ?? null;
        this.rmsfValues = rmsfValues || [];
        this.insights = insights || [];
        this.qualityMetrics = qualityMetrics || null;
        this.structures = newStructures;
        if (structuresChanged || runChanged) {
            this._resetDeepDivePanels();
        }
        this.renderVisuals();
    }

    async loadAllAnnotations() {
        if (!this.element || this.structures.length === 0) return;
        const keyAtStart = this._structuresKey();
        if (this.annotationsLoading && this.annotationsLoadedForKey === keyAtStart) return;

        const token = ++this._annotationsToken;
        this.annotationsLoading = true;
        this.renderAnnotationsPanel();

        try {
            const results = await Promise.all(
                this.structures.map(async ({ pdbId, chain }) => {
                    try {
                        const data = await fetchAnnotations(pdbId, chain);
                        return [pdbId, data.annotation];
                    } catch (err) {
                        console.error(`Failed to load annotation for ${pdbId}:`, err);
                        return [pdbId, null];
                    }
                })
            );

            if (token !== this._annotationsToken || keyAtStart !== this._structuresKey()) return;

            this.annotationsCache = Object.fromEntries(results);
            this.annotationsLoadedForKey = keyAtStart;
            this.populateAnnotationsPicker();
        } finally {
            if (token === this._annotationsToken) {
                this.annotationsLoading = false;
                this.renderAnnotationsPanel();
            }
        }
    }

    populateAnnotationsPicker() {
        const select = this.element.querySelector('#annotations-structure-select');
        const previousValue = select.value;
        select.innerHTML = "";
        this.structures.forEach(({ pdbId }) => {
            const opt = document.createElement('option');
            opt.value = pdbId;
            opt.textContent = pdbId;
            select.appendChild(opt);
        });
        if (this.structures.some(s => s.pdbId === previousValue)) {
            select.value = previousValue;
        }
    }

    renderAnnotationsPanel() {
        if (!this.element) return;
        const content = this.element.querySelector('#annotations-content');
        const sharedSection = this.element.querySelector('#annotations-shared-section');
        const sharedContent = this.element.querySelector('#annotations-shared-content');

        if (this.structures.length === 0) {
            content.innerHTML = "";
            const empty = document.createElement('div');
            empty.className = "flex flex-col items-center justify-center gap-2 h-full text-secondary font-body-sm";
            const text = document.createElement('span');
            text.textContent = "Add a structure in the Workspace tab to display functional annotation.";
            empty.appendChild(text);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = "font-label-sm text-label-sm text-accent hover:underline";
            btn.textContent = 'Go to Workspace';
            btn.addEventListener('click', () => this.onGoToWorkspace());
            empty.appendChild(btn);
            content.appendChild(empty);
            sharedSection.classList.add('hidden');
            sharedSection.classList.remove('flex');
            return;
        }
        if (this.annotationsLoading) {
            content.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm"><span class="animate-spin material-symbols-outlined text-[18px]">sync</span> Resolving functional annotation…</div>`;
            sharedSection.classList.add('hidden');
            sharedSection.classList.remove('flex');
            return;
        }

        const select = this.element.querySelector('#annotations-structure-select');
        const selectedPdbId = select.value || this.structures[0]?.pdbId;
        const annotation = this.annotationsCache[selectedPdbId];

        if (!annotation) {
            content.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Switch to this tab to load functional annotation.</div>`;
        } else if (!annotation.accession) {
            const safePdb = escapeHtml(selectedPdbId);
            const cachedIp = this.interproscanCache[selectedPdbId];
            content.innerHTML = `
                <div class="font-body-sm text-secondary py-4">No UniProt accession could be resolved for ${safePdb} - no functional annotation available that way.</div>
                <div class="flex flex-col gap-2 border-t border-border-subtle pt-4">
                    <span class="font-body-sm text-body-sm text-secondary">Annotate directly from this structure's own sequence instead (InterProScan5) - the one path that works without a UniProt accession.</span>
                    <div class="flex items-center gap-3">
                        <button id="interproscan-annotate-btn" class="btn-secondary px-4 py-1.5 rounded-md font-label-md text-label-md">Annotate from sequence</button>
                        <span id="interproscan-feedback" class="font-body-sm text-[11px] text-secondary">${cachedIp ? escapeHtml(cachedIp.feedbackText) : ''}</span>
                    </div>
                    <div id="interproscan-result" class="flex flex-col gap-3">${cachedIp ? `${renderDomainList(cachedIp.domains)}${renderGoTermList(cachedIp.goTerms)}` : ''}</div>
                </div>
            `;
            const annotateBtn = content.querySelector('#interproscan-annotate-btn');
            if (annotateBtn) {
                annotateBtn.addEventListener('click', () => { void this.loadInterproscanAnnotation(selectedPdbId); });
            }
        } else if (!annotation.domains?.length && !annotation.go_terms?.length && !annotation.reactome_pathways?.length && !annotation.kegg_pathways?.length && !annotation.uniprot_features?.length && !annotation.catalytic_sites?.length && !annotation.function_summary && !annotation.tissue_expression && !annotation.orthologs && !annotation.disprot_regions?.length && !annotation.intact_partners?.length && !annotation.rhea_reactions?.length && !annotation.tractability) {
            content.innerHTML = `<div class="font-body-sm text-secondary py-4">Resolved to UniProt ${escapeHtml(annotation.accession)}, but no curated domains, GO terms, pathways, or sequence features were found.</div>`;
        } else {
            // Split the single fetch_uniprot_features() result into a
            // distinct "PTM sites" list (chemical modifications after
            // translation - phosphorylation, glycosylation, lipidation,
            // disulfides, cross-links) and everything else (active/binding
            // sites, natural variants) - real data this app already
            // fetches, just surfaced as two clearly-labeled groups instead
            // of one mixed list.
            const allFeatures = annotation.uniprot_features || [];
            const ptmFeatures = allFeatures.filter(f => PTM_FEATURE_TYPES.has(f.type));
            const otherFeatures = allFeatures.filter(f => !PTM_FEATURE_TYPES.has(f.type));

            const functionSummaryHtml = wrapAnnotationBlock('Function summary', renderFunctionSummary(annotation.function_summary), true);
            const domainsHtml = wrapAnnotationBlock('Domains / families', renderDomainList(annotation.domains, ''), true);
            const goTermsHtml = wrapAnnotationBlock('GO terms', renderGoTermList(annotation.go_terms, ''), false);
            const ptmFeaturesHtml = wrapAnnotationBlock('PTM sites', renderFeatureList(ptmFeatures, '', 'ptm-highlight-btn'), false);
            const otherFeaturesHtml = wrapAnnotationBlock('UniProt features', renderFeatureList(otherFeatures, '', 'feature-highlight-btn'), false);
            const catalyticSitesHtml = wrapAnnotationBlock('Catalytic sites (M-CSA)', renderCatalyticSiteList(annotation.catalytic_sites, ''), false);
            const tissueExpressionHtml = wrapAnnotationBlock('Tissue expression (Human Protein Atlas)', this.renderTissueExpression(annotation.tissue_expression), false);
            const orthologsHtml = wrapAnnotationBlock('Orthologs (OrthoDB)', this.renderOrthologs(annotation.orthologs), false);
            const disprotHtml = wrapAnnotationBlock('Curated disordered regions (DisProt)', this.renderDisprotRegions(annotation.disprot_regions), false);
            const intactHtml = wrapAnnotationBlock('Curated interaction partners (IntAct)', this.renderIntactPartners(annotation.intact_partners), false);
            const tractabilityHtml = wrapAnnotationBlock('Druggability (Open Targets)', this.renderTractability(annotation.tractability), false);
            const reactomeHtml = wrapAnnotationBlock('Reactome pathways', this.renderReactomePathways(annotation.reactome_pathways), false);
            const keggHtml = wrapAnnotationBlock('KEGG pathways', this.renderKeggPathways(annotation.kegg_pathways), false);
            const rheaHtml = wrapAnnotationBlock('Catalyzed reactions (Rhea)', this.renderRheaReactions(annotation.rhea_reactions), false);

            content.innerHTML = `
                <div class="font-body-sm text-secondary pb-1">Resolved to UniProt <span class="font-mono text-primary">${escapeHtml(annotation.accession)}</span></div>
                ${functionSummaryHtml}
                ${domainsHtml}
                ${goTermsHtml}
                ${ptmFeaturesHtml}
                ${otherFeaturesHtml}
                ${catalyticSitesHtml}
                ${tissueExpressionHtml}
                ${orthologsHtml}
                ${disprotHtml}
                ${intactHtml}
                ${tractabilityHtml}
                ${reactomeHtml}
                ${keggHtml}
                ${rheaHtml}
            `;
            content.querySelectorAll('.domain-highlight-btn').forEach(btn => {
                const domain = annotation.domains[Number(btn.dataset.domainIndex)];
                if (domain?.highlight_chains) {
                    btn.addEventListener('click', () => this._emitAuthorHighlight(domain.highlight_chains, selectedPdbId));
                }
            });
            content.querySelectorAll('.ptm-highlight-btn').forEach(btn => {
                const feature = ptmFeatures[Number(btn.dataset.featureIndex)];
                if (feature?.highlight_chains) {
                    btn.addEventListener('click', () => this._emitAuthorHighlight(feature.highlight_chains, selectedPdbId));
                }
            });
            content.querySelectorAll('.feature-highlight-btn').forEach(btn => {
                const feature = otherFeatures[Number(btn.dataset.featureIndex)];
                if (feature?.highlight_chains) {
                    btn.addEventListener('click', () => this._emitAuthorHighlight(feature.highlight_chains, selectedPdbId));
                }
            });
            content.querySelectorAll('.feature-show-all-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const group = btn.dataset.featureOverflowGroup;
                    content.querySelectorAll(`.feature-overflow-row[data-feature-overflow-group="${group}"]`).forEach(row => row.classList.remove('hidden'));
                    btn.remove();
                });
            });
        }

        this.renderSharedAnnotations(sharedSection, sharedContent);
    }

    // Maps the currently-selected structure's own author-numbered residue
    // to UniProt/ClinVar - independent of the cached annotation list above
    // (a fresh network call per click, not something to prefetch for every
    // structure the way the domain/GO/pathway lists are).
    _validateMutationInputs(resultDiv) {
        const select = this.element.querySelector('#annotations-structure-select');
        const pdbId = select?.value || this.structures[0]?.pdbId;
        const structure = this.structures.find(s => s.pdbId === pdbId);
        const chain = structure?.chain;
        const rawResi = this.element.querySelector('#mutation-resi-input')?.value?.trim() || '';
        const resi = Number.parseInt(rawResi, 10);
        const mutant = (this.element.querySelector('#mutation-mutant-input')?.value || '').trim().toUpperCase();

        if (!pdbId || !chain) {
            resultDiv.textContent = 'Select a structure with a resolved chain first.';
            return null;
        }
        if (!/^\d+$/.test(rawResi) || !Number.isInteger(resi) || resi < 1) {
            resultDiv.textContent = 'Enter a positive integer residue number (1 or greater).';
            return null;
        }
        if (!/^[ACDEFGHIKLMNPQRSTVWY]$/.test(mutant)) {
            resultDiv.textContent = 'Enter a single standard 1-letter mutant amino acid (e.g. V, K, D).';
            return null;
        }
        return { pdbId, chain, resi, mutant };
    }

    async loadMutationImpact() {
        if (this._mutationBusy) return;
        const resultDiv = this.element.querySelector('#mutation-impact-result');
        const mapBtn = this.element.querySelector('#mutation-map-btn');
        const inputs = this._validateMutationInputs(resultDiv);
        if (!inputs) return;

        this._mutationBusy = true;
        if (mapBtn) mapBtn.disabled = true;
        resultDiv.textContent = 'Mapping mutation…';
        try {
            const data = await fetchMutationImpact(inputs.pdbId, inputs.chain, inputs.resi, inputs.mutant);
            this.renderMutationImpact(data);
        } catch (err) {
            console.error("Failed to map mutation:", err);
            resultDiv.textContent = err?.message || 'Failed to map this mutation.';
        } finally {
            this._mutationBusy = false;
            if (mapBtn) mapBtn.disabled = false;
        }
    }

    renderMutationImpact(data) {
        const resultDiv = this.element.querySelector('#mutation-impact-result');
        resultDiv.innerHTML = "";

        if (data.resolution_note) {
            const noteLine = document.createElement('div');
            noteLine.dataset.field = 'variant-resolution-note';
            noteLine.className = 'px-2.5 py-1 rounded bg-accent-muted/40 border border-accent/30 font-mono text-[11px] text-accent';
            noteLine.textContent = data.resolution_note;
            resultDiv.appendChild(noteLine);
        }

        const headerRow = document.createElement('div');
        headerRow.className = "flex flex-wrap items-center justify-between gap-2";

        const summary = document.createElement('div');
        summary.className = "text-primary font-semibold";
        summary.textContent = `UniProt ${data.accession ?? '--'} position ${data.uniprot_position ?? '--'}: ${data.wildtype_residue ?? '?'} → ${data.mutant_residue}`;
        headerRow.appendChild(summary);

        const clinSig = String(data.clinvar?.clinical_significance || '').toLowerCase();
        const amClass = String(data.alphamissense?.class || '').toLowerCase();
        const revelScore = data.gnomad?.revel_score;

        const consensusBadge = document.createElement('span');
        consensusBadge.dataset.field = "clinical-consensus-badge";
        if ((clinSig.includes('pathogenic') && !clinSig.includes('benign') && !clinSig.includes('conflicting')) || amClass.includes('pathogenic') || (typeof revelScore === 'number' && revelScore >= 0.5)) {
            consensusBadge.className = "px-2 py-0.5 rounded border font-mono text-[10px] font-semibold bg-error/15 text-error border-error/30";
            consensusBadge.textContent = "High Pathogenicity Risk";
        } else if (clinSig.includes('benign') || amClass.includes('benign') || (typeof revelScore === 'number' && revelScore < 0.25)) {
            consensusBadge.className = "px-2 py-0.5 rounded border font-mono text-[10px] font-semibold bg-success/15 text-success border-success/30";
            consensusBadge.textContent = "Likely Benign / Tolerated";
        } else {
            consensusBadge.className = "px-2 py-0.5 rounded border font-mono text-[10px] font-semibold bg-warning/15 text-warning border-warning/30";
            consensusBadge.textContent = "Uncertain Significance (VUS)";
        }
        headerRow.appendChild(consensusBadge);
        resultDiv.appendChild(headerRow);

        const clinvarLine = document.createElement('div');
        if (data.clinvar) {
            clinvarLine.textContent = `ClinVar: ${data.clinvar.clinical_significance} (${data.clinvar.review_status})`;
        } else {
            clinvarLine.textContent = 'No matching ClinVar record found.';
        }
        resultDiv.appendChild(clinvarLine);

        const alphamissenseLine = document.createElement('div');
        if (data.alphamissense) {
            alphamissenseLine.textContent = `AlphaMissense: ${data.alphamissense.pathogenicity.toFixed(3)} (${data.alphamissense.class})`;
        } else {
            alphamissenseLine.textContent = 'No AlphaMissense score available for this substitution.';
        }
        resultDiv.appendChild(alphamissenseLine);

        const gnomadLine = document.createElement('div');
        if (data.gnomad && (data.gnomad.af_exome != null || data.gnomad.af_genome != null)) {
            const parts = [];
            if (data.gnomad.af_exome != null) parts.push(`exome ${(data.gnomad.af_exome * 100).toPrecision(3)}%`);
            if (data.gnomad.af_genome != null) parts.push(`genome ${(data.gnomad.af_genome * 100).toPrecision(3)}%`);
            gnomadLine.textContent = `gnomAD population frequency: ${parts.join(', ')}`;
        } else {
            gnomadLine.textContent = 'No gnomAD population frequency data found for this substitution.';
        }
        resultDiv.appendChild(gnomadLine);

        const revelLine = document.createElement('div');
        if (data.gnomad?.revel_score != null) {
            revelLine.textContent = `REVEL pathogenicity: ${data.gnomad.revel_score.toFixed(3)}`;
        } else {
            revelLine.textContent = 'No REVEL score available for this substitution.';
        }
        resultDiv.appendChild(revelLine);

        if (data.known_uniprot_variant) {
            const variantLine = document.createElement('div');
            variantLine.textContent = `Known UniProt variant at this position: ${data.known_uniprot_variant.description || '(no description)'}`;
            resultDiv.appendChild(variantLine);
        }

        if (data.highlight_chains) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = "font-label-sm text-label-sm text-accent hover:underline text-left";
            btn.textContent = 'Highlight in 3D';
            btn.setAttribute('aria-label', `Highlight mutated position ${data.uniprot_position ?? ''} in 3D viewer`.trim());
            btn.addEventListener('click', () => this._emitAuthorHighlight(data.highlight_chains, data.pdb_id));
            resultDiv.appendChild(btn);
        }
    }

    async loadDdgStability() {
        if (this._ddgBusy) return;
        const resultDiv = this.element.querySelector('#mutation-ddg-result');
        const ddgBtn = this.element.querySelector('#mutation-ddg-btn');
        const inputs = this._validateMutationInputs(resultDiv);
        if (!inputs) return;

        this._ddgBusy = true;
        if (ddgBtn) ddgBtn.disabled = true;
        resultDiv.textContent = 'Predicting stability impact (this can take a minute)…';
        try {
            const submitted = await submitDdgStabilityJob(inputs.pdbId, inputs.chain, inputs.resi, inputs.mutant);
            const job = await pollJobUntilDone(submitted.job_id, { intervalMs: 10000 });
            if (job.status === 'failed') {
                resultDiv.textContent = job.error || 'Failed to predict stability impact.';
                return;
            }
            this.renderDdgStability(job.prediction);
        } catch (err) {
            console.error("Failed to predict stability impact:", err);
            resultDiv.textContent = err?.message || 'Failed to predict stability impact.';
        } finally {
            this._ddgBusy = false;
            if (ddgBtn) ddgBtn.disabled = false;
        }
    }

    renderDdgStability(prediction) {
        const resultDiv = this.element.querySelector('#mutation-ddg-result');
        const ddg = prediction?.prediction;
        if (typeof ddg !== 'number') {
            resultDiv.textContent = 'DDMut did not return a usable prediction.';
            return;
        }
        const direction = ddg >= 0 ? 'stabilizing' : 'destabilizing';
        resultDiv.textContent = `Predicted stability change (DDMut): ${ddg >= 0 ? '+' : ''}${ddg.toFixed(2)} kcal/mol (${direction})`;
    }

    _emitAuthorHighlight(chainMapping, pdbId) {
        if (this.onHighlightAuthorResidues && pdbId) {
            this.onHighlightAuthorResidues(chainMapping, pdbId);
        } else {
            this.onHighlightResidues(chainMapping);
        }
    }

    _selectedAnnotationStructure() {
        const select = this.element?.querySelector('#annotations-structure-select');
        const pdbId = select?.value || this.structures[0]?.pdbId;
        return this.structures.find(s => s.pdbId === pdbId) || null;
    }

    async loadSmartVariantImpact() {
        if (this._mutationBusy) return;
        const resultDiv = this.element.querySelector('#mutation-impact-result');
        const resolveBtn = this.element.querySelector('#mutation-smart-resolve-btn');
        const query = (this.element.querySelector('#mutation-smart-query-input')?.value || '').trim();
        const struct = this._selectedAnnotationStructure();

        if (!struct?.pdbId || !struct?.chain) {
            resultDiv.textContent = 'Select a structure with a resolved chain first.';
            return;
        }
        if (!query) {
            resultDiv.textContent = 'Enter a clinical variant such as rs334, p.Glu6Val, or E6V.';
            return;
        }

        this._mutationBusy = true;
        if (resolveBtn) resolveBtn.disabled = true;
        resultDiv.textContent = `Resolving ${query}…`;
        try {
            const data = await resolveVariantImpact(struct.pdbId, struct.chain, query);
            const resiInput = this.element.querySelector('#mutation-resi-input');
            const mutInput = this.element.querySelector('#mutation-mutant-input');
            if (resiInput && data.resi != null) resiInput.value = String(data.resi);
            if (mutInput && data.mutant_residue) mutInput.value = data.mutant_residue;
            this.renderMutationImpact(data);
        } catch (err) {
            console.error('Failed to resolve variant query:', err);
            resultDiv.textContent = err?.message || 'Failed to resolve this variant.';
        } finally {
            this._mutationBusy = false;
            if (resolveBtn) resolveBtn.disabled = false;
        }
    }

    _refreshCachedBiotechPanels() {
        const struct = this._selectedAnnotationStructure();
        const varContainer = this.element?.querySelector('#variant-landscape-content');
        const clinContainer = this.element?.querySelector('#clinical-landscape-content');
        if (!struct) return;
        const cacheKey = `${struct.pdbId}:${struct.chain || ''}`;
        if (varContainer) {
            if (this.variantLandscapeCache[cacheKey]) {
                renderVariantLandscapeInto(varContainer, this.variantLandscapeCache[cacheKey], {
                    chain: struct.chain,
                    onHighlightResidues: (mapping) => this._emitAuthorHighlight(mapping, struct.pdbId),
                    onColorAllVariants: this.onColorSchemeRequest,
                });
            } else {
                varContainer.innerHTML = '';
            }
        }
        if (clinContainer) {
            if (this.clinicalLandscapeCache[cacheKey]) {
                renderClinicalLandscapeInto(clinContainer, this.clinicalLandscapeCache[cacheKey]);
            } else {
                clinContainer.innerHTML = '';
            }
        }
    }

    async loadVariantLandscape() {
        const struct = this._selectedAnnotationStructure();
        const container = this.element?.querySelector('#variant-landscape-content');
        const btn = this.element?.querySelector('#variant-landscape-load-btn');
        if (!container) return;
        if (!struct?.pdbId) {
            container.textContent = 'Add a structure in the Workspace tab first.';
            return;
        }

        const cacheKey = `${struct.pdbId}:${struct.chain || ''}`;
        if (btn) btn.disabled = true;
        container.textContent = 'Loading whole-protein ClinVar variant landscape…';
        try {
            const resp = await fetchVariantLandscape(struct.pdbId, struct.chain);
            this.variantLandscapeCache[cacheKey] = resp.variants;
            renderVariantLandscapeInto(container, resp.variants, {
                chain: struct.chain,
                onHighlightResidues: (mapping) => this._emitAuthorHighlight(mapping, struct.pdbId),
                onColorAllVariants: this.onColorSchemeRequest,
            });
        } catch (err) {
            console.error('Failed to load variant landscape:', err);
            container.textContent = err?.message || 'Failed to load variant landscape.';
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    async loadClinicalLandscape() {
        const struct = this._selectedAnnotationStructure();
        const container = this.element?.querySelector('#clinical-landscape-content');
        const btn = this.element?.querySelector('#clinical-landscape-load-btn');
        if (!container) return;
        if (!struct?.pdbId) {
            container.textContent = 'Add a structure in the Workspace tab first.';
            return;
        }

        const cacheKey = `${struct.pdbId}:${struct.chain || ''}`;
        if (btn) btn.disabled = true;
        container.textContent = 'Querying Open Targets, openFDA, and ClinicalTrials.gov…';
        try {
            const resp = await fetchClinicalLandscape(struct.pdbId, struct.chain);
            this.clinicalLandscapeCache[cacheKey] = resp.landscape;
            renderClinicalLandscapeInto(container, resp.landscape);
        } catch (err) {
            console.error('Failed to load clinical landscape:', err);
            container.textContent = err?.message || 'Failed to load clinical trials and drug data.';
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    async loadGtexExpression() {
        const struct = this._selectedAnnotationStructure();
        const container = this.element?.querySelector('#gtex-expression-content');
        const btn = this.element?.querySelector('#gtex-expression-load-btn');
        if (!container) return;
        if (!struct?.pdbId) {
            container.textContent = 'Add a structure in the Workspace tab first.';
            return;
        }
        const cacheKey = `${struct.pdbId}:${struct.chain || ''}`;
        if (btn) btn.disabled = true;
        container.textContent = 'Querying GTEx v10 54-tissue mRNA baseline…';
        try {
            const resp = await fetchGtexExpression(struct.pdbId, struct.chain);
            this.gtexExpressionCache[cacheKey] = resp.expression;
            renderGtexExpressionInto(container, resp.expression);
        } catch (err) {
            console.error('Failed to load GTEx expression:', err);
            container.textContent = err?.message || 'Failed to load GTEx tissue expression.';
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    autofillCatalyticMotif() {
        const struct = this._selectedAnnotationStructure();
        const input = this.element?.querySelector('#strucmotif-residues-input');
        const container = this.element?.querySelector('#strucmotif-results-content');
        if (!input || !struct) return;
        const ann = this.annotationsCache[struct.pdbId];
        const sites = ann?.catalytic_sites || [];
        const residues = sites
            .map(s => Number.parseInt(s.resi ?? s.residue_number ?? s.position, 10))
            .filter(Number.isFinite)
            .slice(0, 6);
        if (residues.length >= 2) {
            input.value = residues.join(', ');
            if (container) container.textContent = `Filled ${residues.length} catalytic residues from M-CSA.`;
        } else if (container) {
            container.textContent = 'No ≥2 M-CSA catalytic site numbers cached for this structure — enter 2–10 residue numbers manually.';
        }
    }

    async loadStrucmotifSearch() {
        const struct = this._selectedAnnotationStructure();
        const input = this.element?.querySelector('#strucmotif-residues-input');
        const container = this.element?.querySelector('#strucmotif-results-content');
        const btn = this.element?.querySelector('#strucmotif-search-btn');
        if (!container) return;
        if (!struct?.pdbId || !struct?.chain) {
            container.textContent = 'Select an experimentally solved 4-character PDB entry with a chain first.';
            return;
        }
        const tokens = (input?.value || '')
            .split(/[\s,;]+/)
            .map(t => Number.parseInt(t, 10))
            .filter(n => Number.isInteger(n) && n > 0);
        if (tokens.length < 2) {
            container.textContent = 'Enter at least 2 positive author residue numbers (e.g. 57, 102, 195).';
            return;
        }

        if (btn) btn.disabled = true;
        container.textContent = 'Searching RCSB PDB for 3D structural motif matches…';
        try {
            const resp = await fetchStrucmotifSearch(struct.pdbId, struct.chain, tokens);
            renderStrucmotifMatchesInto(container, resp, {
                onPreviewHit: this.onPreviewHit,
                onAddHit: this.onAddHit,
            });
        } catch (err) {
            console.error('Failed to search 3D structural motif:', err);
            container.textContent = err?.message || '3D structural motif search failed.';
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    async loadContextualLiterature() {
        const struct = this._selectedAnnotationStructure();
        const topic = (this.element?.querySelector('#literature-topic-input')?.value || '').trim();
        const container = this.element?.querySelector('#literature-results-content');
        const btn = this.element?.querySelector('#literature-search-btn');
        if (!container) return;
        if (!struct?.pdbId && !topic) {
            container.textContent = 'Select a structure or enter a topic keyword first.';
            return;
        }

        if (btn) btn.disabled = true;
        container.textContent = 'Searching Europe PMC for landmark & open-access papers…';
        try {
            const resp = await fetchLiterature({ pdbId: struct?.pdbId, chain: struct?.chain, topic });
            renderLiteratureInto(container, resp.literature);
        } catch (err) {
            console.error('Failed to load literature:', err);
            container.textContent = err?.message || 'Failed to load scientific literature.';
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    // Real domain/GO-term annotation directly from this structure's own
    // sequence via InterProScan5 - the one path available for a structure
    // with no resolvable UniProt accession (submitInterproscanJob resolves
    // the sequence server-side, no raw sequence needed from here).
    async loadInterproscanAnnotation(pdbId) {
        const feedback = this.element.querySelector('#interproscan-feedback');
        const resultDiv = this.element.querySelector('#interproscan-result');
        const btn = this.element.querySelector('#interproscan-annotate-btn');
        if (!feedback || !resultDiv) return;

        const structure = this.structures.find(s => s.pdbId === pdbId);
        btn.disabled = true;
        feedback.textContent = 'Submitting to InterProScan5…';
        resultDiv.innerHTML = '';
        try {
            const submitted = await submitInterproscanJob(pdbId, structure?.chain, this.currentRunId);
            feedback.textContent = 'Running InterProScan5 (this can take a minute or two)…';
            const job = await pollJobUntilDone(submitted.job_id, { intervalMs: 10000 });
            if (job.status === 'failed') {
                feedback.textContent = job.error || 'InterProScan5 annotation failed.';
                return;
            }
            const domains = job.domains || [];
            const goTerms = job.go_terms || [];
            const feedbackText = domains.length > 0 || goTerms.length > 0
                ? `Found ${domains.length} domain(s), ${goTerms.length} GO term(s).`
                : 'No domains or GO terms found for this sequence.';
            if (this.structures.some(s => s.pdbId === pdbId)) {
                this.interproscanCache[pdbId] = { feedbackText, domains, goTerms };
            }
            feedback.textContent = feedbackText;
            resultDiv.innerHTML = `${renderDomainList(domains)}${renderGoTermList(goTerms)}`;
        } catch (err) {
            console.error("InterProScan5 annotation failed:", err);
            feedback.textContent = err.message || 'InterProScan5 annotation failed.';
        } finally {
            btn.disabled = false;
        }
    }

    renderReactomePathways(pathways) {
        return this._renderPathwayList(pathways);
    }

    // KEGG (fetch_kegg_pathways) is a second, independently-curated
    // pathway database - shown as its own labeled list rather than merged
    // into Reactome's, since the two can legitimately disagree on scope
    // or naming for the same protein.
    renderKeggPathways(pathways) {
        return this._renderPathwayList(pathways);
    }

    // Real biochemical reactions this protein catalyzes (Rhea) - the
    // actual chemical equation, distinct from M-CSA's catalytic
    // *residues* already shown above. Each row links to its real Rhea
    // entry.
    renderRheaReactions(reactions) {
        if (!reactions?.length) return '';
        return this._renderPathwayList(
            reactions.map(r => ({ name: r.equation, url: `https://www.rhea-db.org/rhea/${r.id}` })),
        );
    }

    _renderPathwayList(pathways) {
        if (!pathways?.length) return '';
        return `
            <div class="flex flex-col gap-2">
                ${pathways.map(p => `
                    <div class="flex items-center py-1.5 border-b border-border-subtle">
                        ${p.url
                            ? `<a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" class="font-body-sm text-accent hover:underline">${escapeHtml(p.name)}</a>`
                            : `<span class="font-body-sm">${escapeHtml(p.name)}</span>`}
                    </div>
                `).join('')}
            </div>
        `;
    }

    // Real tissue/subcellular expression data (Human Protein Atlas) -
    // genuinely different information from every other annotation source
    // this panel already shows, none of which answer "where in the body
    // is this actually expressed."
    renderTissueExpression(tissueExpression) {
        if (!tissueExpression) return '';
        const { tissue_specificity, tissue_distribution, subcellular_location } = tissueExpression;
        const parts = [];
        if (tissue_specificity) parts.push(escapeHtml(tissue_specificity));
        if (tissue_distribution) parts.push(escapeHtml(tissue_distribution));
        const locationLine = subcellular_location?.length
            ? `<div class="font-body-sm text-secondary">Subcellular location: <span class="text-primary">${subcellular_location.map(escapeHtml).join(', ')}</span></div>`
            : '';
        if (!parts.length && !locationLine) return '';
        return `
            <div class="flex flex-col gap-1">
                ${parts.length ? `<div class="font-body-sm text-primary">${parts.join(' · ')}</div>` : ''}
                ${locationLine}
            </div>
        `;
    }

    // Real cross-species ortholog gene symbols (OrthoDB) - "what's the
    // equivalent gene in mouse/zebrafish/fly/yeast," genuinely different
    // from BLAST conservation's unstructured homolog search (§5.3).
    renderOrthologs(orthologs) {
        if (!orthologs || Object.keys(orthologs).length === 0) return '';
        const speciesLabels = { mouse: 'Mouse', zebrafish: 'Zebrafish', fly: 'Fly', yeast: 'Yeast' };
        const parts = Object.entries(orthologs).map(
            ([species, symbols]) => `${speciesLabels[species] || species}: ${symbols.map(escapeHtml).join(', ')}`
        );
        return `
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${parts.join(' · ')}</div>
            </div>
        `;
    }

    // Real literature-curated, experimentally-demonstrated disorder
    // regions from DisProt - a fundamentally different evidence class
    // from MobiDB's prediction (measurement vs. prediction), a small
    // textual cross-check rather than a second full viewer overlay.
    renderDisprotRegions(regions) {
        if (!regions || regions.length === 0) return '';
        const rangeText = regions.map(([start, end]) => `${start}-${end}`).join(', ');
        return `
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${escapeHtml(rangeText)}</div>
            </div>
        `;
    }

    // Real, purely curated PubMed-backed physical interaction partners
    // from IntAct - a higher-precision complement to STRING's mixed
    // computational/text-mining/experimental confidence score, for the
    // same "who does this protein bind" question.
    renderIntactPartners(partners) {
        if (!partners || partners.length === 0) return '';
        return `
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${partners.map(escapeHtml).join(', ')}</div>
            </div>
        `;
    }

    // Real target druggability/tractability data from the Open Targets
    // Platform - "is this protein itself a viable drug target," distinct
    // from ChEMBL/PubChem above (both about a specific ligand, not the
    // target). Shows each modality's highest-value tractability bucket.
    renderTractability(tractability) {
        if (!tractability || Object.keys(tractability).length === 0) return '';
        const modalityLabels = { SM: 'Small molecule', AB: 'Antibody', PR: 'PROTAC', OC: 'Other modality' };
        const parts = Object.entries(tractability).map(
            ([modality, buckets]) => `${modalityLabels[modality] || modality}: ${buckets.map(escapeHtml).join(', ')}`
        );
        return `
            <div class="flex flex-col gap-1">
                <div class="font-body-sm text-primary">${parts.join(' · ')}</div>
            </div>
        `;
    }

    // A domain/GO term counts as "shared" when every structure that
    // resolved an accession also carries it - a plain name intersection,
    // computed client-side since each structure's annotation is already in
    // hand once loadAllAnnotations() settles (no new backend call needed).
    renderSharedAnnotations(sharedSection, sharedContent) {
        const annotated = Object.values(this.annotationsCache).filter(a => a?.accession);
        if (annotated.length < 2) {
            sharedSection.classList.add('hidden');
            sharedSection.classList.remove('flex');
            return;
        }

        const domainKeySets = annotated.map(a => new Set((a.domains || []).map(d => d.id || d.name).filter(Boolean)));
        const sharedDomains = [];
        const seenDomainKeys = new Set();
        for (const d of (annotated[0].domains || [])) {
            const k = d.id || d.name;
            if (!k || seenDomainKeys.has(k)) continue;
            if (domainKeySets.every(s => s.has(k))) {
                seenDomainKeys.add(k);
                sharedDomains.push({ id: d.id, name: d.name, type: d.type });
            }
        }

        const goKeySets = annotated.map(a => new Set((a.go_terms || []).map(g => g.id || g.name).filter(Boolean)));
        const sharedGoTerms = [];
        const seenGoKeys = new Set();
        for (const g of (annotated[0].go_terms || [])) {
            const k = g.id || g.name;
            if (!k || seenGoKeys.has(k)) continue;
            if (goKeySets.every(s => s.has(k))) {
                seenGoKeys.add(k);
                sharedGoTerms.push({ id: g.id, name: g.name, aspect: g.aspect });
            }
        }

        if (sharedDomains.length === 0 && sharedGoTerms.length === 0) {
            sharedSection.classList.add('hidden');
            sharedSection.classList.remove('flex');
            sharedContent.innerHTML = '';
            return;
        }

        sharedSection.classList.remove('hidden');
        sharedSection.classList.add('flex');
        sharedContent.innerHTML = `
            ${renderDomainList(sharedDomains)}
            ${renderGoTermList(sharedGoTerms)}
        `;
    }

    _computeMeanTmScore() {
        const index = this.tmScoreMatrix?.index;
        const data = this.tmScoreMatrix?.data;
        if (index?.length >= 2 && Array.isArray(data)) {
            const offDiag = [];
            for (let i = 0; i < index.length; i++) {
                for (let j = i + 1; j < index.length; j++) {
                    if (typeof data[i]?.[j] === 'number') offDiag.push(data[i][j]);
                }
            }
            if (offDiag.length > 0) {
                return offDiag.reduce((a, b) => a + b, 0) / offDiag.length;
            }
        }

        const qScores = Object.values(this.qualityMetrics || {})
            .map(m => m?.tm_score)
            .filter(v => typeof v === 'number');
        if (qScores.length > 0) {
            return qScores.reduce((a, b) => a + b, 0) / qScores.length;
        }
        return null;
    }

    _buildHealthBadges() {
        const badges = [];
        const fav = this.ramachandranStats?.favored_percent;
        if (typeof fav === 'number') {
            let label = 'Strained Backbone';
            let cls = 'text-error border-error/30 bg-error/15';
            if (fav >= 95) {
                label = 'Healthy Backbone';
                cls = 'text-success border-success/30 bg-success/15';
            } else if (fav >= 90) {
                label = 'Acceptable Backbone';
                cls = 'text-tertiary border-tertiary/30 bg-tertiary/15';
            }
            const outliers = this.ramachandranStats.outlier_count ?? 0;
            badges.push({
                label,
                cls,
                detail: `${fav.toFixed(1)}% favored dihedral angles (${outliers} outliers)`,
            });
        }

        const meanTm = this._computeMeanTmScore();
        if (meanTm != null) {
            const sameFold = meanTm >= 0.5;
            badges.push({
                label: sameFold ? 'Same Fold Family' : 'Distinct Folds',
                cls: sameFold
                    ? 'text-success border-success/30 bg-success/15'
                    : 'text-tertiary border-tertiary/30 bg-tertiary/15',
                detail: `Mean TM-score ${meanTm.toFixed(2)} (${sameFold ? '> 0.50 confirms shared global fold' : '< 0.50 indicates different global folds'})`,
            });
        }
        return badges;
    }

    renderAnalyticsVerdictBanner() {
        const banner = this.element?.querySelector('#analytics-verdict-banner');
        if (!banner) return;

        const badges = this._buildHealthBadges();
        const hasInsights = Array.isArray(this.insights) && this.insights.length > 0;
        if (badges.length === 0 && !hasInsights) {
            banner.classList.add('hidden');
            banner.classList.remove('flex');
            banner.innerHTML = '';
            return;
        }

        banner.innerHTML = '';
        if (badges.length > 0) {
            const pillsRow = document.createElement('div');
            pillsRow.className = 'flex flex-wrap items-center gap-2';
            badges.forEach(b => {
                const pill = document.createElement('span');
                pill.className = `px-2 py-0.5 rounded border font-mono text-[10px] uppercase tracking-wider ${b.cls}`;
                pill.textContent = b.label;
                pillsRow.appendChild(pill);
            });
            banner.appendChild(pillsRow);

            const detailsEl = document.createElement('p');
            detailsEl.className = 'font-body-sm text-[12px] text-secondary leading-relaxed';
            detailsEl.textContent = badges.map(b => b.detail).join(' · ');
            banner.appendChild(detailsEl);
        } else {
            const summaryNote = document.createElement('p');
            summaryNote.className = 'font-body-sm text-[12px] text-secondary leading-relaxed';
            summaryNote.textContent = 'Run insights are ready — switch to the Insights sub-tab to read plain-English takeaways.';
            banner.appendChild(summaryNote);
        }

        banner.classList.remove('hidden');
        banner.classList.add('flex');
    }

    renderVisuals() {
        if (!this.element) return;

        this.renderAnalyticsVerdictBanner();
        this.renderRamachandranSection();
        this.renderQualityMetricsTable();
        this.renderSecondaryStructureSection();
        this.renderPairwiseTmScoreTable();
        this.renderRmsfChart();
        this.renderRmsdHeatmap();
        this.populateContactMapSelectors();
        this.populatePaeSelector();
        this.populateFlexibilitySelector();
        this.populateDiffNarrativeSelectors();
        this.renderPhyloTree();
        this.renderInsightsList();

        // Annotations sub-tab - repopulate the structure picker for this
        // run and re-render from whatever's already cached (a fresh
        // network fetch only happens on first visit to this sub-tab, see
        // switchSubTab()).
        this.populateAnnotationsPicker();
        if (this.activeSubTab === 'annotations' && this.structures.length > 0 && this.annotationsLoadedForKey !== this._structuresKey()) {
            void this.loadAllAnnotations();
        } else {
            this.renderAnnotationsPanel();
        }
    }

    renderRamachandranSection() {
        const score = this.element.querySelector('#ramachandran-score');
        const outliers = this.element.querySelector('#ramachandran-outliers');
        const listCard = this.element.querySelector('#ramachandran-outliers-list-card');
        const listContainer = this.element.querySelector('#ramachandran-outliers-list');

        if (this.ramachandranStats?.favored_percent == null) {
            score.innerText = "--";
            outliers.innerText = "--";
            listCard.classList.add('hidden');
            return;
        }

        score.innerText = `${this.ramachandranStats.favored_percent.toFixed(1)}%`;
        outliers.innerText = this.ramachandranStats.outlier_count;

        if (this.ramachandranStats.outlier_count > 0 && this.ramachandranStats.outliers_list?.length > 0) {
            listCard.classList.remove('hidden');
            listContainer.innerHTML = "";
            this.ramachandranStats.outliers_list.forEach(item => {
                listContainer.appendChild(this._buildRamachandranOutlierChip(item));
            });
        } else {
            listCard.classList.add('hidden');
        }
    }

    _buildRamachandranOutlierChip(item) {
        const parsed = this._parseOutlierLabel(item);
        if (!parsed) {
            const chip = document.createElement('span');
            chip.className = "px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle text-error font-mono text-[10px]";
            chip.innerText = item;
            return chip;
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = "ramachandran-outlier-chip px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle hover:border-error text-error font-mono text-[10px] cursor-pointer transition-colors";
        btn.textContent = item;
        btn.title = `Click to zoom to ${item} in 3D`;
        btn.addEventListener('click', () => {
            this.onHighlightResidues({ [parsed.chain]: [parsed.resi] });
        });
        return btn;
    }

    _parseOutlierLabel(raw) {
        const str = String(raw || '').trim();
        const parenMatch = /^[A-Za-z]{3}(-?\d+)\s*\(Chain\s+([A-Za-z0-9]+)\)$/i.exec(str);
        if (parenMatch) {
            return { resi: Number.parseInt(parenMatch[1], 10), chain: parenMatch[2] };
        }
        const colonMatch = /^([A-Za-z0-9]+):[A-Za-z]{3}(-?\d+)$/i.exec(str);
        if (colonMatch) {
            return { chain: colonMatch[1], resi: Number.parseInt(colonMatch[2], 10) };
        }
        return null;
    }

    renderSecondaryStructureSection() {
        const card = this.element.querySelector('#secondary-structure-card');
        if (this.secondaryStructureStats?.total_residues == null || this.secondaryStructureStats.total_residues === 0) {
            card.classList.add('hidden');
            return;
        }

        card.classList.remove('hidden');
        this.element.querySelector('#ss-helix-percent').innerText = `${this.secondaryStructureStats.helix_percent.toFixed(1)}%`;
        this.element.querySelector('#ss-sheet-percent').innerText = `${this.secondaryStructureStats.sheet_percent.toFixed(1)}%`;
        this.element.querySelector('#ss-coil-percent').innerText = `${this.secondaryStructureStats.coil_percent.toFixed(1)}%`;
    }

    // tmScoreMatrix mirrors rmsd_df's { index, columns, data } shape
    // (both are pandas DataFrames sanitized the same way server-side) - a
    // symmetric pdb_id x pdb_id matrix, self-comparisons excluded here
    // since they're always 1.0 and not informative.
    renderPairwiseTmScoreTable() {
        const card = this.element.querySelector('#pairwise-tm-score-card');
        const body = this.element.querySelector('#pairwise-tm-score-table-body');
        const index = this.tmScoreMatrix?.index;
        const data = this.tmScoreMatrix?.data;

        if (!index || !data || index.length < 2) {
            card.classList.add('hidden');
            return;
        }

        card.classList.remove('hidden');
        const rows = [];
        for (let i = 0; i < index.length; i++) {
            for (let j = i + 1; j < index.length; j++) {
                rows.push({ a: index[i], b: index[j], value: data[i][j] });
            }
        }
        body.innerHTML = rows.map(r => {
            const safeA = escapeHtml(r.a || '');
            const safeB = escapeHtml(r.b || '');
            const valText = typeof r.value === 'number' ? r.value.toFixed(3) : '—';
            return `
            <tr>
                <td class="py-1 font-mono"><span class="block max-w-[220px] truncate" title="${safeA} &harr; ${safeB}">${safeA} &harr; ${safeB}</span></td>
                <td class="py-1 font-mono">${valText}</td>
            </tr>
        `;
        }).join('');
    }

    renderQualityMetricsTable() {
        const qualityCard = this.element.querySelector('#quality-metrics-table-card');
        const qualityBody = this.element.querySelector('#quality-metrics-table-body');
        const qualityEntries = this.qualityMetrics ? Object.entries(this.qualityMetrics) : [];

        if (qualityEntries.length === 0) {
            qualityCard.classList.add('hidden');
            return;
        }

        qualityCard.classList.remove('hidden');
        qualityBody.innerHTML = "";
        qualityEntries.forEach(([pdbId, metrics]) => {
            const row = document.createElement('tr');
            row.className = "border-b border-border-subtle last:border-0";

            const idCell = document.createElement('td');
            idCell.className = "py-1 font-mono text-primary";
            const idSpan = document.createElement('span');
            idSpan.className = "block max-w-[180px] truncate";
            idSpan.title = pdbId;
            idSpan.textContent = pdbId;
            idCell.appendChild(idSpan);

            const tmCell = document.createElement('td');
            tmCell.className = "py-1 text-primary";
            tmCell.textContent = metrics?.tm_score != null ? metrics.tm_score.toFixed(3) : '--';

            const gdtCell = document.createElement('td');
            gdtCell.className = "py-1 text-primary";
            gdtCell.textContent = metrics?.gdt_ts != null ? metrics.gdt_ts.toFixed(3) : '--';

            row.appendChild(idCell);
            row.appendChild(tmCell);
            row.appendChild(gdtCell);
            qualityBody.appendChild(row);
        });
    }

    _plotSafe(div, traces, layout, onPointClick = null) {
        if (!div || typeof Plotly === 'undefined') return false;
        Plotly.newPlot(div, traces, layout, { responsive: true, displayModeBar: false });
        if (onPointClick && typeof div.on === 'function') {
            div.on('plotly_click', (evt) => {
                const pt = evt?.points?.[0];
                if (pt) onPointClick(pt);
            });
        }
        return true;
    }

    renderRmsfChart() {
        const rmsfDiv = this.element.querySelector('#rmsf-plotly-chart');
        if (!this.rmsfValues?.length) {
            const msg = this.currentRunId
                ? 'No residue fluctuation data available.'
                : 'Run alignment to display interactive RMSF chart.';
            rmsfDiv.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">${msg}</div>`;
            return;
        }

        rmsfDiv.innerHTML = "";

        // X-axis: 1-indexed positions
        const xData = Array.from({ length: this.rmsfValues.length }, (_, i) => i + 1);

        const trace = {
            x: xData,
            y: this.rmsfValues,
            type: 'scatter',
            mode: 'lines',
            line: {
                color: '#E2846A',
                width: 2.5,
                shape: 'spline'
            },
            fill: 'tozeroy',
            fillcolor: 'rgba(226, 132, 106, 0.1)',
            hoverinfo: 'x+y',
            name: 'RMSF'
        };

        const layout = {
            xaxis: {
                title: 'Alignment Position',
                gridcolor: '#2C2620',
                zeroline: false
            },
            yaxis: {
                title: 'RMSF (Å)',
                gridcolor: '#2C2620',
                zeroline: false
            },
            margin: { l: 50, r: 20, t: 20, b: 40 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            height: 280,
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" }
        };

        this._plotSafe(rmsfDiv, [trace], layout, (pt) => {
            const col = Number.parseInt(pt.x, 10);
            if (!Number.isFinite(col) || col < 1) return;
            const mapping = {};
            this.structures.forEach((_, idx) => {
                mapping[String.fromCodePoint(65 + idx)] = [col];
            });
            if (Object.keys(mapping).length === 0) mapping.A = [col];
            this.onHighlightResidues(mapping);
        });
    }

    renderRmsdHeatmap() {
        const heatmapDiv = this.element.querySelector('#rmsd-plotly-heatmap');
        if (!this.heatmapFig?.data) {
            const msg = this.currentRunId
                ? 'No pairwise heatmap figure available.'
                : 'Run alignment to display interactive heatmap.';
            heatmapDiv.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">${msg}</div>`;
            return;
        }

        heatmapDiv.innerHTML = "";
        const layout = {
            ...this.heatmapFig.layout,
            width: undefined, // Responsive
            height: 280,
            margin: { l: 50, r: 20, t: 30, b: 50 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" }
        };
        this._plotSafe(heatmapDiv, this.heatmapFig.data, layout, (pt) => {
            const pdbA = String(pt.y || '');
            const pdbB = String(pt.x || '');
            if (pdbA && pdbB && pdbA !== pdbB && this.onSoloStructurePair) {
                this.onSoloStructurePair(pdbA, pdbB);
            }
        });
    }

    // Contact map / difference-distance controls are only meaningful once
    // there's a real completed run (>=2 structures) to fetch them from -
    // repopulated on every renderVisuals() call, preserving the previously
    // selected structure(s) where they're still valid, same pattern as
    // populateAnnotationsPicker().
    // Shared option-population logic for the app's several "pick a
    // workspace structure" selects: preserves the previously selected
    // value when it's still valid, and falls back to an explicit
    // "Select a structure" placeholder only when the given candidate
    // list is genuinely empty - otherwise behaves exactly like the old
    // per-caller duplicated version (auto-defaults to the first real
    // option via normal <select> behavior).
    _populateStructureOptions(select, structures, emptyLabel = "Select a structure") {
        const previousValue = select.value;
        select.innerHTML = "";
        if (structures.length === 0) {
            const placeholder = document.createElement('option');
            placeholder.value = "";
            placeholder.textContent = emptyLabel;
            select.appendChild(placeholder);
        }
        structures.forEach(({ pdbId }) => {
            const opt = document.createElement('option');
            opt.value = pdbId;
            opt.textContent = pdbId;
            select.appendChild(opt);
        });
        if (structures.some(s => s.pdbId === previousValue)) {
            select.value = previousValue;
        }
    }

    populateContactMapSelectors() {
        const singleSelects = [this.element.querySelector('#contact-map-pdb-select')];
        const pairSelects = [
            this.element.querySelector('#diff-distance-pdb-a-select'),
            this.element.querySelector('#diff-distance-pdb-b-select'),
        ];

        [...singleSelects, ...pairSelects].forEach(select => this._populateStructureOptions(select, this.structures));
        if (pairSelects[1] && this.structures.length > 1 && pairSelects[0].value === pairSelects[1].value) {
            pairSelects[1].value = this.structures[1].pdbId;
        }
        this.updateContactMapButtonStates();
    }

    // Keeps the Load/Compare buttons disabled while their paired select(s)
    // are still on the "Select a structure" placeholder, rather than
    // letting a click silently no-op against an empty pdbId.
    updateContactMapButtonStates() {
        const hasRun = Boolean(this.currentRunId);
        const contactSelect = this.element.querySelector('#contact-map-pdb-select');
        const contactBtn = this.element.querySelector('#contact-map-load-btn');
        if (contactBtn) contactBtn.disabled = !hasRun || !contactSelect.value;

        const diffA = this.element.querySelector('#diff-distance-pdb-a-select').value;
        const diffB = this.element.querySelector('#diff-distance-pdb-b-select').value;
        const diffBtn = this.element.querySelector('#diff-distance-load-btn');
        if (diffBtn) diffBtn.disabled = !hasRun || !diffA || !diffB || diffA === diffB;
    }

    populatePaeSelector() {
        const select = this.element.querySelector('#pae-pdb-select');
        const afStructures = this.structures.filter(({ pdbId }) => pdbId.toUpperCase().startsWith('AF-'));
        this._populateStructureOptions(select, afStructures, 'No AlphaFold structures loaded');
        const btn = this.element.querySelector('#pae-load-btn');
        if (btn) btn.disabled = !select.value;
    }

    async loadPae() {
        const pdbId = this.element.querySelector('#pae-pdb-select').value;
        const div = this.element.querySelector('#pae-plotly');
        if (!pdbId) return;

        div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading PAE&hellip;</div>`;
        try {
            const data = await fetchPae(pdbId);
            this.renderPaeHeatmap(data);
        } catch (err) {
            console.error("Failed to load PAE:", err);
            div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">No PAE data available for this structure.</div>`;
        }
    }

    renderPaeHeatmap(data) {
        const div = this.element.querySelector('#pae-plotly');
        if (!div) return;
        if (!Array.isArray(data?.pae) || data.pae.length === 0) {
            div.className = "w-full min-h-[36px]";
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No PAE matrix data returned for this structure.</div>`;
            return;
        }

        div.className = "w-full h-[240px]";
        div.innerHTML = "";
        const trace = {
            z: data.pae,
            type: 'heatmap',
            colorscale: [[0, '#3E5C9A'], [0.5, '#C9A063'], [1, '#B23A3A']],
            showscale: true,
        };
        const layout = {
            height: 240,
            margin: { l: 40, r: 10, t: 10, b: 30 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" },
            yaxis: { autorange: 'reversed' },
        };
        const paePdbId = this.element.querySelector('#pae-pdb-select')?.value || null;
        this._plotSafe(div, [trace], layout, (pt) => {
            const resiA = Number.parseInt(pt.y, 10) + 1;
            const resiB = Number.parseInt(pt.x, 10) + 1;
            if (Number.isFinite(resiA) && Number.isFinite(resiB) && this.onDrawResiduePair) {
                this.onDrawResiduePair({ pdbId: paePdbId, resiA, resiB, isAuthorResi: true });
            }
        });
    }

    // Unlike PAE (AlphaFold-only), GNM flexibility works for any structure
    // source - no external API, just this structure's own coordinates
    // (see flexibility_calculator.calculate_gnm_flexibility) - so every
    // loaded structure is selectable here.
    populateFlexibilitySelector() {
        const select = this.element.querySelector('#flexibility-pdb-select');
        this._populateStructureOptions(select, this.structures);
        const btn = this.element.querySelector('#flexibility-load-btn');
        if (btn) btn.disabled = !select.value;
    }

    async loadFlexibility() {
        const pdbId = this.element.querySelector('#flexibility-pdb-select').value;
        const div = this.element.querySelector('#flexibility-plotly');
        if (!pdbId) return;

        div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading flexibility prediction&hellip;</div>`;
        try {
            const data = await fetchFlexibility(pdbId, this.currentRunId);
            this.renderFlexibilityChart(data.flexibility);
        } catch (err) {
            console.error("Failed to load flexibility prediction:", err);
            div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">${escapeHtml(err.message || 'No flexibility prediction available for this structure.')}</div>`;
        }
    }

    renderFlexibilityChart(flexibility) {
        const div = this.element.querySelector('#flexibility-plotly');
        if (!div) return;
        if (!Array.isArray(flexibility?.residue_numbers) || flexibility.residue_numbers.length === 0) {
            div.className = "w-full min-h-[36px]";
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No flexibility values available for this structure.</div>`;
            return;
        }

        div.className = "w-full h-[240px]";
        div.innerHTML = "";
        const traces = [{
            x: flexibility.residue_numbers,
            y: flexibility.flexibility,
            type: 'scatter',
            mode: 'lines',
            name: 'Predicted flexibility (GNM)',
            line: { color: '#8B5CF6' },
        }];
        // A real crystallographic B-factor, when present, is plotted
        // alongside the prediction as a free sanity comparison - not
        // claimed to be the same measurement, just a real-world reference
        // point on the same chart.
        if (flexibility.b_factor) {
            traces.push({
                x: flexibility.residue_numbers,
                y: flexibility.b_factor,
                type: 'scatter',
                mode: 'lines',
                name: 'Real B-factor',
                yaxis: 'y2',
                line: { color: '#F59E0B', dash: 'dot' },
            });
        }
        const layout = {
            height: 240,
            margin: { l: 40, r: flexibility.b_factor ? 40 : 10, t: 10, b: flexibility.b_factor ? 55 : 35 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" },
            xaxis: { title: 'Residue' },
            yaxis: { title: 'Predicted flexibility (0-1)' },
            yaxis2: flexibility.b_factor ? { title: 'B-factor', overlaying: 'y', side: 'right' } : undefined,
            showlegend: !!flexibility.b_factor,
            legend: { orientation: 'h', y: -0.22 },
        };
        const flexPdbId = this.element.querySelector('#flexibility-pdb-select')?.value || null;
        const flexStruct = this.structures.find(s => s.pdbId === flexPdbId);
        this._plotSafe(div, traces, layout, (pt) => {
            const resi = Number.parseInt(pt.x, 10);
            if (!Number.isFinite(resi)) return;
            const chain = flexStruct?.chain || 'A';
            this._emitAuthorHighlight({ [chain]: [resi] }, flexPdbId);
        });
    }

    populateDiffNarrativeSelectors() {
        const selects = [
            this.element.querySelector('#diff-narrative-pdb-a-select'),
            this.element.querySelector('#diff-narrative-pdb-b-select'),
        ];
        selects.forEach(select => this._populateStructureOptions(select, this.structures));
        if (this.structures.length > 1 && selects[0].value === selects[1].value) {
            selects[1].value = this.structures[1].pdbId;
        }
        this.updateDiffNarrativeButtonState();
    }

    // Looks up the real RMSD value for a structure pair out of the same
    // Plotly heatmap trace already rendered above (server-built via
    // rmsd_analyzer.generate_plotly_heatmap - z/x/y arrays, not a
    // separate fetch).
    _rmsdFor(pdbIdA, pdbIdB) {
        const trace = this.heatmapFig?.data?.[0];
        if (!trace?.z || !trace?.x || !trace?.y) return null;
        const rowIdx = trace.y.indexOf(pdbIdA);
        const colIdx = trace.x.indexOf(pdbIdB);
        if (rowIdx === -1 || colIdx === -1) return null;
        const value = trace.z[rowIdx]?.[colIdx];
        return typeof value === 'number' ? value : null;
    }

    // Independent tmtools-computed pairwise TM-score (tmScoreMatrix), not
    // the Mustang-column-based per-structure score in qualityMetrics.
    _tmScoreFor(pdbIdA, pdbIdB) {
        const matrix = this.tmScoreMatrix;
        if (!matrix?.data || !matrix?.index || !matrix?.columns) return null;
        const rowIdx = matrix.index.indexOf(pdbIdA);
        const colIdx = matrix.columns.indexOf(pdbIdB);
        if (rowIdx === -1 || colIdx === -1) return null;
        const value = matrix.data[rowIdx]?.[colIdx];
        return typeof value === 'number' ? value : null;
    }

    describeStructureDiff() {
        const pdbIdA = this.element.querySelector('#diff-narrative-pdb-a-select').value;
        const pdbIdB = this.element.querySelector('#diff-narrative-pdb-b-select').value;
        const textEl = this.element.querySelector('#diff-narrative-text');
        if (!textEl) return;

        if (!pdbIdA || !pdbIdB || pdbIdA === pdbIdB) {
            textEl.textContent = "Select two different structures to compare.";
            return;
        }

        const rmsd = this._rmsdFor(pdbIdA, pdbIdB);
        if (rmsd === null) {
            textEl.textContent = "No RMSD data available for this pair yet - run alignment first.";
            return;
        }

        let rmsdSentence;
        if (rmsd < 2.0) {
            rmsdSentence = `${pdbIdA} and ${pdbIdB} are structurally very similar (${rmsd.toFixed(2)} Å RMSD).`;
        } else if (rmsd <= 5.0) {
            rmsdSentence = `${pdbIdA} and ${pdbIdB} show moderate structural divergence (${rmsd.toFixed(2)} Å RMSD).`;
        } else {
            rmsdSentence = `${pdbIdA} and ${pdbIdB} are substantially different in shape (${rmsd.toFixed(2)} Å RMSD).`;
        }

        const tmScore = this._tmScoreFor(pdbIdA, pdbIdB);
        let tmSentence = "";
        if (tmScore !== null) {
            // Standard TM-score interpretation cutoffs (Zhang & Skolnick):
            // >0.5 indicates the same fold; below that, likely different folds.
            if (tmScore > 0.9) {
                tmSentence = ` Their independent TM-score of ${tmScore.toFixed(3)} confirms the same fold with high confidence.`;
            } else if (tmScore >= 0.5) {
                tmSentence = ` Their independent TM-score of ${tmScore.toFixed(3)} still indicates the same overall fold.`;
            } else {
                tmSentence = ` Their independent TM-score of ${tmScore.toFixed(3)} suggests these may not share the same fold at all, despite the RMSD above.`;
            }
        }

        textEl.textContent = rmsdSentence + tmSentence;
    }

    async loadContactMap() {
        const pdbId = this.element.querySelector('#contact-map-pdb-select').value;
        const div = this.element.querySelector('#contact-map-plotly');
        if (!this.currentRunId || !pdbId) return;

        div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading contact map&hellip;</div>`;
        try {
            const data = await fetchContactMap(this.currentRunId, pdbId);
            this.renderContactMapHeatmap(data);
        } catch (err) {
            console.error("Failed to load contact map:", err);
            div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Failed to load contact map.</div>`;
        }
    }

    renderContactMapHeatmap(data) {
        const div = this.element.querySelector('#contact-map-plotly');
        if (!div) return;

        if (data.capped) {
            div.innerHTML = `
                <div class="flex items-center justify-center h-full text-secondary font-body-sm text-center px-4">
                    ${escapeHtml(data.residue_count)} residues exceeds the dense-matrix cap - ${escapeHtml(data.contacts?.length ?? 0)} contacts found, too sparse to render as a heatmap here.
                </div>
            `;
            return;
        }
        if (!Array.isArray(data?.matrix) || data.matrix.length === 0) {
            div.className = "w-full min-h-[36px]";
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No contact map matrix available for this structure.</div>`;
            return;
        }

        div.className = "w-full h-[240px]";
        div.innerHTML = "";
        const trace = {
            z: data.matrix,
            type: 'heatmap',
            colorscale: [[0, 'rgba(0,0,0,0)'], [1, '#C9A063']],
            showscale: false,
        };
        const layout = {
            height: 240,
            margin: { l: 40, r: 10, t: 10, b: 30 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" },
            yaxis: { autorange: 'reversed' },
        };
        const contactPdbId = this.element.querySelector('#contact-map-pdb-select')?.value || null;
        this._plotSafe(div, [trace], layout, (pt) => {
            const resiA = Number.parseInt(pt.y, 10) + 1;
            const resiB = Number.parseInt(pt.x, 10) + 1;
            if (Number.isFinite(resiA) && Number.isFinite(resiB) && this.onDrawResiduePair) {
                this.onDrawResiduePair({ pdbId: contactPdbId, resiA, resiB, isAuthorResi: false });
            }
        });
    }

    async loadDifferenceDistance() {
        const pdbIdA = this.element.querySelector('#diff-distance-pdb-a-select').value;
        const pdbIdB = this.element.querySelector('#diff-distance-pdb-b-select').value;
        const div = this.element.querySelector('#diff-distance-plotly');
        if (!this.currentRunId || !pdbIdA || !pdbIdB) return;

        if (pdbIdA === pdbIdB) {
            div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Select two different structures.</div>`;
            return;
        }

        div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Loading difference-distance matrix&hellip;</div>`;
        try {
            const data = await fetchDifferenceDistance(this.currentRunId, pdbIdA, pdbIdB);
            this.renderDifferenceDistanceHeatmap(data);
        } catch (err) {
            console.error("Failed to load difference-distance matrix:", err);
            div.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">Failed to load difference-distance matrix.</div>`;
        }
    }

    renderDifferenceDistanceHeatmap(data) {
        const div = this.element.querySelector('#diff-distance-plotly');
        if (!div) return;

        if (data.capped) {
            div.innerHTML = `
                <div class="flex items-center justify-center h-full text-secondary font-body-sm text-center px-4">
                    ${escapeHtml(data.column_count)} aligned columns exceeds the dense-matrix cap - ${escapeHtml(data.differences?.length ?? 0)} notable shifts (&gt;3&Aring;) found, too sparse to render as a heatmap here.
                </div>
            `;
            return;
        }
        if (!Array.isArray(data?.matrix) || data.matrix.length === 0) {
            div.className = "w-full min-h-[36px]";
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">No difference-distance matrix available for these structures.</div>`;
            return;
        }

        div.className = "w-full h-[240px]";
        div.innerHTML = "";
        const trace = {
            z: data.matrix,
            type: 'heatmap',
            colorscale: 'YlOrRd',
        };
        const layout = {
            height: 240,
            margin: { l: 40, r: 10, t: 10, b: 30 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" },
            yaxis: { autorange: 'reversed' },
        };
        const diffPdbA = this.element.querySelector('#diff-distance-pdb-a-select')?.value || null;
        this._plotSafe(div, [trace], layout, (pt) => {
            const resiA = Number.parseInt(pt.y, 10) + 1;
            const resiB = Number.parseInt(pt.x, 10) + 1;
            if (Number.isFinite(resiA) && Number.isFinite(resiB) && this.onDrawResiduePair) {
                this.onDrawResiduePair({ pdbId: diffPdbA, resiA, resiB, isAuthorResi: false });
            }
        });
    }

    renderPhyloTree() {
        const treeDiv = this.element.querySelector('#phylo-plotly-tree');
        if (!this.treeFig?.data) {
            const msg = this.currentRunId
                ? 'No phylogenetic tree figure available.'
                : 'Run alignment to display interactive dendrogram.';
            treeDiv.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm">${msg}</div>`;
            return;
        }

        treeDiv.innerHTML = "";
        const layout = {
            ...this.treeFig.layout,
            width: undefined, // Responsive
            height: 280,
            margin: { l: 60, r: 20, t: 30, b: 40 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" }
        };
        this._plotSafe(treeDiv, this.treeFig.data, layout);
    }

    renderInsightsList() {
        const insightsList = this.element.querySelector('#analytics-insights-list');
        const insightsEmpty = this.element.querySelector('#analytics-insights-empty');
        insightsList.innerHTML = "";

        if (this.insights?.length > 0) {
            insightsEmpty.classList.add('hidden');
            this.insights.forEach(rawText => {
                const { icon, text } = splitInsightIcon(rawText);
                const li = document.createElement('li');
                li.className = "font-body-sm text-primary border border-border-subtle rounded-md p-2 flex items-start gap-2";
                const iconSvg = icon ? createInsightIconSvg(icon) : null;
                if (iconSvg) {
                    iconSvg.classList.add('text-accent', 'shrink-0', 'mt-0.5');
                    li.appendChild(iconSvg);
                }
                const textSpan = document.createElement('span');
                appendMarkdownLiteBold(textSpan, text);
                li.appendChild(textSpan);
                insightsList.appendChild(li);
            });
        } else if (this.currentRunId) {
            insightsEmpty.textContent = "No automated insights available for this run.";
            insightsEmpty.classList.remove('hidden');
        } else {
            insightsEmpty.textContent = "Run alignment to display automated insights.";
            insightsEmpty.classList.remove('hidden');
        }
    }
}
