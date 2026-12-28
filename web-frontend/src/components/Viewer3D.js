import {
    getAlignmentPdbUrl,
    getReportZipUrl,
    getStructureFileUrl,
    getMorphFramesUrl,
    fetchMutationTolerance,
    fetchAnnotations,
    fetchDisorderPrediction,
    fetchFlexibility,
    fetchPaeDomains,
    fetchVariantLandscape,
} from '../api';
import { getResidueHydrophobicityColor, getResidueChargeColor } from '../utils/interactionRenderers';
import {
    renderColorLegendBar,
    renderResidueInspectorCard,
    renderStoryTourOverlay,
} from '../utils/viewerOverlays';
import { onExperienceModeChange } from '../utils/experienceMode';
import { doesEventCompleteMissionStep, renderMissionOverlayInto } from '../proteinMissions';
import { showToast } from '../utils/toast';
import { escapeHtml } from '../escapeHtml';

const CHAIN_COLORS = ['#8B5CF6', '#06B6D4', '#EC4899', '#A3E635', '#FB923C', '#2DD4BF', '#38BDF8', '#F472B6'];

function colorForIndex(i) {
    return CHAIN_COLORS[i % CHAIN_COLORS.length];
}

const STYLE_OPTIONS = [
    { key: 'cartoon', label: 'Cartoon' },
    { key: 'stick', label: 'Stick' },
    { key: 'ballstick', label: 'Ball & Stick' },
    { key: 'sphere', label: 'Sphere' },
    { key: 'line', label: 'Line' },
    { key: 'cross', label: 'Cross / Wire' },
];

const COLOR_SCHEME_OPTIONS = [
    { key: 'chain', label: 'Chain identity', group: 'General', title: 'Colors each structure or chain a distinct color - always available.' },
    { key: 'secondary', label: 'Secondary structure', group: 'General', title: 'Colors by backbone secondary structure (helix/sheet/coil) - always available.' },
    { key: 'spectrum', label: 'Spectrum (N→C)', group: 'General', title: 'Colors along a rainbow gradient from N-terminus to C-terminus - always available.' },
    { key: 'element', label: 'Element (CPK)', group: 'General', title: 'Standard chemical element coloring (carbon, nitrogen, oxygen, sulfur).' },
    { key: 'hydrophobicity', label: 'Hydrophobicity (Water-shy)', group: 'Physicochemical', title: 'Kyte-Doolittle scale: warm greasy core vs cool water-loving surface.' },
    { key: 'charge', label: 'Electrostatics / Charge', group: 'Physicochemical', title: 'Colors positively charged (blue), negatively charged (red), and neutral residues.' },
    { key: 'bfactor', label: 'Thermal B-factor', group: 'Physicochemical', title: 'Colors atoms by crystallographic mobility / temperature factor.' },
    { key: 'confidence', label: 'pLDDT Confidence', group: 'Prediction-derived', title: 'Requires an AlphaFold- or ESM Atlas-sourced structure in the run.' },
    { key: 'pae-domains', label: 'PAE-derived domains', group: 'Prediction-derived', title: 'Requires an AlphaFold-sourced structure in the run (needs its real PAE matrix).' },
    { key: 'flexibility', label: 'Predicted flexibility (GNM)', group: 'Prediction-derived', title: "Real-time Gaussian Network Model prediction computed from the structure's coordinates." },
    { key: 'missense', label: 'Mutation tolerance (AlphaMissense)', group: 'External annotation', title: 'Requires a resolvable UniProt accession for the structure.' },
    { key: 'domain', label: 'InterPro domains', group: 'External annotation', title: 'Requires a resolvable UniProt accession for the structure.' },
    { key: 'disorder', label: 'Sequence disorder (MobiDB)', group: 'External annotation', title: 'Requires a resolvable UniProt accession for the structure.' },
    { key: 'clinical-variants', label: 'Clinical variants (ClinVar)', group: 'External annotation', title: 'Colors documented human clinical variants: Pathogenic (crimson), VUS (amber), Benign (emerald).' },
];

const DOMAIN_COLORS = ['#38BDF8', '#F472B6', '#84CC16', '#A78BFA', '#FB7185', '#2DD4BF', '#FBBF24', '#60A5FA'];

function colorForDomainIndex(i) {
    return DOMAIN_COLORS[i % DOMAIN_COLORS.length];
}

const HIGHLIGHT_COLOR = '#F59E0B';
const LARGE_SURFACE_ATOM_WARNING = 18000;
const MEGA_STRUCTURE_ATOM_THRESHOLD = 25000;

export class Viewer3D {
    element = null;
    viewer = null;
    currentRunId = null;
    isSurfaceVisible = false;
    surfaceType = 'SAS';
    surfaceOpacity = 0.45;
    surfaceColorMode = 'white';

    structures = [];
    singleModelChains = [];
    hiddenKeys = new Set();
    rmsdDf = null;

    defaultStyle = 'cartoon';
    currentStyle = 'cartoon';
    currentColorScheme = 'chain';
    showHetatms = true;
    showWaters = false;
    fastBackboneMode = false;
    _autoFastBackbone = false;
    _loadToken = 0;
    _loadAbortController = null;
    canvasBg = '#050608';
    hudHidden = false;
    isOrthographic = false;
    pinMeasurements = false;

    loadedAtomCount = 0;
    loadedResidueCount = 0;
    _initialCameraView = null;

    missenseScoresByPdbId = {};
    domainColorsByPdbId = {};
    disorderScoresByPdbId = {};
    flexibilityScoresByPdbId = {};
    paeDomainColorsByPdbId = {};
    clinicalVariantTiersByPdbId = {};
    residueMapsByPdbId = {};

    interactionMode = 'inspect';
    inspectLabelHandle = null;
    lastInspectedAtom = null;
    measurePoints = [];
    measureHandles = [];

    isSpinning = false;
    isMorphing = false;
    activeTour = null;
    activeTourStep = 0;

    ensembleModelCount = 1;
    ensembleFrameIndex = 0;
    isEnsemblePlaying = false;
    isEnsembleBundled = false;
    rawSinglePdbData = null;
    rawSingleFormat = 'pdb';

    customTourDraft = null;
    isStoryBuilderOpen = false;
    activeMission = null;
    activeMissionStep = 0;
    isMissionCompleted = false;

    constructor(props = {}) {
        this.onAtomSelect = props.onAtomSelect || null;
        this.onQuickPreviewPdb = props.onQuickPreviewPdb || null;
        this.onFetchClinvar = props.onFetchClinvar || null;
        this.onCopyViewPermalink = props.onCopyViewPermalink || null;
        this._unsubscribeMode = onExperienceModeChange(() => {
            this._refreshColorLegend();
            if (this.lastInspectedAtom) {
                this._renderInspectorOverlay(this.lastInspectedAtom);
            }
            if (this.activeTour) {
                this._renderTourOverlay();
            }
        });
    }

    render() {
        const div = document.createElement('div');
        div.className = "flex-1 panel-raised shadow-panel rounded-lg flex flex-col overflow-visible relative [&:fullscreen]:rounded-none [&:fullscreen]:overflow-hidden";
        div.innerHTML = `
            <!-- Viewport Header -->
            <div id="viewer-toolbar" class="relative z-40 px-3.5 py-2.5 border-b border-border flex flex-col gap-1.5 bg-surface rounded-t-lg">
                <div class="flex flex-wrap justify-between items-center gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <h3 id="viewer-title-heading" class="font-body-md text-body-sm font-semibold text-primary truncate">3D Molecular Viewer</h3>
                        <span id="viewer-mode-badge" class="px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider bg-surface-raised border border-border-subtle text-secondary shrink-0" title="Click any residue on the 3D model to inspect it">Inspect mode</span>
                    </div>
                    <div class="flex gap-1 items-center flex-wrap">
                        <details id="viewer-style-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Representation Style" aria-label="Representation Style">
                                <span class="material-symbols-outlined text-[15px]">view_in_ar</span>
                                <span class="font-label-sm text-[11px]" id="viewer-style-label">Style</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute left-0 top-full mt-1 z-50 bg-surface border border-border rounded-md shadow-panel p-1 flex flex-col gap-0.5 min-w-[145px]">
                                ${STYLE_OPTIONS.map(o => `
                                    <button data-style="${o.key}" class="viewer-style-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors">${o.label}</button>
                                `).join('')}
                            </div>
                        </details>
                        <details id="viewer-colorscheme-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Color Scheme" aria-label="Color Scheme">
                                <span class="material-symbols-outlined text-[15px]">palette</span>
                                <span class="font-label-sm text-[11px]" id="viewer-color-label">Color</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute left-0 lg:left-auto lg:right-0 top-full mt-1 z-50 bg-surface border border-border rounded-md shadow-panel p-1 flex flex-col gap-0.5 min-w-[235px] max-w-[calc(100vw-2rem)] max-h-[65vh] overflow-y-auto">
                                ${(() => {
                                    let lastGroup = null;
                                    return COLOR_SCHEME_OPTIONS.map(o => {
                                        const groupHeaderHtml = o.group !== lastGroup
                                            ? `<span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider px-2 pt-1.5 pb-0.5 ${lastGroup === null ? '' : 'mt-1 border-t border-border-subtle'}">${o.group}</span>`
                                            : '';
                                        lastGroup = o.group;
                                        return `
                                    ${groupHeaderHtml}
                                    <button data-scheme="${o.key}" title="${o.title}" class="viewer-colorscheme-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary" ${o.key === 'confidence' ? 'disabled' : ''}>${o.label}</button>
                                `;
                                    }).join('');
                                })()}
                            </div>
                        </details>
                        <button id="btn-toggle-surface" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Toggle Molecular Surface" aria-label="Toggle Surface">
                            <span class="material-symbols-outlined text-[15px]">blur_on</span>
                            <span class="font-label-sm text-[11px]">Surface</span>
                        </button>
                        <details id="viewer-studio-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Scene Layers, Slice Clipping &amp; Publication Figure Studio" aria-label="3D Studio Tools">
                                <span class="material-symbols-outlined text-[15px]">tune</span>
                                <span class="font-label-sm text-[11px]">Studio</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute right-0 top-full mt-1 z-50 bg-surface border border-border rounded-lg shadow-panel p-3 flex flex-col gap-3 w-[275px] max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto text-[11px]">
                                <div class="flex flex-col gap-1.5">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Molecular Layers</span>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Show bound ligands / drugs</span>
                                        <input id="chk-show-hetatms" type="checkbox" checked class="accent-accent"/>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Show water molecules (HOH)</span>
                                        <input id="chk-show-waters" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary" title="Renders C-alpha trace only for smooth FPS on giant complexes">
                                        <span>Fast backbone trace (large files)</span>
                                        <input id="chk-fast-backbone" type="checkbox" class="accent-accent"/>
                                    </label>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Surface &amp; Pocket Slice</span>
                                    <div class="grid grid-cols-2 gap-1.5">
                                        <select id="select-surface-type" aria-label="Surface calculation type" class="bg-surface-raised border border-border-subtle rounded px-1.5 py-1 text-primary font-mono text-[11px]">
                                            <option value="SAS">SAS (Solvent)</option>
                                            <option value="SES">SES (Molecular)</option>
                                            <option value="VDW">VDW (Fast)</option>
                                        </select>
                                        <select id="select-surface-color" aria-label="Surface coloring mode" class="bg-surface-raised border border-border-subtle rounded px-1.5 py-1 text-primary font-mono text-[11px]">
                                            <option value="white">Translucent White</option>
                                            <option value="hydrophobicity">Hydrophobicity</option>
                                            <option value="charge">Electrostatics</option>
                                        </select>
                                    </div>
                                    <label class="flex flex-col gap-0.5 text-secondary">
                                        <span class="flex justify-between"><span>Surface opacity</span><span id="label-surface-opacity" class="font-mono">45%</span></span>
                                        <input id="slider-surface-opacity" type="range" min="15" max="95" value="45" class="w-full accent-accent"/>
                                    </label>
                                    <label class="flex flex-col gap-0.5 text-secondary">
                                        <span class="flex justify-between"><span>Front slice (clip inside)</span><span id="label-slab-clip" class="font-mono">Off</span></span>
                                        <input id="slider-slab-clip" type="range" min="0" max="80" value="0" class="w-full accent-accent"/>
                                    </label>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Camera &amp; Measurements</span>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Orthographic projection</span>
                                        <input id="chk-ortho-camera" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Pin multiple measurements</span>
                                        <input id="chk-pin-measurements" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <div class="flex gap-1.5">
                                        <button type="button" id="btn-zoom-in" class="btn-secondary flex-1 py-1 rounded text-[11px]">Zoom +</button>
                                        <button type="button" id="btn-zoom-out" class="btn-secondary flex-1 py-1 rounded text-[11px]">Zoom −</button>
                                        <button type="button" id="btn-clear-annotations" class="btn-secondary flex-1 py-1 rounded text-[11px]" title="Clear all labels, measurements &amp; highlights">Clear</button>
                                    </div>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Publication Figure Studio</span>
                                    <label class="flex items-center justify-between text-primary">
                                        <span>Canvas theme</span>
                                        <select id="select-canvas-bg" aria-label="Canvas background color" class="bg-surface-raised border border-border-subtle rounded px-1.5 py-1 text-primary font-mono text-[11px]">
                                            <option value="#050608">Dark Obsidian</option>
                                            <option value="#FFFFFF">Paper White</option>
                                            <option value="#1E293B">Presentation Slate</option>
                                        </select>
                                    </label>
                                    <label class="flex items-center justify-between cursor-pointer text-primary">
                                        <span>Hide HUD overlays</span>
                                        <input id="chk-hide-hud" type="checkbox" class="accent-accent"/>
                                    </label>
                                    <button type="button" id="btn-screenshot-hidpi" class="btn-primary py-1.5 px-2.5 rounded font-label-sm text-[11px] flex items-center justify-center gap-1">
                                        <span class="material-symbols-outlined text-[14px]">high_quality</span>
                                        <span>Export 2× Publication PNG</span>
                                    </button>
                                </div>
                                <div class="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                                    <span class="font-label-sm text-secondary uppercase tracking-wider">Share &amp; Story Studio</span>
                                    <button type="button" id="btn-copy-view-link" class="btn-secondary py-1.5 px-2.5 rounded font-label-sm text-[11px] flex items-center justify-center gap-1">
                                        <span class="material-symbols-outlined text-[14px]">link</span>
                                        <span>Copy 3D View Link</span>
                                    </button>
                                    <button type="button" id="btn-open-story-builder" class="btn-secondary py-1.5 px-2.5 rounded font-label-sm text-[11px] flex items-center justify-center gap-1">
                                        <span class="material-symbols-outlined text-[14px]">auto_stories</span>
                                        <span>Author Custom 3D Story</span>
                                    </button>
                                </div>
                            </div>
                        </details>
                    </div>
                </div>
                <div class="flex flex-wrap justify-between gap-1.5 items-center pt-1.5 border-t border-border-subtle">
                    <div class="flex items-center gap-0.5">
                        <button id="btn-toggle-measure" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Toggle Measurement Mode (M)" aria-label="Toggle Measurement Mode">
                            <span class="material-symbols-outlined text-[15px]">straighten</span>
                            <span class="font-label-sm text-[11px]">Measure</span>
                        </button>
                        <button id="btn-toggle-morph" disabled class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary flex items-center gap-1" title="Play Morph Animation (2-structure alignments only)" aria-label="Play Morph Animation">
                            <span class="material-symbols-outlined text-[15px]">movie</span>
                            <span class="font-label-sm text-[11px]">Morph</span>
                        </button>
                        <button id="btn-toggle-spin" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Toggle Auto-Spin (S)" aria-label="Toggle Auto-Spin">
                            <span class="material-symbols-outlined text-[15px]">autorenew</span>
                            <span class="font-label-sm text-[11px]">Spin</span>
                        </button>
                    </div>
                    <div class="flex items-center gap-0.5">
                        <button id="btn-reset-view" class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Reset View, Highlights &amp; Center (R)" aria-label="Reset View">
                            <span class="material-symbols-outlined text-[15px]">center_focus_strong</span>
                            <span class="font-label-sm text-[11px]">Reset</span>
                        </button>
                        <details id="viewer-camera-picker" class="group relative">
                            <summary class="px-2 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors cursor-pointer select-none flex items-center gap-1 list-none [&::-webkit-details-marker]:hidden" title="Camera Orientation Presets" aria-label="Camera Orientation Presets">
                                <span class="material-symbols-outlined text-[15px]">videocam</span>
                                <span class="font-label-sm text-[11px]">Camera</span>
                                <span class="material-symbols-outlined text-[13px] group-open:rotate-180 transition-transform">expand_more</span>
                            </summary>
                            <div class="absolute right-0 top-full mt-1 z-50 bg-surface border border-border rounded-md shadow-panel p-1 flex flex-col gap-0.5 min-w-[145px]">
                                <button data-camera-preset="front" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Front (Default)</span>
                                    <span class="font-mono text-[10px] text-muted">+Z</span>
                                </button>
                                <button data-camera-preset="back" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Back</span>
                                    <span class="font-mono text-[10px] text-muted">180° Y</span>
                                </button>
                                <button data-camera-preset="top" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Top</span>
                                    <span class="font-mono text-[10px] text-muted">90° X</span>
                                </button>
                                <button data-camera-preset="bottom" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Bottom</span>
                                    <span class="font-mono text-[10px] text-muted">-90° X</span>
                                </button>
                                <button data-camera-preset="side" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Side</span>
                                    <span class="font-mono text-[10px] text-muted">90° Y</span>
                                </button>
                                <div class="w-full h-px bg-border-subtle my-0.5"></div>
                                <button data-camera-preset="center" class="viewer-camera-option text-left px-2 py-1 rounded-sm font-label-sm text-label-sm text-secondary hover:text-primary hover:bg-surface-raised transition-colors flex items-center justify-between">
                                    <span>Center &amp; Fit</span>
                                    <span class="font-mono text-[10px] text-muted">Fit</span>
                                </button>
                            </div>
                        </details>
                        <button id="btn-screenshot" class="px-1.5 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center gap-1" title="Download Screenshot (PNG)" aria-label="Download Screenshot (PNG)">
                            <span class="material-symbols-outlined text-[15px]">photo_camera</span>
                            <span class="font-label-sm text-[11px]">PNG</span>
                        </button>
                        <div class="h-4 w-px bg-border-subtle mx-0.5" aria-hidden="true"></div>
                        <button id="btn-download-pdb" disabled class="px-1.5 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary flex items-center gap-1" title="Download Active Structure / Superimposed PDB" aria-label="Download Structure PDB">
                            <span class="material-symbols-outlined text-[15px]">download_for_offline</span>
                            <span class="font-label-sm text-[11px]">PDB</span>
                        </button>
                        <button id="btn-download-zip" disabled class="px-1.5 py-1 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-secondary flex items-center gap-1" title="Download Complete Alignment Bundle (ZIP)" aria-label="Download Complete Alignment Bundle (ZIP)">
                            <span class="material-symbols-outlined text-[15px]">folder_zip</span>
                            <span class="font-label-sm text-[11px]">ZIP</span>
                        </button>
                        <button id="btn-toggle-fullscreen" class="p-1.5 rounded-md hover:bg-surface-raised text-secondary hover:text-primary transition-colors flex items-center" title="Toggle Fullscreen (F)" aria-label="Toggle Fullscreen">
                            <span class="material-symbols-outlined text-[15px]">fullscreen</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- 3D Canvas Area -->
            <div id="3d-canvas-container" class="flex-grow relative z-10 bg-bg overflow-hidden min-h-[280px] rounded-b-lg">
                <div id="viewer-canvas-3dmol" class="w-full h-full absolute inset-0 z-0"></div>

                <!-- Loading indicator for single or superimposed 3D loads -->
                <div id="viewer-loading-overlay" role="status" aria-live="polite" class="hidden absolute inset-0 z-20 items-center justify-center bg-bg/70 backdrop-blur-xs pointer-events-none">
                    <div class="px-4 py-2.5 rounded-lg bg-surface border border-border shadow-panel flex items-center gap-2 text-body-sm text-primary">
                        <span class="animate-spin material-symbols-outlined text-[18px] text-accent">sync</span>
                        <span id="viewer-loading-text">Loading 3D coordinates…</span>
                    </div>
                </div>

                <!-- Inline error + retry state so failed fetches never leave a blank black void -->
                <div id="viewer-error-banner" role="alert" aria-live="assertive" class="hidden absolute inset-x-6 top-1/2 -translate-y-1/2 z-20 p-4 rounded-lg bg-surface border border-error/40 shadow-panel flex-col items-center text-center gap-2">
                    <span class="material-symbols-outlined text-[22px] text-error">error</span>
                    <span id="viewer-error-text" class="font-body-sm text-body-sm text-primary">Failed to load 3D structure.</span>
                    <button type="button" id="viewer-retry-btn" class="btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm">Retry Load</button>
                </div>

                <!-- Placeholder shown before any structure is loaded -->
                <div id="ambient-placeholder" class="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none z-5 px-8 text-center">
                    <span class="material-symbols-outlined text-[28px] text-muted">deployed_code</span>
                    <span class="font-body-sm text-body-sm text-muted max-w-xs">Add 1 structure to explore in 3D right away, or 2+ structures to run a 3D superposition</span>
                    <div id="ambient-quick-samples" class="flex flex-wrap justify-center gap-1.5 pointer-events-auto">
                        <button type="button" data-sample-pdb="1EMA" class="ambient-sample-btn px-2.5 py-1 rounded-full bg-surface border border-border-subtle hover:border-accent text-[11px] font-label-sm text-secondary hover:text-primary transition-colors">Glowing Jellyfish (1EMA)</button>
                        <button type="button" data-sample-pdb="4HHB" class="ambient-sample-btn px-2.5 py-1 rounded-full bg-surface border border-border-subtle hover:border-accent text-[11px] font-label-sm text-secondary hover:text-primary transition-colors">Hemoglobin (4HHB)</button>
                        <button type="button" data-sample-pdb="3RFM" class="ambient-sample-btn px-2.5 py-1 rounded-full bg-surface border border-border-subtle hover:border-accent text-[11px] font-label-sm text-secondary hover:text-primary transition-colors">Caffeine Receptor (3RFM)</button>
                    </div>
                </div>

                <!-- HUD: dynamic per-structure / per-chain legend with visibility toggles -->
                <div id="hud-structure-legend" class="viewer-hud-panel hidden absolute top-3 left-3 bg-surface/95 border border-border px-2.5 py-1.5 rounded-md flex flex-col gap-1 z-10 max-w-[235px] max-h-[195px] overflow-y-auto"></div>

                <!-- HUD: RMSD readout (aligned multi-structure state only) -->
                <div id="hud-rmsd-container" class="viewer-hud-panel hidden absolute top-3 right-3 bg-surface/95 border border-border px-3 py-2 rounded-md flex flex-col items-end z-10 font-mono max-h-[200px] overflow-y-auto"></div>

                <!-- HUD: Color scale & molecular size legend (bottom-left) -->
                <div id="hud-color-legend" class="viewer-hud-panel hidden absolute bottom-3 left-3 bg-surface/90 border border-border-subtle px-2.5 py-1.5 rounded-md z-10 max-w-[235px]"></div>
            </div>

            <!-- Docked Story Tour / Ensemble Scrubber / Residue Inspector Drawer (below canvas so 3D protein & HUD stay unobstructed) -->
            <div id="viewer-bottom-drawer" class="relative z-20 shrink-0 rounded-b-lg">
                <div id="hud-mission-tracker" class="hidden bg-surface border-t border-accent/40 p-3 flex flex-col gap-1.5"></div>
                <div id="hud-story-builder" class="hidden bg-surface border-t border-accent/40 p-3 flex flex-col gap-2"></div>
                <div id="hud-ensemble-player" class="hidden bg-surface border-t border-border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5"></div>
                <div id="hud-story-tour" class="hidden bg-surface border-t border-accent/40 p-3.5 rounded-b-lg flex flex-col gap-2 max-h-[245px] overflow-y-auto"></div>
                <div id="hud-inspect-card" class="hidden bg-surface border-t border-border p-3 rounded-b-lg flex flex-col gap-1.5 max-h-[245px] overflow-y-auto"></div>
            </div>
        `;
        this.element = div;
        this.setupEventListeners();
        this._renderEmptyHUD();
        this._updateStylePickerUI();
        this._updateColorSchemePopoverUI();
        return div;
    }

    init3Dmol() {
        const container = this.element.querySelector('#viewer-canvas-3dmol');
        if (!container) return;

        container.innerHTML = "";
        try {
            this.viewer = $3Dmol.createViewer(container, {
                defaultcolors: $3Dmol.rasmolElementColors,
                preserveDrawingBuffer: true,
            });
            this.viewer.setBackgroundColor(this.canvasBg);
        } catch (err) {
            console.error("3D viewer failed to initialize (3Dmol.js may not have loaded):", err);
            this.viewer = null;
            container.innerHTML = `<div class="flex items-center justify-center h-full text-secondary font-body-sm text-center px-4">3D viewer failed to load — check your connection and reload the page.</div>`;
            return;
        }

        this._onWindowResize = () => {
            if (this.viewer) this.viewer.resize();
        };
        window.addEventListener('resize', this._onWindowResize);
    }

    setDefaultStyle(style) {
        if (!STYLE_OPTIONS.some(o => o.key === style)) return;
        this.defaultStyle = style;
        if (this.structures.length === 0) {
            this.currentStyle = style;
            this._updateStylePickerUI();
        }
    }

    setupEventListeners() {
        const toggleSurfaceBtn = this.element.querySelector('#btn-toggle-surface');
        const resetViewBtn = this.element.querySelector('#btn-reset-view');

        this.element.querySelectorAll('.viewer-style-option').forEach(btn => {
            btn.addEventListener('click', () => {
                this.setStyleRepresentation(btn.dataset.style);
                this.element.querySelector('#viewer-style-picker').open = false;
            });
        });

        this.element.querySelectorAll('.viewer-colorscheme-option').forEach(btn => {
            btn.addEventListener('click', () => {
                void this.setColorScheme(btn.dataset.scheme);
                this.element.querySelector('#viewer-colorscheme-picker').open = false;
            });
        });

        this.element.querySelectorAll('.ambient-sample-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const sampleId = btn.dataset.samplePdb;
                if (sampleId && this.onQuickPreviewPdb) {
                    this.onQuickPreviewPdb(sampleId);
                } else if (sampleId) {
                    void this.loadSingleStructure(sampleId);
                }
            });
        });

        toggleSurfaceBtn.addEventListener('click', () => {
            this.toggleSurface();
        });

        resetViewBtn.addEventListener('click', () => {
            this.resetView();
        });

        this.element.querySelectorAll('.viewer-camera-option').forEach(btn => {
            btn.addEventListener('click', () => {
                this.setCameraPreset(btn.dataset.cameraPreset);
                const picker = this.element.querySelector('#viewer-camera-picker');
                if (picker) picker.open = false;
            });
        });

        this.element.querySelector('#btn-toggle-spin').addEventListener('click', () => {
            this.toggleSpin();
        });

        this.element.querySelector('#btn-toggle-morph').addEventListener('click', () => {
            if (this.isMorphing) {
                this.stopMorph();
            } else if (this.structures.length === 2 && this.currentRunId) {
                void this.loadMorph(this.structures[0].pdbId, this.structures[1].pdbId);
            }
        });

        this.element.querySelector('#btn-toggle-fullscreen').addEventListener('click', () => {
            if (!document.fullscreenElement) {
                this.element.requestFullscreen();
            } else {
                document.exitFullscreen();
            }
        });

        this.element.addEventListener('fullscreenchange', () => {
            const isFs = document.fullscreenElement === this.element;
            const btn = this.element.querySelector('#btn-toggle-fullscreen');
            btn.querySelector('.material-symbols-outlined').textContent = isFs ? 'fullscreen_exit' : 'fullscreen';
            btn.classList.toggle('bg-surface-raised', isFs);
            btn.classList.toggle('text-primary', isFs);
            requestAnimationFrame(() => { if (this.viewer) this.viewer.resize(); });
            setTimeout(() => { if (this.viewer) this.viewer.resize(); }, 150);
        });

        this.element.querySelector('#btn-toggle-measure').addEventListener('click', () => {
            this.toggleMeasureMode();
        });

        this.element.querySelector('#btn-screenshot').addEventListener('click', () => {
            this.downloadScreenshot(1);
        });

        this.element.querySelector('#btn-download-pdb').addEventListener('click', () => {
            if (this.currentRunId) {
                window.open(getAlignmentPdbUrl(this.currentRunId), '_blank');
            } else if (this.structures.length === 1 && this.structures[0]?.pdbId) {
                window.open(getStructureFileUrl(this.structures[0].pdbId, undefined, true), '_blank');
            }
        });

        this.element.querySelector('#btn-download-zip').addEventListener('click', () => {
            if (this.currentRunId) {
                window.open(getReportZipUrl(this.currentRunId), '_blank');
            }
        });

        this._setupStudioControls();
        this._wireDropdownDismiss();
    }

    _wireDropdownDismiss() {
        const pickers = Array.from(this.element.querySelectorAll('details'));
        pickers.forEach((picker) => {
            picker.addEventListener('toggle', () => {
                if (!picker.open) return;
                pickers.forEach((other) => {
                    if (other !== picker) other.open = false;
                });
            });
        });

        this._onDocClickClosePickers = (e) => {
            if (!this.element) return;
            pickers.forEach((picker) => {
                if (picker.open && !picker.contains(e.target)) {
                    picker.open = false;
                }
            });
        };

        this._onDocKeyClosePickers = (e) => {
            if (e.key !== 'Escape' || !this.element) return;
            pickers.forEach((picker) => { picker.open = false; });
        };

        document.addEventListener('click', this._onDocClickClosePickers);
        document.addEventListener('keydown', this._onDocKeyClosePickers);
    }

    _syncBottomDrawer() {
        const canvasContainer = this.element?.querySelector('[id="3d-canvas-container"]');
        const slots = ['#hud-mission-tracker', '#hud-story-builder', '#hud-ensemble-player', '#hud-story-tour', '#hud-inspect-card'];
        const hasDrawerContent = slots.some(sel => {
            const el = this.element?.querySelector(sel);
            return Boolean(el && !el.classList.contains('hidden'));
        });
        if (canvasContainer) {
            canvasContainer.classList.toggle('rounded-b-lg', !hasDrawerContent);
        }
        requestAnimationFrame(() => {
            if (this.viewer) this.viewer.resize();
        });
    }

    destroy() {
        this._loadAbortController?.abort();
        if (this._onWindowResize) {
            window.removeEventListener('resize', this._onWindowResize);
        }
        if (this._onDocClickClosePickers) {
            document.removeEventListener('click', this._onDocClickClosePickers);
        }
        if (this._onDocKeyClosePickers) {
            document.removeEventListener('keydown', this._onDocKeyClosePickers);
        }
        this._unsubscribeMode?.();
    }

    resetView() {
        this._clearMeasurement();
        this._clearInspectLabel();
        this._hideInspectorOverlay();
        this.hiddenKeys.clear();
        this.resetCartoonStyles();
        if (this.currentRunId) {
            this._renderHUD();
        } else if (this.structures[0]) {
            this._renderSingleStructureHUD(this.structures[0].pdbId);
        }
        this.setCameraPreset('center');
    }

    _setupStudioControls() {
        const el = this.element;
        el.querySelector('#chk-show-hetatms')?.addEventListener('change', (e) => {
            this.showHetatms = e.target.checked;
            this.resetCartoonStyles();
        });
        el.querySelector('#chk-show-waters')?.addEventListener('change', (e) => {
            this.showWaters = e.target.checked;
            this.resetCartoonStyles();
        });
        el.querySelector('#chk-fast-backbone')?.addEventListener('change', (e) => {
            this.fastBackboneMode = e.target.checked;
            this._autoFastBackbone = false;
            this.resetCartoonStyles();
        });
        el.querySelector('#select-surface-type')?.addEventListener('change', (e) => {
            this.surfaceType = e.target.value;
            if (this.isSurfaceVisible) this._rebuildSurface();
        });
        el.querySelector('#select-surface-color')?.addEventListener('change', (e) => {
            this.surfaceColorMode = e.target.value;
            if (this.isSurfaceVisible) this._rebuildSurface();
        });
        el.querySelector('#slider-surface-opacity')?.addEventListener('input', (e) => {
            const pct = Number.parseInt(e.target.value, 10);
            this.surfaceOpacity = pct / 100;
            const lbl = el.querySelector('#label-surface-opacity');
            if (lbl) lbl.textContent = `${pct}%`;
            if (this.isSurfaceVisible) this._rebuildSurface();
        });
        el.querySelector('#slider-slab-clip')?.addEventListener('input', (e) => {
            const pct = Number.parseInt(e.target.value, 10);
            const lbl = el.querySelector('#label-slab-clip');
            if (lbl) lbl.textContent = pct === 0 ? 'Off' : `${pct}%`;
            if (!this.viewer) return;
            if (pct === 0) {
                this.viewer.setSlab?.(-500, 500);
            } else {
                const span = this._getModelHalfSpan();
                const near = -span + ((pct / 100) * span * 1.35);
                this.viewer.setSlab?.(near, Math.max(500, span * 4));
            }
            this.viewer.render();
        });
        el.querySelector('#chk-ortho-camera')?.addEventListener('change', (e) => {
            this.isOrthographic = e.target.checked;
            if (this.viewer?.setProjection) {
                this.viewer.setProjection(this.isOrthographic ? 'orthographic' : 'perspective');
                this.viewer.render();
            }
        });
        el.querySelector('#chk-pin-measurements')?.addEventListener('change', (e) => {
            this.pinMeasurements = e.target.checked;
        });
        el.querySelector('#btn-zoom-in')?.addEventListener('click', () => {
            if (this.viewer?.zoom) {
                this.viewer.zoom(1.25);
                this.viewer.render();
            }
        });
        el.querySelector('#btn-zoom-out')?.addEventListener('click', () => {
            if (this.viewer?.zoom) {
                this.viewer.zoom(0.8);
                this.viewer.render();
            }
        });
        el.querySelector('#btn-clear-annotations')?.addEventListener('click', () => {
            this._clearMeasurement();
            this._clearInspectLabel();
            this._hideInspectorOverlay();
            this.resetCartoonStyles();
        });
        el.querySelector('#select-canvas-bg')?.addEventListener('change', (e) => {
            this.canvasBg = e.target.value;
            if (this.viewer) {
                this.viewer.setBackgroundColor(this.canvasBg);
                this.viewer.render();
            }
        });
        el.querySelector('#chk-hide-hud')?.addEventListener('change', (e) => {
            this.hudHidden = e.target.checked;
            el.querySelectorAll('.viewer-hud-panel').forEach(p => {
                p.style.visibility = this.hudHidden ? 'hidden' : 'visible';
            });
        });
        el.querySelector('#btn-screenshot-hidpi')?.addEventListener('click', () => {
            this.downloadScreenshot(2);
            const picker = el.querySelector('#viewer-studio-picker');
            if (picker) picker.open = false;
        });
        el.querySelector('#btn-copy-view-link')?.addEventListener('click', () => {
            const picker = el.querySelector('#viewer-studio-picker');
            if (picker) picker.open = false;
            this.onCopyViewPermalink?.();
        });
        el.querySelector('#btn-open-story-builder')?.addEventListener('click', () => {
            const picker = el.querySelector('#viewer-studio-picker');
            if (picker) picker.open = false;
            this.openStoryBuilder();
        });
    }

    toggleSurface(forceState) {
        if (!this.viewer) return;
        const nextState = typeof forceState === 'boolean' ? forceState : !this.isSurfaceVisible;
        const toggleSurfaceBtn = this.element?.querySelector('#btn-toggle-surface');

        if (!nextState) {
            this.viewer.removeAllSurfaces();
            this.isSurfaceVisible = false;
        } else {
            if (this.loadedAtomCount > LARGE_SURFACE_ATOM_WARNING && this.surfaceType !== 'VDW') {
                this.surfaceType = 'VDW';
                const sel = this.element?.querySelector('#select-surface-type');
                if (sel) sel.value = 'VDW';
                showToast(`Large structure (${this.loadedAtomCount.toLocaleString('en-US')} atoms): switched to fast VDW surface to keep 3D smooth.`, 'info');
            }
            this._rebuildSurface();
            this.isSurfaceVisible = true;
        }
        toggleSurfaceBtn?.classList.toggle('bg-surface-raised', this.isSurfaceVisible);
        toggleSurfaceBtn?.classList.toggle('text-primary', this.isSurfaceVisible);
        toggleSurfaceBtn?.setAttribute('aria-pressed', String(this.isSurfaceVisible));
        this.viewer.render();
        this._notifyMissionEvent({ type: 'surface', visible: this.isSurfaceVisible });
    }

    _getModelHalfSpan() {
        const model = this.viewer?.getModel?.();
        const atoms = model?.selectedAtoms?.({}) || [];
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        for (const a of atoms) {
            if (typeof a.x !== 'number') continue;
            minX = Math.min(minX, a.x);
            maxX = Math.max(maxX, a.x);
            minY = Math.min(minY, a.y);
            maxY = Math.max(maxY, a.y);
            minZ = Math.min(minZ, a.z);
            maxZ = Math.max(maxZ, a.z);
        }
        if (!Number.isFinite(minX)) return 50;
        return Math.max(15, Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.55);
    }

    _rebuildSurface() {
        if (!this.viewer) return;
        this.viewer.removeAllSurfaces();
        const typeMap = {
            SAS: $3Dmol?.SurfaceType?.SAS ?? 1,
            SES: $3Dmol?.SurfaceType?.SES ?? 3,
            VDW: $3Dmol?.SurfaceType?.VDW ?? 0,
        };
        const surfType = typeMap[this.surfaceType] ?? typeMap.SAS;
        const styleSpec = { opacity: this.surfaceOpacity };
        if (this.surfaceColorMode === 'hydrophobicity') {
            styleSpec.colorfunc = (atom) => getResidueHydrophobicityColor(atom.resn);
        } else if (this.surfaceColorMode === 'charge') {
            styleSpec.colorfunc = (atom) => getResidueChargeColor(atom.resn);
        } else {
            styleSpec.colorscheme = 'whiteCarbon';
        }
        this.viewer.addSurface(surfType, styleSpec);
        this.viewer.render();
    }

    _updateStylePickerUI() {
        this.element?.querySelectorAll('.viewer-style-option').forEach(btn => {
            const active = btn.dataset.style === this.currentStyle;
            btn.classList.toggle('bg-surface-raised', active);
            btn.classList.toggle('text-primary', active);
        });
        const labelEl = this.element?.querySelector('#viewer-style-label');
        const activeOpt = STYLE_OPTIONS.find(o => o.key === this.currentStyle);
        if (labelEl && activeOpt) {
            labelEl.textContent = this.structures.length > 0 ? activeOpt.label : 'Style';
        }
    }

    _updateColorSchemePopoverUI() {
        this.element?.querySelectorAll('.viewer-colorscheme-option').forEach(btn => {
            const scheme = btn.dataset.scheme;
            if (scheme === 'confidence') {
                btn.disabled = !this.hasPlddtStructures();
            }
            if (scheme === 'pae-domains') {
                btn.disabled = !this.hasAlphaFoldStructures();
            }
            const active = scheme === this.currentColorScheme;
            btn.classList.toggle('bg-surface-raised', active);
            btn.classList.toggle('text-primary', active);
        });
        const colorEl = this.element?.querySelector('#viewer-color-label');
        const activeScheme = COLOR_SCHEME_OPTIONS.find(o => o.key === this.currentColorScheme);
        if (colorEl && activeScheme) {
            colorEl.textContent = this.structures.length > 0 && this.currentColorScheme !== 'chain'
                ? activeScheme.label.split(' ')[0]
                : 'Color';
        }
        this._refreshColorLegend();
    }

    _refreshColorLegend() {
        const legendBar = this.element?.querySelector('#hud-color-legend');
        if (!legendBar) return;
        if (this.structures.length === 0) {
            legendBar.classList.add('hidden');
            return;
        }
        legendBar.classList.remove('hidden');
        renderColorLegendBar(legendBar, this.currentColorScheme, this.loadedAtomCount, this.loadedResidueCount);
    }

    setStyleRepresentation(style) {
        this.currentStyle = style;
        this._updateStylePickerUI();
        this.resetCartoonStyles();
        this._notifyMissionEvent({ type: 'style', style });
    }

    _effectiveChainFor(structure) {
        if (structure.sourceChain && structure.sourceChain !== '?') return structure.sourceChain;
        if (!this.currentRunId && this.singleModelChains.length > 0) return this.singleModelChains[0];
        return undefined;
    }

    _scoreCacheKey(structure) {
        const chain = this._effectiveChainFor(structure) || 'ALL';
        return `${structure.pdbId}:${chain}`;
    }

    _authorResiFor(structure, atomResi) {
        if (!this.currentRunId || !structure?.pdbId) return atomResi;
        const mapped = this.residueMapsByPdbId?.[structure.pdbId]?.aligned_to_author?.[String(atomResi)];
        return mapped ?? atomResi;
    }

    _alignedResiFor(structure, authorResi) {
        if (!this.currentRunId || !structure?.pdbId) return authorResi;
        const mapped = this.residueMapsByPdbId?.[structure.pdbId]?.author_to_aligned?.[String(authorResi)];
        return mapped ?? authorResi;
    }

    async setColorScheme(scheme) {
        this.currentColorScheme = scheme;
        const schemeToken = (this._colorSchemeToken = (this._colorSchemeToken || 0) + 1);
        const structSnapshot = this.structures.map(s => s.pdbId).join(',');
        this._updateColorSchemePopoverUI();
        const loaders = {
            missense: () => this.loadMissenseScores(),
            domain: () => this.loadDomainColors(),
            disorder: () => this.loadDisorderScores(),
            flexibility: () => this.loadFlexibilityScores(),
            'pae-domains': () => this.loadPaeDomainColors(),
            'clinical-variants': () => this.loadClinicalVariantColors(),
        };
        if (loaders[scheme]) {
            await loaders[scheme]();
            const currentSnapshot = this.structures.map(s => s.pdbId).join(',');
            if (this._colorSchemeToken !== schemeToken || this.currentColorScheme !== scheme || currentSnapshot !== structSnapshot) {
                return;
            }
        }
        this.resetCartoonStyles();
        this._notifyMissionEvent({ type: 'colorScheme', scheme });
    }

    async loadMissenseScores() {
        const missing = this.structures.filter(s => !(this._scoreCacheKey(s) in this.missenseScoresByPdbId));
        if (missing.length === 0) return;

        await Promise.all(missing.map(async (structure) => {
            const key = this._scoreCacheKey(structure);
            try {
                const chain = this._effectiveChainFor(structure);
                const data = await fetchMutationTolerance(structure.pdbId, chain);
                this.missenseScoresByPdbId[key] = data.tolerance?.per_residue_average || {};
            } catch (err) {
                console.error(`Failed to load mutation tolerance for ${structure.pdbId}:`, err);
                this.missenseScoresByPdbId[key] = {};
            }
        }));
    }

    async loadDomainColors() {
        const missing = this.structures.filter(s => !(this._scoreCacheKey(s) in this.domainColorsByPdbId));
        if (missing.length === 0) return;

        await Promise.all(missing.map(async (structure) => {
            const key = this._scoreCacheKey(structure);
            try {
                const chain = this._effectiveChainFor(structure);
                const data = await fetchAnnotations(structure.pdbId, chain);
                const domains = data.annotation?.domains || [];
                const colorMap = {};
                domains.forEach((domain, i) => {
                    const residues = (chain ? domain.highlight_chains?.[chain] : null) || Object.values(domain.highlight_chains || {})[0];
                    (residues || []).forEach(resi => {
                        colorMap[resi] = colorForDomainIndex(i);
                    });
                });
                this.domainColorsByPdbId[key] = colorMap;
            } catch (err) {
                console.error(`Failed to load domain annotation for ${structure.pdbId}:`, err);
                this.domainColorsByPdbId[key] = {};
            }
        }));
    }

    async loadDisorderScores() {
        const missing = this.structures.filter(s => !(this._scoreCacheKey(s) in this.disorderScoresByPdbId));
        if (missing.length === 0) return;

        await Promise.all(missing.map(async (structure) => {
            const key = this._scoreCacheKey(structure);
            try {
                const chain = this._effectiveChainFor(structure);
                const data = await fetchDisorderPrediction(structure.pdbId, chain);
                this.disorderScoresByPdbId[key] = data.disorder?.per_residue_score || {};
            } catch (err) {
                console.error(`Failed to load disorder prediction for ${structure.pdbId}:`, err);
                this.disorderScoresByPdbId[key] = {};
            }
        }));
    }

    _disorderColorPartFor(structure) {
        const scores = this.disorderScoresByPdbId[this._scoreCacheKey(structure)];
        if (!scores || Object.keys(scores).length === 0) {
            return { color: structure.color };
        }
        return {
            colorfunc: (atom) => {
                const authorResi = this._authorResiFor(structure, atom.resi);
                const score = scores[authorResi];
                return score === undefined ? '#4B5563' : this._missenseColorForScore(score);
            },
        };
    }

    async loadFlexibilityScores() {
        const flexKeyFor = (s) => `${s.pdbId}:${this.currentRunId || 'single'}`;
        const missing = this.structures.filter(s => !(flexKeyFor(s) in this.flexibilityScoresByPdbId));
        if (missing.length === 0) return;

        await Promise.all(missing.map(async (structure) => {
            const key = flexKeyFor(structure);
            try {
                const data = await fetchFlexibility(structure.pdbId, this.currentRunId);
                const { residue_numbers, flexibility } = data.flexibility || {};
                const scores = {};
                (residue_numbers || []).forEach((resi, i) => {
                    scores[resi] = flexibility[i];
                });
                this.flexibilityScoresByPdbId[key] = scores;
            } catch (err) {
                console.error(`Failed to load flexibility prediction for ${structure.pdbId}:`, err);
                this.flexibilityScoresByPdbId[key] = {};
                showToast(`Could not compute GNM flexibility for ${structure.pdbId}.`, 'info');
            }
        }));
    }

    _flexibilityColorPartFor(structure) {
        const scores = this.flexibilityScoresByPdbId[`${structure.pdbId}:${this.currentRunId || 'single'}`];
        if (!scores || Object.keys(scores).length === 0) {
            return { color: structure.color };
        }
        return {
            colorfunc: (atom) => {
                const authorResi = this._authorResiFor(structure, atom.resi);
                const score = scores[authorResi];
                return score === undefined ? '#4B5563' : this._missenseColorForScore(score);
            },
        };
    }

    _domainColorPartFor(structure) {
        const colors = this.domainColorsByPdbId[this._scoreCacheKey(structure)];
        if (!colors || Object.keys(colors).length === 0) {
            return { color: structure.color };
        }
        return {
            colorfunc: (atom) => colors[this._authorResiFor(structure, atom.resi)] ?? '#4B5563',
        };
    }

    async loadPaeDomainColors() {
        const missing = this.structures.filter(
            s => (s.pdbId || '').toUpperCase().startsWith('AF-') && !(s.pdbId in this.paeDomainColorsByPdbId)
        );
        if (missing.length === 0) return;

        await Promise.all(missing.map(async (structure) => {
            try {
                const data = await fetchPaeDomains(structure.pdbId);
                const colorMap = {};
                (data.domains || []).forEach((residues, i) => {
                    residues.forEach(resi => {
                        colorMap[resi] = colorForDomainIndex(i);
                    });
                });
                this.paeDomainColorsByPdbId[structure.pdbId] = colorMap;
            } catch (err) {
                console.error(`Failed to load PAE domain split for ${structure.pdbId}:`, err);
                this.paeDomainColorsByPdbId[structure.pdbId] = {};
            }
        }));
    }

    _paeDomainsColorPartFor(structure) {
        const colors = this.paeDomainColorsByPdbId[structure.pdbId];
        if (!colors || Object.keys(colors).length === 0) {
            return { color: structure.color };
        }
        return {
            colorfunc: (atom) => colors[this._authorResiFor(structure, atom.resi)] ?? '#4B5563',
        };
    }

    async loadClinicalVariantColors() {
        const missing = this.structures.filter(s => !(this._scoreCacheKey(s) in this.clinicalVariantTiersByPdbId));
        if (missing.length === 0) return;

        await Promise.all(missing.map(async (structure) => {
            const key = this._scoreCacheKey(structure);
            try {
                const chain = this._effectiveChainFor(structure);
                const data = await fetchVariantLandscape(structure.pdbId, chain);
                this.clinicalVariantTiersByPdbId[key] = data.variants?.per_residue || {};
            } catch (err) {
                console.error(`Failed to load clinical variants for ${structure.pdbId}:`, err);
                this.clinicalVariantTiersByPdbId[key] = {};
            }
        }));
    }

    _clinicalVariantsColorPartFor(structure) {
        const perResidue = this.clinicalVariantTiersByPdbId[this._scoreCacheKey(structure)];
        if (!perResidue || Object.keys(perResidue).length === 0) {
            return { color: structure.color };
        }
        const tierPalette = {
            pathogenic: '#EF4444',
            vus: '#F59E0B',
            benign: '#10B981',
            unclassified: '#60A5FA',
        };
        return {
            colorfunc: (atom) => {
                const entry = perResidue[this._authorResiFor(structure, atom.resi)];
                if (!entry) return '#4B5563';
                return tierPalette[entry.tier] || '#60A5FA';
            },
        };
    }

    toggleSpin() {
        if (!this.viewer) return;
        this.isSpinning = !this.isSpinning;
        this.viewer.spin(this.isSpinning ? 'y' : false);
        const btn = this.element.querySelector('#btn-toggle-spin');
        btn.classList.toggle('bg-surface-raised', this.isSpinning);
        btn.classList.toggle('text-primary', this.isSpinning);
        btn.setAttribute('aria-pressed', String(this.isSpinning));
    }

    _updateMorphButtonUI() {
        const btn = this.element?.querySelector('#btn-toggle-morph');
        if (!btn) return;
        btn.disabled = !(this.structures.length === 2 && this.currentRunId);
        btn.classList.toggle('bg-surface-raised', this.isMorphing);
        btn.classList.toggle('text-primary', this.isMorphing);
        btn.setAttribute('aria-pressed', String(this.isMorphing));
    }

    _updateDownloadButtonsUI() {
        const pdbBtn = this.element?.querySelector('#btn-download-pdb');
        const zipBtn = this.element?.querySelector('#btn-download-zip');
        const hasRun = Boolean(this.currentRunId);
        const hasSingle = Boolean(!hasRun && this.structures.length === 1 && this.structures[0]?.pdbId);
        if (pdbBtn) pdbBtn.disabled = !(hasRun || hasSingle);
        if (zipBtn) zipBtn.disabled = !hasRun;
    }

    async loadMorph(pdbIdA, pdbIdB, numFrames = 20) {
        if (!this.viewer || !this.currentRunId) return;
        try {
            const response = await fetch(getMorphFramesUrl(this.currentRunId, pdbIdA, pdbIdB, numFrames));
            if (!response.ok) {
                throw new Error(`Failed to fetch morph frames: ${response.statusText}`);
            }
            const pdbData = await response.text();

            this.viewer.clear();
            this.viewer.addModelsAsFrames(pdbData, "pdb");
            this.viewer.setStyle({}, { sphere: { scale: 0.4, colorscheme: 'whiteCarbon' } });
            this.viewer.zoomTo();
            this.viewer.animate({ loop: "forward", interval: 80, reps: 0 });
            this.isMorphing = true;
            this._updateMorphButtonUI();
        } catch (err) {
            console.error("Error loading morph animation:", err);
            showToast(`Could not load morph animation: ${err.message}`, 'error');
        }
    }

    stopMorph() {
        if (!this.viewer) return;
        this.viewer.stopAnimate();
        this.isMorphing = false;
        this._updateMorphButtonUI();
        void this._reloadSuperpositionView();
    }

    async _reloadSuperpositionView() {
        if (!this.viewer || !this.currentRunId) return;
        try {
            const response = await fetch(getAlignmentPdbUrl(this.currentRunId));
            if (!response.ok) return;
            const pdbData = await response.text();

            this.viewer.clear();
            this.viewer.addModel(pdbData, "pdb");
            this._applyAllLoadedStyles();
            this._wireClickHandler();
            this.viewer.zoomTo();
            this.viewer.render();
        } catch (err) {
            console.error("Error restoring superposition view after morph:", err);
        }
    }

    setCameraPreset(preset) {
        if (!this.viewer) return;
        if (this._initialCameraView && typeof this.viewer.setView === 'function') {
            this.viewer.setView(this._initialCameraView);
        }
        switch (preset) {
            case 'front':
                this.viewer.zoomTo();
                break;
            case 'back':
                this.viewer.zoomTo();
                this.viewer.rotate(180, 'y');
                break;
            case 'top':
                this.viewer.zoomTo();
                this.viewer.rotate(90, 'x');
                break;
            case 'bottom':
                this.viewer.zoomTo();
                this.viewer.rotate(-90, 'x');
                break;
            case 'side':
                this.viewer.zoomTo();
                this.viewer.rotate(90, 'y');
                break;
            case 'center':
            default:
                this.viewer.zoomTo();
                break;
        }
        this.viewer.render();
    }

    downloadScreenshot(scaleFactor = 1) {
        if (!this.viewer) return;
        const container = this.element?.querySelector('#viewer-canvas-3dmol');
        let prevWidth = null;
        let prevHeight = null;
        if (scaleFactor > 1 && container && container.clientWidth > 0 && container.clientHeight > 0) {
            prevWidth = container.style.width;
            prevHeight = container.style.height;
            container.style.width = `${container.clientWidth * scaleFactor}px`;
            container.style.height = `${container.clientHeight * scaleFactor}px`;
            this.viewer.resize?.();
        }

        this.viewer.render();
        const dataUri = this.viewer.pngURI();

        if (scaleFactor > 1 && container && prevWidth !== null) {
            container.style.width = prevWidth;
            container.style.height = prevHeight;
            this.viewer.resize?.();
            this.viewer.render();
        }

        const pdbIdPart = (this.structures.length > 0
            ? this.structures.map(s => s.pdbId).join('_')
            : 'structure'
        ).replace(/[^A-Za-z0-9_.-]/g, '_');
        const suffix = scaleFactor > 1 ? `_${scaleFactor}x` : '';
        const a = document.createElement('a');
        a.href = dataUri;
        a.download = `structscope_${pdbIdPart}${suffix}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();

        const btn = this.element?.querySelector('#btn-screenshot');
        if (btn) {
            const originalHtml = btn.innerHTML;
            btn.innerHTML = `<span class="material-symbols-outlined text-[16px] text-success">check</span><span class="font-label-sm text-[11px] text-success">Saved</span>`;
            setTimeout(() => {
                if (btn) btn.innerHTML = originalHtml;
            }, 1500);
        }
    }

    _buildStructures(pdbIds, chainSelections) {
        return pdbIds.map((pdbId, i) => ({
            pdbId,
            mustangChain: String.fromCodePoint(65 + i),
            sourceChain: chainSelections?.[pdbId] || '?',
            color: colorForIndex(i),
        }));
    }

    _sizeParamsFor(rep) {
        switch (rep) {
            case 'stick': return { radius: 0.25 };
            case 'sphere': return { scale: 0.3 };
            case 'line': return { linewidth: 2 };
            case 'cross': return { linewidth: 2, radius: 0.45 };
            case 'cartoon':
            default: return {};
        }
    }

    _computeRange(values) {
        let min = Infinity;
        let max = -Infinity;
        for (const v of values) {
            if (typeof v !== 'number' || Number.isNaN(v)) continue;
            if (v < min) min = v;
            if (v > max) max = v;
        }
        return { min, max };
    }

    _plddtColorPartFor(structure) {
        if (!this._isPlddtStructure(structure.pdbId)) {
            return { color: structure.color };
        }
        const model = this.viewer?.getModel();
        if (!model) return { color: structure.color };

        const atoms = model.selectedAtoms(this._selectorFor(structure));
        const values = atoms.map(a => a.b).filter(v => typeof v === 'number');
        if (values.length === 0) return { color: structure.color };

        const { min, max } = this._computeRange(values);
        const upper = max <= 1.01 ? 1 : 100;
        const lower = Math.min(min, 0);
        return { colorscheme: { prop: 'b', gradient: 'roygb', min: lower, max: Math.max(lower + 0.01, upper) } };
    }

    _bfactorColorPartFor(structure) {
        const model = this.viewer?.getModel();
        if (!model) return { colorscheme: { prop: 'b', gradient: 'rwb', min: 10, max: 60 } };
        const atoms = model.selectedAtoms(this._selectorFor(structure));
        const values = atoms.map(a => a.b).filter(v => typeof v === 'number');
        if (values.length === 0) return { color: structure.color };
        const { min, max } = this._computeRange(values);
        return { colorscheme: { prop: 'b', gradient: 'rwb', min, max: Math.max(min + 1, max) } };
    }

    _missenseColorForScore(score) {
        const t = Math.max(0, Math.min(1, score));
        const from = { r: 0x22, g: 0xC5, b: 0x5E };
        const to = { r: 0xB2, g: 0x3A, b: 0x3A };
        const mix = (a, b) => Math.round(a + (b - a) * t);
        return `#${[mix(from.r, to.r), mix(from.g, to.g), mix(from.b, to.b)]
            .map(v => v.toString(16).padStart(2, '0'))
            .join('')}`;
    }

    _missenseColorPartFor(structure) {
        const scores = this.missenseScoresByPdbId[this._scoreCacheKey(structure)];
        if (!scores || Object.keys(scores).length === 0) {
            return { color: structure.color };
        }
        return {
            colorfunc: (atom) => {
                const score = scores[this._authorResiFor(structure, atom.resi)];
                return score === undefined ? '#4B5563' : this._missenseColorForScore(score);
            },
        };
    }

    _colorPartFor(structure) {
        switch (this.currentColorScheme) {
            case 'secondary':
                return { colorscheme: 'ssPyMOL' };
            case 'spectrum':
                return { colorscheme: 'spectrum' };
            case 'element':
                return { colorscheme: 'Jmol' };
            case 'hydrophobicity':
                return { colorfunc: (atom) => getResidueHydrophobicityColor(atom.resn) };
            case 'charge':
                return { colorfunc: (atom) => getResidueChargeColor(atom.resn) };
            case 'bfactor':
                return this._bfactorColorPartFor(structure);
            case 'confidence':
                return this._plddtColorPartFor(structure);
            case 'missense':
                return this._missenseColorPartFor(structure);
            case 'domain':
                return this._domainColorPartFor(structure);
            case 'disorder':
                return this._disorderColorPartFor(structure);
            case 'flexibility':
                return this._flexibilityColorPartFor(structure);
            case 'pae-domains':
                return this._paeDomainsColorPartFor(structure);
            case 'clinical-variants':
                return this._clinicalVariantsColorPartFor(structure);
            case 'chain':
            default:
                return { color: structure.color };
        }
    }

    _dimColor(hex, t) {
        const bgHex = (this.canvasBg || '#050608').replace('#', '');
        const bgN = Number.parseInt(bgHex, 16);
        const bg = Number.isNaN(bgN)
            ? { r: 0x05, g: 0x06, b: 0x08 }
            : { r: (bgN >> 16) & 0xff, g: (bgN >> 8) & 0xff, b: bgN & 0xff };
        const n = Number.parseInt(hex.replace('#', ''), 16);
        const r = (n >> 16) & 0xff;
        const g = (n >> 8) & 0xff;
        const b = n & 0xff;
        const mix = (c, bgC) => Math.round(c + (bgC - c) * t);
        return `#${[mix(r, bg.r), mix(g, bg.g), mix(b, bg.b)]
            .map(v => v.toString(16).padStart(2, '0'))
            .join('')}`;
    }

    _styleFor(structure, { opacity = 0.85 } = {}) {
        if (this.fastBackboneMode) {
            const colorPart = this._colorPartFor(structure);
            return { cartoon: { ...colorPart, opacity, style: 'trace', thickness: 0.3 } };
        }
        const rep = this.currentStyle;
        let colorPart = this._colorPartFor(structure);
        if ((rep === 'line' || rep === 'cross') && opacity < 0.85 && colorPart.color) {
            colorPart = { color: this._dimColor(colorPart.color, 1 - opacity / 0.85) };
        }
        if (rep === 'ballstick') {
            return {
                stick: { ...colorPart, opacity, radius: 0.16 },
                sphere: { ...colorPart, opacity, scale: 0.26 },
            };
        }
        return { [rep]: { ...colorPart, opacity, ...this._sizeParamsFor(rep) } };
    }

    _setLoadingOverlay(isVisible, text = 'Loading 3D coordinates…') {
        const overlay = this.element?.querySelector('#viewer-loading-overlay');
        const label = this.element?.querySelector('#viewer-loading-text');
        if (label) label.textContent = text;
        if (overlay) {
            overlay.classList.toggle('hidden', !isVisible);
            overlay.classList.toggle('flex', isVisible);
        }
    }

    _showErrorBanner(message, onRetry) {
        const banner = this.element?.querySelector('#viewer-error-banner');
        const textEl = this.element?.querySelector('#viewer-error-text');
        const retryBtn = this.element?.querySelector('#viewer-retry-btn');
        if (!banner) return;
        if (textEl) textEl.textContent = message;
        banner.classList.remove('hidden');
        banner.classList.add('flex');
        if (retryBtn) {
            const freshBtn = retryBtn.cloneNode(true);
            retryBtn.replaceWith(freshBtn);
            freshBtn.addEventListener('click', () => {
                this._hideErrorBanner();
                if (onRetry) onRetry();
            });
        }
    }

    _hideErrorBanner() {
        const banner = this.element?.querySelector('#viewer-error-banner');
        if (banner) {
            banner.classList.add('hidden');
            banner.classList.remove('flex');
        }
    }

    _inspectLoadedModelMetrics() {
        this.loadedAtomCount = 0;
        this.loadedResidueCount = 0;
        this.singleModelChains = [];
        const model = this.viewer?.getModel?.();
        if (!model || typeof model.selectedAtoms !== 'function') return;

        const atoms = model.selectedAtoms({}) || [];
        this.loadedAtomCount = atoms.length;
        const resSet = new Set();
        const chainSet = new Set();
        atoms.forEach(a => {
            if (a.chain) chainSet.add(a.chain);
            if (!a.hetflag) resSet.add(`${a.chain || ''}:${a.resi}`);
        });
        this.loadedResidueCount = resSet.size;
        this.singleModelChains = [...chainSet];

        if (this.loadedAtomCount > MEGA_STRUCTURE_ATOM_THRESHOLD && !this.fastBackboneMode) {
            this.fastBackboneMode = true;
            this._autoFastBackbone = true;
            const chk = this.element?.querySelector('#chk-fast-backbone');
            if (chk) chk.checked = true;
            showToast(`Mega-structure loaded (${this.loadedAtomCount.toLocaleString('en-US')} atoms). Enabled Fast Backbone Trace for smooth 3D rotation.`, 'info');
        } else if (this.loadedAtomCount <= MEGA_STRUCTURE_ATOM_THRESHOLD && this._autoFastBackbone) {
            this.fastBackboneMode = false;
            this._autoFastBackbone = false;
            const chk = this.element?.querySelector('#chk-fast-backbone');
            if (chk) chk.checked = false;
        }
    }

    _applyAllLoadedStyles({ opacity = 0.85 } = {}) {
        if (!this.viewer) return;
        const isSingleMode = !this.currentRunId && this.structures.length === 1 && this.structures[0]?.mustangChain === null;

        if (isSingleMode) {
            const single = this.structures[0];
            this.viewer.setStyle({}, this._styleFor(single, { opacity }));

            if (this.singleModelChains.length > 1 && this.currentColorScheme === 'chain') {
                this.singleModelChains.forEach((chainId, idx) => {
                    if (this.hiddenKeys.has(`chain:${chainId}`)) {
                        this.viewer.setStyle({ chain: chainId }, {});
                    } else {
                        const pseudo = { ...single, color: colorForIndex(idx) };
                        this.viewer.setStyle({ chain: chainId }, this._styleFor(pseudo, { opacity }));
                    }
                });
            } else if (this.singleModelChains.length >= 1) {
                this.singleModelChains.forEach((chainId) => {
                    if (this.hiddenKeys.has(`chain:${chainId}`)) {
                        this.viewer.setStyle({ chain: chainId }, {});
                    }
                });
            }

            this._overlayHetatmsAndFallback();
            this._overlayClinicalVariantSpheres(isSingleMode);
            return;
        }

        this.structures.forEach(s => {
            const key = `struct:${s.pdbId}:${s.mustangChain}`;
            if (this.hiddenKeys.has(key)) {
                this.viewer.setStyle(this._selectorFor(s), {});
            } else {
                this.viewer.setStyle(this._selectorFor(s), this._styleFor(s, { opacity }));
            }
        });
        this._overlayHetatmsAndFallback();
        this._overlayClinicalVariantSpheres(false);
    }

    _overlayClinicalVariantSpheres(isSingleMode) {
        if (this.currentColorScheme !== 'clinical-variants' || !this.viewer?.addStyle) return;
        this.structures.forEach(s => {
            const perResidue = this.clinicalVariantTiersByPdbId[this._scoreCacheKey(s)] || {};
            const pathogenicResi = Object.entries(perResidue)
                .filter(([, entry]) => entry?.tier === 'pathogenic')
                .map(([resi]) => Number.parseInt(resi, 10))
                .filter(Number.isFinite)
                .map(authorResi => (isSingleMode ? authorResi : this._alignedResiFor(s, authorResi)));
            if (pathogenicResi.length === 0) return;

            const chain = isSingleMode ? this._effectiveChainFor(s) : s.mustangChain;
            const sel = chain
                ? { chain, resi: pathogenicResi, atom: 'CA' }
                : { resi: pathogenicResi, atom: 'CA' };
            this.viewer.addStyle(sel, { sphere: { color: '#EF4444', scale: 0.55, opacity: 0.92 } });
        });
    }

    _overlayHetatmsAndFallback() {
        if (!this.viewer || typeof this.viewer.addStyle !== 'function') return;

        const model = this.viewer.getModel?.();
        if (!model || typeof model.selectedAtoms !== 'function') return;

        const allAtoms = model.selectedAtoms({}) || [];
        const hasRealAtoms = allAtoms.some(a => a.atom || a.elem || typeof a.x === 'number');
        if (!hasRealAtoms) return;

        const backboneAtoms = model.selectedAtoms({ atom: ['CA', 'P', "C4'"] }) || [];
        const hasBackbone = backboneAtoms.length > 0;
        if (this.currentStyle === 'cartoon' && !hasBackbone) {
            this.viewer.addStyle({}, { stick: { radius: 0.22, colorscheme: 'Jmol' } });
        }

        const hetAtoms = model.selectedAtoms({ hetflag: true, not: { resn: 'HOH' } }) || [];
        if (hetAtoms.length > 0) {
            if (this.showHetatms || !hasBackbone) {
                this.viewer.addStyle(
                    { hetflag: true, not: { resn: 'HOH' } },
                    { stick: { radius: 0.24, colorscheme: 'Jmol' } }
                );
                this.viewer.addStyle(
                    { hetflag: true, bonds: 0, not: { resn: 'HOH' } },
                    { sphere: { scale: 0.35, colorscheme: 'Jmol' } }
                );
            } else {
                this.viewer.setStyle({ hetflag: true, not: { resn: 'HOH' } }, {});
            }
        }

        const waterAtoms = model.selectedAtoms({ resn: 'HOH' }) || [];
        if (waterAtoms.length > 0) {
            if (this.showWaters) {
                this.viewer.addStyle(
                    { resn: 'HOH' },
                    { sphere: { scale: 0.22, color: '#38BDF8', opacity: 0.65 } }
                );
            } else {
                this.viewer.setStyle({ resn: 'HOH' }, {});
            }
        }
    }

    _renderEmptyHUD() {
        const legend = this.element.querySelector('#hud-structure-legend');
        const rmsdBox = this.element.querySelector('#hud-rmsd-container');
        const heading = this.element.querySelector('#viewer-title-heading');
        if (heading) heading.textContent = '3D Molecular Viewer';
        this._updateMorphButtonUI();
        this._updateDownloadButtonsUI();
        this._refreshColorLegend();
        if (legend) {
            legend.classList.add('hidden');
            legend.innerHTML = `<span class="font-label-sm text-label-sm text-muted font-mono">No structures loaded</span>`;
        }
        if (rmsdBox) {
            rmsdBox.classList.add('hidden');
            rmsdBox.innerHTML = `
                <span class="font-label-sm text-label-sm text-secondary uppercase">Global RMSD</span>
                <span class="font-headline-md text-headline-md text-success font-semibold">-- Å</span>
            `;
        }
    }

    _renderHUD() {
        const legend = this.element.querySelector('#hud-structure-legend');
        const rmsdBox = this.element.querySelector('#hud-rmsd-container');
        const heading = this.element.querySelector('#viewer-title-heading');
        if (heading) heading.textContent = 'Superposition Viewer';
        this._updateMorphButtonUI();
        this._updateDownloadButtonsUI();
        this._refreshColorLegend();
        legend?.classList.remove('hidden');
        rmsdBox?.classList.remove('hidden');

        legend.innerHTML = this.structures.map(s => {
            const key = `struct:${s.pdbId}:${s.mustangChain}`;
            const hidden = this.hiddenKeys.has(key);
            return `
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0 ${hidden ? 'opacity-40' : ''}">
                    <div class="w-2 h-2 rounded-full shrink-0" style="background-color: ${s.color};"></div>
                    <span class="font-label-sm text-label-sm text-primary font-mono truncate">${escapeHtml(s.pdbId)} (Chain ${escapeHtml(s.sourceChain)})</span>
                </div>
                <button type="button" data-toggle-vis="${escapeHtml(key)}" class="hud-vis-toggle text-secondary hover:text-primary shrink-0" title="${hidden ? 'Show structure' : 'Hide structure'}" aria-label="Toggle visibility for ${escapeHtml(s.pdbId)}">
                    <span class="material-symbols-outlined text-[14px]">${hidden ? 'visibility_off' : 'visibility'}</span>
                </button>
            </div>
        `;
        }).join('');

        this._wireHudVisibilityButtons(legend);

        if (this.structures.length <= 2 || !this.rmsdDf) {
            const rmsdValue = this._meanRmsd();
            rmsdBox.innerHTML = `
                <span class="font-label-sm text-label-sm text-secondary uppercase">Global RMSD</span>
                <span class="font-headline-md text-headline-md text-success font-semibold">${rmsdValue}</span>
            `;
            return;
        }

        const pairs = this._pairwiseRmsdRows();
        rmsdBox.innerHTML = `
            <span class="font-label-sm text-label-sm text-secondary uppercase mb-1">Pairwise RMSD</span>
            <div class="flex flex-col gap-1 items-end">
                ${pairs.map(p => `
                    <div class="flex items-center gap-2 text-body-sm">
                        <span class="text-secondary">${escapeHtml(p.a)} &harr; ${escapeHtml(p.b)}</span>
                        <span class="text-success font-semibold">${p.value.toFixed(2)} Å</span>
                    </div>
                `).join('')}
            </div>
        `;
    }

    _wireHudVisibilityButtons(legendContainer) {
        legendContainer?.querySelectorAll('.hud-vis-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.toggleVis;
                if (!key) return;
                if (this.hiddenKeys.has(key)) {
                    this.hiddenKeys.delete(key);
                } else {
                    this.hiddenKeys.add(key);
                }
                this._applyAllLoadedStyles();
                this.viewer?.render();
                if (this.currentRunId) {
                    this._renderHUD();
                } else if (this.structures[0]) {
                    this._renderSingleStructureHUD(this.structures[0].pdbId);
                }
            });
        });
    }

    _pairwiseRmsdRows() {
        if (!this.rmsdDf?.index || !this.rmsdDf?.data) return [];
        const { index, data } = this.rmsdDf;
        const rows = [];
        for (let i = 0; i < index.length; i++) {
            for (let j = i + 1; j < index.length; j++) {
                rows.push({ a: index[i], b: index[j], value: data[i][j] });
            }
        }
        return rows;
    }

    _meanRmsd() {
        const pairs = this._pairwiseRmsdRows();
        if (pairs.length === 0) return '-- Å';
        const mean = pairs.reduce((sum, p) => sum + p.value, 0) / pairs.length;
        return `${mean.toFixed(2)} Å`;
    }

    _detectStructureFormat(text) {
        const trimmed = (text || '').trimStart();
        if (trimmed.startsWith('data_')) return 'cif';
        const firstCodeLine = trimmed.split('\n').find(l => l.trim() && !l.trim().startsWith('#')) || '';
        if (firstCodeLine.startsWith('data_') || trimmed.includes('_atom_site.')) return 'cif';
        return 'pdb';
    }

    _countStructureModels(text, format) {
        if (!text) return 1;
        if (format === 'pdb') {
            const matches = text.match(/^MODEL\s+\d+/gm);
            return matches && matches.length > 1 ? matches.length : 1;
        }
        return 1;
    }

    _hideEnsemblePlayer() {
        this.ensembleModelCount = 1;
        this.ensembleFrameIndex = 0;
        this.isEnsemblePlaying = false;
        this.isEnsembleBundled = false;
        this.rawSinglePdbData = null;
        const bar = this.element?.querySelector('#hud-ensemble-player');
        if (bar) {
            bar.classList.add('hidden');
            bar.innerHTML = '';
        }
        this._syncBottomDrawer();
    }

    _renderEnsemblePlayer() {
        const bar = this.element?.querySelector('#hud-ensemble-player');
        if (!bar || this.ensembleModelCount <= 1) return;
        bar.classList.remove('hidden');
        bar.innerHTML = '';

        const left = document.createElement('div');
        left.className = 'flex items-center gap-2';

        const badge = document.createElement('span');
        badge.className = 'px-1.5 py-0.5 rounded bg-accent-muted text-accent font-mono text-[10px] font-semibold uppercase';
        badge.textContent = `Ensemble · ${this.ensembleModelCount} States`;
        left.appendChild(badge);

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.id = 'ensemble-play-btn';
        playBtn.disabled = this.isEnsembleBundled;
        playBtn.className = 'px-2 py-0.5 rounded border border-border-subtle bg-surface-raised hover:border-accent font-label-sm text-[11px] text-primary disabled:opacity-40 transition-colors';
        playBtn.textContent = this.isEnsemblePlaying ? 'Pause' : 'Play';
        playBtn.addEventListener('click', () => this.toggleEnsemblePlayback());
        left.appendChild(playBtn);

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.id = 'ensemble-frame-slider';
        slider.min = '1';
        slider.max = String(this.ensembleModelCount);
        slider.value = String(this.ensembleFrameIndex + 1);
        slider.disabled = this.isEnsembleBundled;
        slider.setAttribute('aria-label', 'Ensemble conformation state');
        slider.className = 'w-24 sm:w-32 accent-accent';
        slider.addEventListener('input', (e) => {
            this.setEnsembleFrame(Number.parseInt(e.target.value, 10) - 1);
        });
        left.appendChild(slider);

        const frameLbl = document.createElement('span');
        frameLbl.id = 'ensemble-frame-label';
        frameLbl.className = 'font-mono text-[11px] text-secondary';
        frameLbl.textContent = this.isEnsembleBundled
            ? 'All states'
            : `State ${this.ensembleFrameIndex + 1}/${this.ensembleModelCount}`;
        left.appendChild(frameLbl);

        const bundleBtn = document.createElement('button');
        bundleBtn.type = 'button';
        bundleBtn.id = 'ensemble-bundle-btn';
        bundleBtn.className = this.isEnsembleBundled
            ? 'px-2.5 py-0.5 rounded border border-accent bg-accent-muted font-label-sm text-[11px] text-accent transition-colors'
            : 'px-2.5 py-0.5 rounded border border-border-subtle bg-surface-raised hover:border-accent font-label-sm text-[11px] text-secondary hover:text-primary transition-colors';
        bundleBtn.textContent = this.isEnsembleBundled ? 'Single State' : 'Bundle Cloud';
        bundleBtn.title = 'Overlay all conformational states simultaneously as a translucent ribbon bundle';
        bundleBtn.addEventListener('click', () => this.toggleEnsembleBundle());

        bar.appendChild(left);
        bar.appendChild(bundleBtn);
        this._syncBottomDrawer();
    }

    toggleEnsemblePlayback() {
        if (!this.viewer || this.ensembleModelCount <= 1 || this.isEnsembleBundled) return;
        if (this.isEnsemblePlaying) {
            this.viewer.stopAnimate?.();
            this.isEnsemblePlaying = false;
        } else {
            this.viewer.animate?.({ loop: 'backAndForth', interval: 90, reps: 0 });
            this.isEnsemblePlaying = true;
        }
        this._renderEnsemblePlayer();
    }

    setEnsembleFrame(frameIdx) {
        if (!this.viewer || this.ensembleModelCount <= 1) return;
        const clamped = Math.max(0, Math.min(this.ensembleModelCount - 1, frameIdx));
        if (this.isEnsemblePlaying) {
            this.viewer.stopAnimate?.();
            this.isEnsemblePlaying = false;
        }
        this.ensembleFrameIndex = clamped;
        this.viewer.setFrame?.(clamped);
        this.viewer.render();
        const lbl = this.element?.querySelector('#ensemble-frame-label');
        if (lbl) lbl.textContent = `State ${clamped + 1}/${this.ensembleModelCount}`;
    }

    toggleEnsembleBundle() {
        if (!this.viewer || !this.rawSinglePdbData || this.ensembleModelCount <= 1) return;
        if (this.isEnsemblePlaying) {
            this.viewer.stopAnimate?.();
            this.isEnsemblePlaying = false;
        }
        this.isEnsembleBundled = !this.isEnsembleBundled;
        this.viewer.clear();
        if (this.isEnsembleBundled && typeof this.viewer.addModels === 'function') {
            this.viewer.addModels(this.rawSinglePdbData, this.rawSingleFormat);
            this._applyAllLoadedStyles({ opacity: 0.3 });
        } else {
            if (typeof this.viewer.addModelsAsFrames === 'function') {
                this.viewer.addModelsAsFrames(this.rawSinglePdbData, this.rawSingleFormat);
                this.viewer.setFrame?.(this.ensembleFrameIndex);
            } else {
                this.viewer.addModel(this.rawSinglePdbData, this.rawSingleFormat);
            }
            this._applyAllLoadedStyles();
        }
        this._wireClickHandler();
        this.viewer.zoomTo();
        this.viewer.render();
        this._renderEnsemblePlayer();
    }

    _resetTransientViewerState() {
        this._clearMeasurement();
        this._clearInspectLabel();
        this.isSurfaceVisible = false;
        const surfBtn = this.element?.querySelector('#btn-toggle-surface');
        surfBtn?.classList.remove('bg-surface-raised', 'text-primary');
        surfBtn?.setAttribute('aria-pressed', 'false');
        if (this.isMorphing && this.viewer) {
            this.viewer.stopAnimate();
        }
        this.isMorphing = false;
        if (this.isSpinning && this.viewer) {
            this.viewer.spin(false);
        }
        this.isSpinning = false;
        const spinBtn = this.element?.querySelector('#btn-toggle-spin');
        spinBtn?.classList.remove('bg-surface-raised', 'text-primary');
        spinBtn?.setAttribute('aria-pressed', 'false');
    }

    async _syncSchemeAfterLoad() {
        if (this.currentColorScheme === 'confidence' && !this.hasPlddtStructures()) {
            this.currentColorScheme = 'chain';
        }
        if (this.currentColorScheme === 'pae-domains' && !this.hasAlphaFoldStructures()) {
            this.currentColorScheme = 'chain';
        }
        const asyncSchemes = new Set(['missense', 'domain', 'disorder', 'flexibility', 'pae-domains', 'clinical-variants']);
        if (asyncSchemes.has(this.currentColorScheme)) {
            await this.setColorScheme(this.currentColorScheme);
        }
    }

    async loadSuperposition(runId, pdbIds, chainSelections, rmsdDf, residueMaps = null) {
        if (!this.viewer) {
            this.init3Dmol();
        }

        const loadToken = ++this._loadToken;
        this._loadAbortController?.abort();
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        this._loadAbortController = controller;

        this._hideErrorBanner();
        this.exitStoryTour(false);
        this._hideInspectorOverlay();

        this.element.querySelector("#ambient-placeholder").style.display = "none";
        this._setLoadingOverlay(true, 'Loading superimposed 3D alignment…');

        try {
            const response = await fetch(getAlignmentPdbUrl(runId), controller ? { signal: controller.signal } : undefined);
            if (!response.ok) {
                throw new Error(`Failed to fetch alignment PDB (${response.status})`);
            }
            const pdbData = await response.text();
            if (loadToken !== this._loadToken || !this.viewer) return false;

            this._resetTransientViewerState();
            this._hideEnsemblePlayer();
            this.hiddenKeys.clear();
            this.currentRunId = runId;
            this.residueMapsByPdbId = residueMaps || {};
            this.structures = this._buildStructures(pdbIds, chainSelections);
            this.rmsdDf = rmsdDf || null;

            this.viewer.clear();
            this.viewer.addModel(pdbData, "pdb");
            this._inspectLoadedModelMetrics();
            this._applyAllLoadedStyles();

            this._wireClickHandler();
            this.viewer.zoomTo();
            this._initialCameraView = this.viewer.getView?.() || null;
            this.viewer.render();
            this._renderHUD();
            this._updateColorSchemePopoverUI();
            this._updateStylePickerUI();
            await this._syncSchemeAfterLoad();
            return true;
        } catch (err) {
            if (err?.name === 'AbortError' || loadToken !== this._loadToken) return false;
            console.error("Error loading superposition coordinate data:", err);
            this._showErrorBanner(
                `Could not load superimposed 3D coordinates (${err.message}).`,
                () => { void this.loadSuperposition(runId, pdbIds, chainSelections, rmsdDf, residueMaps); }
            );
            return false;
        } finally {
            if (loadToken === this._loadToken) {
                this._setLoadingOverlay(false);
            }
        }
    }

    async loadSingleStructure(pdbId, selectedChain = null, { preserveTour = false } = {}) {
        if (!this.viewer) {
            this.init3Dmol();
        }

        const loadToken = ++this._loadToken;
        this._loadAbortController?.abort();
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        this._loadAbortController = controller;

        this._hideErrorBanner();
        if (!preserveTour) this.exitStoryTour(false);
        this._hideInspectorOverlay();

        this.element.querySelector("#ambient-placeholder").style.display = "none";
        this._setLoadingOverlay(true, `Loading ${pdbId} in 3D…`);

        try {
            const response = await fetch(getStructureFileUrl(pdbId, undefined, true), controller ? { signal: controller.signal } : undefined);
            if (!response.ok) {
                throw new Error(`Structure ${pdbId} unavailable (${response.status})`);
            }
            const pdbData = await response.text();
            if (!pdbData?.trim()) {
                throw new Error(`Empty structure coordinate file returned for ${pdbId}`);
            }
            if (loadToken !== this._loadToken || !this.viewer) return false;

            this._mountSingleModelData(pdbId, pdbData, selectedChain);
            await this._syncSchemeAfterLoad();
            return true;
        } catch (err) {
            if (err?.name === 'AbortError' || loadToken !== this._loadToken) return false;
            console.error("Error loading single structure:", err);
            this._showErrorBanner(
                `Could not render ${pdbId} in 3D (${err.message}).`,
                () => { void this.loadSingleStructure(pdbId, selectedChain, { preserveTour }); }
            );
            return false;
        } finally {
            if (loadToken === this._loadToken) {
                this._setLoadingOverlay(false);
            }
        }
    }

    _mountSingleModelData(pdbId, pdbData, selectedChain) {
        this._resetTransientViewerState();
        this.hiddenKeys.clear();
        this.currentRunId = null;
        this.residueMapsByPdbId = {};
        this.structures = [{ pdbId, mustangChain: null, sourceChain: selectedChain, color: colorForIndex(0) }];
        this.rmsdDf = null;

        this.viewer.clear();
        const format = this._detectStructureFormat(pdbData);
        const modelCount = this._countStructureModels(pdbData, format);
        this.rawSinglePdbData = pdbData;
        this.rawSingleFormat = format;
        this.ensembleModelCount = modelCount;
        this.ensembleFrameIndex = 0;
        this.isEnsemblePlaying = false;
        this.isEnsembleBundled = false;

        if (modelCount > 1 && typeof this.viewer.addModelsAsFrames === 'function') {
            this.viewer.addModelsAsFrames(pdbData, format);
            this.viewer.setFrame?.(0);
        } else {
            this.viewer.addModel(pdbData, format);
        }
        this._inspectLoadedModelMetrics();
        this._applyAllLoadedStyles();
        this._wireClickHandler();

        const zoomSel = selectedChain && this.singleModelChains.includes(selectedChain)
            ? { chain: selectedChain }
            : undefined;
        this.viewer.zoomTo(zoomSel);
        this._initialCameraView = this.viewer.getView?.() || null;
        this.viewer.render();
        this._renderSingleStructureHUD(pdbId);
        if (modelCount > 1) {
            this._renderEnsemblePlayer();
        } else {
            this._hideEnsemblePlayer();
        }
        this._updateColorSchemePopoverUI();
        this._updateStylePickerUI();
    }

    focusSingleChain(chainId) {
        if (!this.viewer || this.currentRunId || this.structures.length !== 1) return;
        this.structures[0].sourceChain = chainId;
        if (chainId && this.singleModelChains.includes(chainId)) {
            this.viewer.zoomTo({ chain: chainId });
        } else {
            this.viewer.zoomTo();
        }
        this.viewer.render();
        this._renderSingleStructureHUD(this.structures[0].pdbId);
        void this._syncSchemeAfterLoad();
    }

    async playStoryTour(tour) {
        if (!tour?.pdbId) return;
        const ok = await this.loadSingleStructure(tour.pdbId, null, { preserveTour: true });
        if (!ok) return;
        this.activeTour = tour;
        this.activeTourStep = 0;
        this._applyTourStep(0);
    }

    _resolveTourTargetSelection(act) {
        if (act.focusHetatm) {
            const model = this.viewer.getModel?.();
            const scopedSel = act.chain ? { resn: act.focusHetatm, chain: act.chain } : { resn: act.focusHetatm };
            const scopedAtoms = model?.selectedAtoms?.(scopedSel) || [];
            if (scopedAtoms.length > 0) return scopedSel;
            const hetAtoms = model?.selectedAtoms?.({ resn: act.focusHetatm }) || [];
            if (hetAtoms.length > 0) return { resn: act.focusHetatm };
            return act.fallbackResi ? { chain: act.chain, resi: act.fallbackResi } : {};
        }
        if (act.focusResi) {
            return act.chain ? { chain: act.chain, resi: act.focusResi } : { resi: act.focusResi };
        }
        return null;
    }

    _focusTourStepCamera(act, sel) {
        const hasExplicitView = Array.isArray(act.cameraView);
        if (sel) {
            const highlightStyle = act.focusHetatm
                ? { stick: { color: HIGHLIGHT_COLOR, radius: 0.38 }, sphere: { color: HIGHLIGHT_COLOR, scale: 0.45 } }
                : { stick: { color: HIGHLIGHT_COLOR, radius: 0.42 }, sphere: { color: HIGHLIGHT_COLOR, scale: 0.55 }, cartoon: { color: HIGHLIGHT_COLOR, opacity: 1.0 } };
            this.viewer.addStyle?.(sel, highlightStyle);
            if (!hasExplicitView) this.viewer.zoomTo(sel);
        } else if (act.zoomAll && !hasExplicitView) {
            this.viewer.zoomTo();
        }
        if (hasExplicitView) {
            this.viewer.setView?.(act.cameraView);
        }
    }

    _applyTourStep(stepIndex) {
        if (!this.activeTour) return;
        this.activeTourStep = stepIndex;
        this._renderTourOverlay();
        const act = this.activeTour.chapters[stepIndex]?.cameraAction;
        if (!act || !this.viewer) return;

        if (act.style) {
            this.currentStyle = act.style;
            this._updateStylePickerUI();
        }
        if (act.colorScheme) {
            this.currentColorScheme = act.colorScheme;
            this._updateColorSchemePopoverUI();
        }
        if (typeof act.showHetatms === 'boolean') {
            this.showHetatms = act.showHetatms;
        }

        const baseOpacity = typeof act.ghostOpacity === 'number' ? act.ghostOpacity : 0.85;
        this._applyAllLoadedStyles({ opacity: baseOpacity });

        if (act.surface) {
            this.toggleSurface(true);
        } else if (this.isSurfaceVisible) {
            this.toggleSurface(false);
        }

        const sel = this._resolveTourTargetSelection(act);
        this._focusTourStepCamera(act, sel);
        this.viewer.render();
    }

    _renderTourOverlay() {
        const slot = this.element?.querySelector('#hud-story-tour');
        if (!slot || !this.activeTour) return;
        this._hideInspectorOverlay();
        renderStoryTourOverlay(slot, {
            tour: this.activeTour,
            chapterIndex: this.activeTourStep,
            onStepChange: (nextIdx) => this._applyTourStep(nextIdx),
            onExit: () => this.exitStoryTour(true),
        });
        this._syncBottomDrawer();
    }

    exitStoryTour(restoreDefaultView = true) {
        this.activeTour = null;
        this.activeTourStep = 0;
        const slot = this.element?.querySelector('#hud-story-tour');
        if (slot) {
            slot.classList.add('hidden');
            slot.innerHTML = '';
        }
        this._syncBottomDrawer();
        if (restoreDefaultView && this.viewer && this.structures.length > 0) {
            if (this.isSurfaceVisible) this.toggleSurface(false);
            this.resetCartoonStyles();
        }
    }

    _wireClickHandler() {
        if (!this.viewer) return;
        this.viewer.setClickable({}, true, (atom) => {
            if (this.interactionMode === 'measure') {
                this._handleMeasureClick(atom);
            } else {
                this._handleInspectClick(atom);
            }
        });
    }

    _renderSingleStructureHUD(pdbId) {
        const legend = this.element.querySelector('#hud-structure-legend');
        const rmsdBox = this.element.querySelector('#hud-rmsd-container');
        const heading = this.element.querySelector('#viewer-title-heading');
        if (heading) heading.textContent = '3D Structure Inspector';

        if (legend) {
            legend.classList.remove('hidden');
            const resSuffix = this.loadedResidueCount > 0
                ? `<span class="font-mono text-[10px] text-muted">${this.loadedResidueCount.toLocaleString('en-US')} res</span>`
                : '';
            if (this.singleModelChains.length > 1) {
                legend.innerHTML = `
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-mono text-[10px] text-secondary uppercase tracking-wider">${escapeHtml(pdbId)} · ${this.singleModelChains.length} Chains</span>
                        ${resSuffix}
                    </div>
                    ${this.singleModelChains.map((ch, idx) => {
                        const key = `chain:${ch}`;
                        const hidden = this.hiddenKeys.has(key);
                        return `
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 ${hidden ? 'opacity-40' : ''}">
                                <div class="w-2 h-2 rounded-full shrink-0" style="background-color: ${colorForIndex(idx)};"></div>
                                <span class="font-label-sm text-label-sm text-primary font-mono">Chain ${escapeHtml(ch)}</span>
                            </div>
                            <button type="button" data-toggle-vis="${escapeHtml(key)}" class="hud-vis-toggle text-secondary hover:text-primary shrink-0" title="${hidden ? 'Show chain' : 'Hide chain'}" aria-label="Toggle Chain ${escapeHtml(ch)}">
                                <span class="material-symbols-outlined text-[14px]">${hidden ? 'visibility_off' : 'visibility'}</span>
                            </button>
                        </div>
                        `;
                    }).join('')}
                `;
                this._wireHudVisibilityButtons(legend);
            } else {
                const chainSuffix = this.structures[0]?.sourceChain ? ` (Chain ${escapeHtml(this.structures[0].sourceChain)})` : '';
                legend.innerHTML = `
                    <div class="flex items-center gap-2">
                        <div class="w-2 h-2 rounded-full shrink-0" style="background-color: ${colorForIndex(0)};"></div>
                        <span class="font-label-sm text-label-sm text-primary font-mono truncate">${escapeHtml(pdbId)}${chainSuffix}</span>
                        ${resSuffix}
                    </div>
                `;
            }
        }
        if (rmsdBox) {
            rmsdBox.classList.add('hidden');
            rmsdBox.innerHTML = '';
        }
        this._updateMorphButtonUI();
        this._updateDownloadButtonsUI();
        this._refreshColorLegend();
    }

    _isPlddtStructure(pdbId) {
        const upper = (pdbId || '').toUpperCase();
        return upper.startsWith('AF-') || upper.startsWith('ESM-') || upper.startsWith('PRED-');
    }

    hasPlddtStructures() {
        return this.structures.some(s => this._isPlddtStructure(s.pdbId));
    }

    hasAlphaFoldStructures() {
        return this.structures.some(s => (s.pdbId || '').toUpperCase().startsWith('AF-'));
    }

    _selectorFor(structure) {
        return structure.mustangChain ? { chain: structure.mustangChain } : {};
    }

    _highlightSingleLigand(ligandId) {
        const [ligResn, ligChain, ligResiRaw] = String(ligandId).split('_');
        const ligResi = Number.parseInt(ligResiRaw, 10);
        const ligSel = !Number.isNaN(ligResi) && ligChain
            ? { resn: ligResn, chain: ligChain, resi: ligResi }
            : { resn: ligResn, hetflag: true };
        this.viewer.addStyle?.(ligSel, {
            stick: { color: HIGHLIGHT_COLOR, radius: 0.36 },
            sphere: { color: HIGHLIGHT_COLOR, scale: 0.42 },
        });
        return ligSel;
    }

    _resolveContactHighlightColors(item, target, colorMode) {
        if (colorMode === 'hydrophobicity') {
            const c = getResidueHydrophobicityColor(item.resn || item.residue);
            return [c, c];
        }
        if (colorMode === 'charge') {
            const c = getResidueChargeColor(item.resn || item.residue);
            return [c, c];
        }
        const fallback = target ? target.color : '#8B5CF6';
        return [fallback, fallback];
    }

    showLigandBindingSite(structureIndex, ligandId, interactions, colorMode = 'default') {
        if (!this.viewer) return;

        this._applyAllLoadedStyles({ opacity: 0.3 });

        const target = this.structures[structureIndex];
        const isSingleMode = Boolean(!this.currentRunId && this.structures.length === 1 && this.structures[0]?.mustangChain === null);
        const targetChain = target ? target.mustangChain : 'A';

        const focusResidues = [];
        const focusSelections = [];

        if (isSingleMode && ligandId) {
            focusSelections.push(this._highlightSingleLigand(ligandId));
        }

        (interactions || []).forEach(item => {
            const resi = isSingleMode ? (item.aligned_resi ?? item.resi) : item.aligned_resi;
            if (resi === null || resi === undefined) return;
            const chain = isSingleMode ? (item.chain || target?.sourceChain || undefined) : targetChain;
            const [stickColor, cartoonColor] = this._resolveContactHighlightColors(item, target, colorMode);

            const sel = chain ? { chain, resi } : { resi };
            this.viewer.addStyle(sel, {
                stick: { color: stickColor, radius: 0.3 },
                cartoon: { color: cartoonColor, opacity: 1.0 },
            });
            focusResidues.push(resi);
            focusSelections.push(sel);
        });

        if (!isSingleMode) {
            if (focusResidues.length > 0) {
                this.viewer.zoomTo({ chain: targetChain, resi: focusResidues });
            } else {
                this.viewer.zoomTo();
            }
        } else if (focusSelections.length > 0) {
            this.viewer.zoomTo({ or: focusSelections });
        } else {
            this.viewer.zoomTo();
        }
        this.viewer.render();
    }

    highlightResidue(structureIndex, chain, resi, alignedResi) {
        if (!this.viewer) return;

        this._applyAllLoadedStyles({ opacity: 0.35 });

        const target = this.structures[structureIndex];
        const isSingleMode = Boolean(!this.currentRunId && this.structures.length === 1 && this.structures[0]?.mustangChain === null);
        const effectiveResi = isSingleMode ? (alignedResi ?? resi) : alignedResi;

        if (effectiveResi === null || effectiveResi === undefined) {
            this.viewer.zoomTo();
            this.viewer.render();
            return;
        }

        const alignedChain = target ? target.mustangChain : chain;
        const effectiveChain = isSingleMode ? chain : alignedChain;
        const selection = effectiveChain ? { chain: effectiveChain, resi: effectiveResi } : { resi: effectiveResi };
        this.viewer.addStyle(selection, {
            stick: { color: HIGHLIGHT_COLOR, radius: 0.45 },
            sphere: { color: HIGHLIGHT_COLOR, scale: 1.3 },
            cartoon: { color: HIGHLIGHT_COLOR, opacity: 1.0 },
        });

        this.viewer.zoomTo(selection);
        this.viewer.render();
    }

    highlightResidues(chainMapping) {
        if (!this.viewer) return;

        this._applyAllLoadedStyles({ opacity: 0.35 });

        const selections = [];
        Object.entries(chainMapping || {}).forEach(([chain, residues]) => {
            if (!residues || residues.length === 0) return;
            const selection = { chain, resi: residues };
            this.viewer.addStyle(selection, {
                stick: { color: HIGHLIGHT_COLOR, radius: 0.35 },
                cartoon: { color: HIGHLIGHT_COLOR, opacity: 1.0 },
            });
            selections.push(selection);
        });

        if (selections.length === 0) {
            this.viewer.zoomTo();
        } else {
            this.viewer.zoomTo({ or: selections });
        }
        this.viewer.render();
    }

    highlightAuthorResidues(chainMapping, pdbId = null) {
        if (!this.currentRunId || !pdbId) {
            this.highlightResidues(chainMapping);
            return;
        }
        const target = this.structures.find(s => s.pdbId === pdbId);
        if (!target?.mustangChain) {
            this.highlightResidues(chainMapping);
            return;
        }
        const authorResidues = Object.values(chainMapping || {}).flat();
        const alignedResidues = authorResidues
            .map(r => this._alignedResiFor(target, r))
            .filter(r => typeof r === 'number' && Number.isFinite(r));
        this.highlightResidues({ [target.mustangChain]: alignedResidues });
    }

    soloStructurePair(pdbIdA, pdbIdB) {
        if (!this.viewer || !this.currentRunId || this.structures.length < 2) return;
        const keepSet = new Set([pdbIdA, pdbIdB]);
        const targetHidden = this.structures
            .filter(s => !keepSet.has(s.pdbId))
            .map(s => `struct:${s.pdbId}:${s.mustangChain}`);

        const alreadySoloed = targetHidden.length > 0 &&
            targetHidden.length === this.hiddenKeys.size &&
            targetHidden.every(k => this.hiddenKeys.has(k));

        this.hiddenKeys.clear();
        if (!alreadySoloed) {
            targetHidden.forEach(k => this.hiddenKeys.add(k));
        }

        this._applyAllLoadedStyles();
        this._renderHUD();
        this.viewer.zoomTo();
        this.viewer.render();
        if (targetHidden.length > 0) {
            showToast(
                alreadySoloed
                    ? 'Showing all superimposed structures.'
                    : `Soloing ${pdbIdA} ↔ ${pdbIdB} in 3D (click cell again or Reset to show all).`,
                'info'
            );
        }
    }

    drawResiduePairVector({ pdbId = null, resiA, resiB, isAuthorResi = false } = {}) {
        if (!this.viewer || resiA == null || resiB == null) return;
        const target = (pdbId && this.structures.find(s => s.pdbId === pdbId)) || this.structures[0];
        if (!target) return;

        const rA = isAuthorResi ? this._alignedResiFor(target, resiA) : resiA;
        const rB = isAuthorResi ? this._alignedResiFor(target, resiB) : resiB;
        const chain = this.currentRunId ? target.mustangChain : this._effectiveChainFor(target);

        this._clearMeasurement();
        this._applyAllLoadedStyles({ opacity: 0.3 });

        const selA = chain ? { chain, resi: rA } : { resi: rA };
        const selB = chain ? { chain, resi: rB } : { resi: rB };
        this.viewer.addStyle(selA, { stick: { color: HIGHLIGHT_COLOR, radius: 0.38 }, sphere: { color: HIGHLIGHT_COLOR, scale: 0.5 } });
        this.viewer.addStyle(selB, { stick: { color: '#06B6D4', radius: 0.38 }, sphere: { color: '#06B6D4', scale: 0.5 } });

        const model = this.viewer.getModel?.();
        const atomA = (model?.selectedAtoms?.({ ...selA, atom: 'CA' }) || model?.selectedAtoms?.(selA) || [])[0];
        const atomB = (model?.selectedAtoms?.({ ...selB, atom: 'CA' }) || model?.selectedAtoms?.(selB) || [])[0];

        if (atomA && atomB && typeof atomA.x === 'number' && typeof atomB.x === 'number') {
            const dist = Math.hypot(atomA.x - atomB.x, atomA.y - atomB.y, atomA.z - atomB.z);
            this.viewer.addLine?.({
                start: { x: atomA.x, y: atomA.y, z: atomA.z },
                end: { x: atomB.x, y: atomB.y, z: atomB.z },
                color: HIGHLIGHT_COLOR,
                dashed: true,
            });
            this.viewer.addLabel?.(`#${resiA} ↔ #${resiB}: ${dist.toFixed(1)} Å`, {
                position: { x: (atomA.x + atomB.x) / 2, y: (atomA.y + atomB.y) / 2, z: (atomA.z + atomB.z) / 2 },
                backgroundColor: '#111318',
                backgroundOpacity: 0.88,
                fontColor: '#F5F5F5',
                fontSize: 11,
                borderThickness: 0,
            });
        }
        this.viewer.zoomTo({ or: [selA, selB] });
        this.viewer.render();
    }

    spotlightChainInterface(chainA, chainB, contactsA = [], contactsB = [], pathogenicKeySet = new Set()) {
        if (!this.viewer || !chainA || !chainB) return;
        this._clearMeasurement();
        this.viewer.setStyle({}, { cartoon: { color: '#4B5563', opacity: 0.18 } });
        this.viewer.setStyle({ chain: chainA }, { cartoon: { color: '#8B5CF6', opacity: 0.72 } });
        this.viewer.setStyle({ chain: chainB }, { cartoon: { color: '#06B6D4', opacity: 0.72 } });

        const resiA = contactsA.map(c => c.resi).filter(Number.isFinite);
        const resiB = contactsB.map(c => c.resi).filter(Number.isFinite);
        const focus = [];

        if (resiA.length > 0) {
            const selA = { chain: chainA, resi: resiA };
            this.viewer.addStyle(selA, { stick: { color: '#C4B5FD', radius: 0.3 } });
            focus.push(selA);
        }
        if (resiB.length > 0) {
            const selB = { chain: chainB, resi: resiB };
            this.viewer.addStyle(selB, { stick: { color: '#67E8F9', radius: 0.3 } });
            focus.push(selB);
        }

        this._overlayInterfacePathogenicHotspots(chainA, resiA, pathogenicKeySet);
        this._overlayInterfacePathogenicHotspots(chainB, resiB, pathogenicKeySet);

        if (focus.length > 0) {
            this.viewer.zoomTo({ or: focus });
        } else {
            this.viewer.zoomTo({ or: [{ chain: chainA }, { chain: chainB }] });
        }
        this.viewer.render();
    }

    _overlayInterfacePathogenicHotspots(chain, residues, pathogenicKeySet) {
        if (!pathogenicKeySet || pathogenicKeySet.size === 0) return;
        const hits = residues.filter(r => pathogenicKeySet.has(`${chain}:${r}`) || pathogenicKeySet.has(String(r)));
        if (hits.length === 0) return;
        this.viewer.addStyle(
            { chain, resi: hits },
            { sphere: { color: '#EF4444', scale: 0.55, opacity: 0.95 }, stick: { color: '#EF4444', radius: 0.38 } }
        );
    }

    getViewerStateSnapshot() {
        return {
            pdbs: this.structures.map(s => s.pdbId),
            style: this.currentStyle,
            colorScheme: this.currentColorScheme,
            surface: this.isSurfaceVisible,
            surfaceType: this.surfaceType,
            surfaceColor: this.surfaceColorMode,
            bg: this.canvasBg,
            camera: this.viewer?.getView?.() || null,
            hiddenKeys: [...this.hiddenKeys],
            customTour: this.getActiveOrDraftCustomTour(),
        };
    }

    getActiveOrDraftCustomTour() {
        if (this.customTourDraft?.chapters?.length) return this.customTourDraft;
        if (this.activeTour?.isCustom && this.activeTour?.chapters?.length) return this.activeTour;
        return null;
    }

    _applyBasicSnapshotFields(snapshot) {
        if (snapshot.bg) {
            this.canvasBg = snapshot.bg;
            this.viewer?.setBackgroundColor?.(snapshot.bg);
        }
        if (snapshot.style && STYLE_OPTIONS.some(o => o.key === snapshot.style)) {
            this.currentStyle = snapshot.style;
            this._updateStylePickerUI();
        }
        if (snapshot.surfaceType) this.surfaceType = snapshot.surfaceType;
        if (snapshot.surfaceColor) this.surfaceColorMode = snapshot.surfaceColor;
        if (Array.isArray(snapshot.hiddenKeys)) {
            this.hiddenKeys = new Set(snapshot.hiddenKeys);
        }
    }

    async applyViewerStateSnapshot(snapshot) {
        if (!snapshot || typeof snapshot !== 'object') return;
        this._applyBasicSnapshotFields(snapshot);

        const validScheme = snapshot.colorScheme && COLOR_SCHEME_OPTIONS.some(o => o.key === snapshot.colorScheme);
        if (validScheme) {
            await this.setColorScheme(snapshot.colorScheme);
        } else {
            this.resetCartoonStyles();
        }
        if (snapshot.surface) {
            this.toggleSurface(true);
        }
        if (Array.isArray(snapshot.camera)) {
            this.viewer?.setView?.(snapshot.camera);
            this.viewer?.render();
        }
        if (snapshot.customTour?.chapters?.length) {
            this.customTourDraft = snapshot.customTour;
            this.activeTour = { ...snapshot.customTour, isCustom: true };
            this.activeTourStep = 0;
            this._applyTourStep(0);
        }
    }

    openStoryBuilder() {
        const currentPdb = this.structures[0]?.pdbId || 'CUSTOM';
        if (!this.customTourDraft || this.customTourDraft.pdbId !== currentPdb) {
            this.customTourDraft = {
                id: `custom-${currentPdb.toLowerCase()}`,
                isCustom: true,
                title: `${currentPdb} Guided Tour`,
                pdbId: currentPdb,
                icon: 'auto_stories',
                chapters: [],
            };
        }
        this.isStoryBuilderOpen = true;
        this._renderStoryBuilderDrawer();
    }

    closeStoryBuilder() {
        this.isStoryBuilderOpen = false;
        const slot = this.element?.querySelector('#hud-story-builder');
        if (slot) {
            slot.classList.add('hidden');
            slot.innerHTML = '';
        }
        this._syncBottomDrawer();
    }

    captureCustomStoryChapter({ tourTitle = '', chapterTitle = '', storyNote = '' } = {}) {
        const currentPdb = this.structures[0]?.pdbId || 'CUSTOM';
        if (!this.customTourDraft) {
            this.openStoryBuilder();
        }
        if (tourTitle.trim()) {
            this.customTourDraft.title = tourTitle.trim();
        }
        this.customTourDraft.pdbId = currentPdb;
        const nextNum = this.customTourDraft.chapters.length + 1;
        const atom = this.lastInspectedAtom;
        const cameraAction = {
            style: this.currentStyle,
            colorScheme: this.currentColorScheme,
            surface: this.isSurfaceVisible,
            showHetatms: this.showHetatms,
            cameraView: this.viewer?.getView?.() || null,
            focusResi: typeof atom?.resi === 'number' ? [atom.resi] : null,
            chain: atom?.chain || null,
        };
        this.customTourDraft.chapters.push({
            title: chapterTitle.trim() || `${nextNum}. Viewpoint ${nextNum}`,
            kidStory: storyNote.trim() || `Captured ${this.currentStyle} view (${this.currentColorScheme} coloring).`,
            deepDive: atom
                ? `Focused on ${atom.resn || 'residue'} #${atom.resi} (Chain ${atom.chain || 'A'}).`
                : `Structure ${currentPdb} · representation: ${this.currentStyle}, color: ${this.currentColorScheme}.`,
            cameraAction,
        });
        this._renderStoryBuilderDrawer();
        return this.customTourDraft;
    }

    previewCustomStoryTour() {
        if (!this.customTourDraft?.chapters?.length) return;
        this.closeStoryBuilder();
        this.activeTour = { ...this.customTourDraft, isCustom: true };
        this.activeTourStep = 0;
        this._applyTourStep(0);
    }

    _renderStoryBuilderDrawer() {
        const slot = this.element?.querySelector('#hud-story-builder');
        if (!slot || !this.isStoryBuilderOpen || !this.customTourDraft) return;
        slot.classList.remove('hidden');
        slot.innerHTML = '';

        const header = document.createElement('div');
        header.className = 'flex items-center justify-between gap-2';
        const heading = document.createElement('span');
        heading.className = 'font-label-sm text-[11px] uppercase tracking-wider text-accent font-semibold';
        heading.textContent = `Custom 3D Story Builder (${this.customTourDraft.chapters.length} Chapters)`;
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.id = 'story-builder-close-btn';
        closeBtn.className = 'text-secondary hover:text-primary text-[11px]';
        closeBtn.textContent = 'Close';
        closeBtn.addEventListener('click', () => this.closeStoryBuilder());
        header.appendChild(heading);
        header.appendChild(closeBtn);
        slot.appendChild(header);

        const inputsGrid = document.createElement('div');
        inputsGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-1.5';
        const tourInput = document.createElement('input');
        tourInput.id = 'story-builder-tour-title';
        tourInput.type = 'text';
        tourInput.value = this.customTourDraft.title;
        tourInput.placeholder = 'Tour title';
        tourInput.className = 'bg-surface-raised border border-border-subtle rounded px-2 py-1 font-body-sm text-[11px] text-primary';
        const chapInput = document.createElement('input');
        chapInput.id = 'story-builder-chapter-title';
        chapInput.type = 'text';
        chapInput.placeholder = `Chapter ${this.customTourDraft.chapters.length + 1} title (e.g. Active Site)`;
        chapInput.className = 'bg-surface-raised border border-border-subtle rounded px-2 py-1 font-body-sm text-[11px] text-primary';
        inputsGrid.appendChild(tourInput);
        inputsGrid.appendChild(chapInput);
        slot.appendChild(inputsGrid);

        const noteInput = document.createElement('input');
        noteInput.id = 'story-builder-note';
        noteInput.type = 'text';
        noteInput.placeholder = 'Teaching note or scientific observation for this 3D camera angle…';
        noteInput.className = 'bg-surface-raised border border-border-subtle rounded px-2 py-1 font-body-sm text-[11px] text-primary';
        slot.appendChild(noteInput);

        const actions = document.createElement('div');
        actions.className = 'flex flex-wrap items-center justify-between gap-2 pt-1';

        const captureBtn = document.createElement('button');
        captureBtn.type = 'button';
        captureBtn.id = 'story-builder-capture-btn';
        captureBtn.className = 'btn-primary px-2.5 py-1 rounded font-label-sm text-[11px]';
        captureBtn.textContent = '+ Capture 3D Chapter';
        captureBtn.addEventListener('click', () => {
            this.captureCustomStoryChapter({
                tourTitle: tourInput.value,
                chapterTitle: chapInput.value,
                storyNote: noteInput.value,
            });
            showToast(`Captured chapter ${this.customTourDraft.chapters.length}!`, 'success');
        });
        actions.appendChild(captureBtn);

        const rightBtns = document.createElement('div');
        rightBtns.className = 'flex items-center gap-1.5';
        const hasChapters = this.customTourDraft.chapters.length > 0;

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.id = 'story-builder-preview-btn';
        playBtn.disabled = !hasChapters;
        playBtn.className = 'btn-secondary px-2.5 py-1 rounded font-label-sm text-[11px] disabled:opacity-40';
        playBtn.textContent = 'Play Tour';
        playBtn.addEventListener('click', () => this.previewCustomStoryTour());
        rightBtns.appendChild(playBtn);

        const shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.id = 'story-builder-share-btn';
        shareBtn.disabled = !hasChapters;
        shareBtn.className = 'btn-secondary px-2.5 py-1 rounded font-label-sm text-[11px] disabled:opacity-40';
        shareBtn.textContent = 'Copy Tour Link';
        shareBtn.addEventListener('click', () => this.onCopyViewPermalink?.());
        rightBtns.appendChild(shareBtn);

        actions.appendChild(rightBtns);
        slot.appendChild(actions);
        this._syncBottomDrawer();
    }

    async startDetectiveMission(mission) {
        if (!mission?.pdbId) return;
        const ok = await this.loadSingleStructure(mission.pdbId);
        if (!ok) return;
        this.activeMission = mission;
        this.activeMissionStep = 0;
        this.isMissionCompleted = false;
        this._renderMissionTracker();
    }

    exitDetectiveMission() {
        this.activeMission = null;
        this.activeMissionStep = 0;
        this.isMissionCompleted = false;
        const slot = this.element?.querySelector('#hud-mission-tracker');
        if (slot) {
            slot.classList.add('hidden');
            slot.innerHTML = '';
        }
        this._syncBottomDrawer();
    }

    _notifyMissionEvent(event) {
        if (!this.activeMission || this.isMissionCompleted) return;
        const step = this.activeMission.steps[this.activeMissionStep];
        if (!doesEventCompleteMissionStep(step, event)) return;

        if (this.activeMissionStep + 1 >= this.activeMission.steps.length) {
            this.isMissionCompleted = true;
            showToast(`Badge Earned: ${this.activeMission.rewardBadge}!`, 'success');
        } else {
            this.activeMissionStep += 1;
        }
        this._renderMissionTracker();
    }

    _renderMissionTracker() {
        const slot = this.element?.querySelector('#hud-mission-tracker');
        if (!slot) return;
        renderMissionOverlayInto(slot, {
            mission: this.activeMission,
            stepIndex: this.activeMissionStep,
            completed: this.isMissionCompleted,
            onFocusHint: (focus) => {
                if (focus?.chain && focus?.resi) {
                    this.highlightResidues({ [focus.chain]: focus.resi });
                }
            },
            onClose: () => this.exitDetectiveMission(),
        });
        this._syncBottomDrawer();
    }

    resetCartoonStyles() {
        if (!this.viewer) return;
        this._applyAllLoadedStyles();
        this.viewer.zoomTo();
        this.viewer.render();
    }

    _handleInspectClick(atom) {
        if (!this.viewer) return;
        if (this.inspectLabelHandle) {
            this.viewer.removeLabel(this.inspectLabelHandle);
            this.inspectLabelHandle = null;
        }
        if (!atom) return;

        this.lastInspectedAtom = atom;
        if (typeof this.onAtomSelect === 'function') {
            this.onAtomSelect(atom);
        }

        const chainPart = atom.chain ? ` · Chain ${atom.chain}` : '';
        const text = `${atom.resn} ${atom.resi}${chainPart}`;
        this.inspectLabelHandle = this.viewer.addLabel(text, {
            position: { x: atom.x, y: atom.y, z: atom.z },
            backgroundColor: '#111318',
            backgroundOpacity: 0.85,
            fontColor: '#F5F5F5',
            fontSize: 12,
            borderThickness: 0,
        });
        this.viewer.render();

        if (!this.activeTour) {
            this._renderInspectorOverlay(atom);
        }
        this._notifyMissionEvent({ type: 'inspect', chain: atom.chain, resi: atom.resi, resn: atom.resn });
    }

    _renderInspectorOverlay(atom) {
        const card = this.element?.querySelector('#hud-inspect-card');
        if (!card) return;
        let ownerStruct = this.structures[0] || null;
        if (this.currentRunId && atom.chain) {
            ownerStruct = this.structures.find(s => s.mustangChain === atom.chain) || ownerStruct;
        }
        const pdbId = ownerStruct?.pdbId || null;
        const authorResi = ownerStruct ? this._authorResiFor(ownerStruct, atom.resi) : atom.resi;
        const sourceAtom = this.currentRunId && ownerStruct?.sourceChain && ownerStruct.sourceChain !== '?'
            ? { ...atom, chain: ownerStruct.sourceChain, resi: authorResi }
            : atom;

        renderResidueInspectorCard(card, {
            atom: sourceAtom,
            pdbId,
            isPlddt: this._isPlddtStructure(pdbId),
            onClose: () => {
                this.lastInspectedAtom = null;
                this._clearInspectLabel();
                this._syncBottomDrawer();
                this.viewer?.render();
            },
            onFetchClinvar: this.onFetchClinvar,
        });
        this._syncBottomDrawer();
    }

    _hideInspectorOverlay() {
        this.lastInspectedAtom = null;
        const card = this.element?.querySelector('#hud-inspect-card');
        if (card) {
            card.classList.add('hidden');
            card.innerHTML = '';
        }
        this._syncBottomDrawer();
    }

    _clearInspectLabel() {
        if (!this.viewer || !this.inspectLabelHandle) return;
        this.viewer.removeLabel(this.inspectLabelHandle);
        this.inspectLabelHandle = null;
    }

    _handleMeasureClick(atom) {
        if (!this.viewer || !atom) return;

        if (this.measurePoints.length >= 2) {
            if (this.pinMeasurements) {
                this.measurePoints = [];
            } else {
                this._clearMeasurement();
            }
        }

        if (this.measurePoints.length === 0) {
            this.measurePoints.push(atom);
            const handle = this.viewer.addLabel('A', {
                position: { x: atom.x, y: atom.y, z: atom.z },
                backgroundColor: HIGHLIGHT_COLOR,
                backgroundOpacity: 0.9,
                fontColor: '#111318',
                fontSize: 11,
                borderThickness: 0,
            });
            this.measureHandles.push(handle);
            this.viewer.render();
            return;
        }

        const [a] = this.measurePoints;
        const b = atom;
        this.measurePoints.push(b);

        const distance = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

        if (this.viewer.addLine) {
            this.measureHandles.push(this.viewer.addLine({
                start: { x: a.x, y: a.y, z: a.z },
                end: { x: b.x, y: b.y, z: b.z },
                color: HIGHLIGHT_COLOR,
                dashed: true,
            }));
        } else if (this.viewer.addCylinder) {
            this.measureHandles.push(this.viewer.addCylinder({
                start: { x: a.x, y: a.y, z: a.z },
                end: { x: b.x, y: b.y, z: b.z },
                radius: 0.05,
                color: HIGHLIGHT_COLOR,
                dashed: true,
            }));
        }

        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
        this.measureHandles.push(this.viewer.addLabel(`${distance.toFixed(2)} Å`, {
            position: mid,
            backgroundColor: '#111318',
            backgroundOpacity: 0.85,
            fontColor: '#F5F5F5',
            fontSize: 12,
            borderThickness: 0,
        }));

        this.viewer.render();
        this._notifyMissionEvent({ type: 'measure', distance });
    }

    _clearMeasurement() {
        if (this.viewer) {
            this.viewer.removeAllLabels();
            this.viewer.removeAllShapes();
        }
        this.measurePoints = [];
        this.measureHandles = [];
    }

    _updateInteractionModeUI() {
        const isMeasuring = this.interactionMode === 'measure';
        const btn = this.element?.querySelector('#btn-toggle-measure');
        if (btn) {
            btn.classList.toggle('bg-surface-raised', isMeasuring);
            btn.classList.toggle('text-primary', isMeasuring);
            btn.setAttribute('aria-pressed', String(isMeasuring));
        }
        const badge = this.element?.querySelector('#viewer-mode-badge');
        if (badge) {
            badge.textContent = isMeasuring ? 'Measure: click 2 atoms' : 'Inspect mode';
            badge.className = isMeasuring
                ? 'px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider bg-tertiary/15 border border-tertiary/40 text-tertiary shrink-0'
                : 'px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider bg-surface-raised border border-border-subtle text-secondary shrink-0';
        }
    }

    toggleMeasureMode() {
        this.interactionMode = this.interactionMode === 'measure' ? 'inspect' : 'measure';
        this._clearMeasurement();
        this._clearInspectLabel();
        this._hideInspectorOverlay();
        this._updateInteractionModeUI();
        if (this.viewer) this.viewer.render();
    }

    reset() {
        this.structures = [];
        this.singleModelChains = [];
        this.hiddenKeys.clear();
        this.rmsdDf = null;
        this.currentRunId = null;
        this.currentStyle = this.defaultStyle || 'cartoon';
        this.currentColorScheme = 'chain';
        this.fastBackboneMode = false;
        this.loadedAtomCount = 0;
        this.loadedResidueCount = 0;
        this._initialCameraView = null;
        this.missenseScoresByPdbId = {};
        this.domainColorsByPdbId = {};
        this.disorderScoresByPdbId = {};
        this.flexibilityScoresByPdbId = {};
        this.paeDomainColorsByPdbId = {};
        this.clinicalVariantTiersByPdbId = {};
        this.residueMapsByPdbId = {};
        this.interactionMode = 'inspect';
        this.isSurfaceVisible = false;
        this.measurePoints = [];
        this.measureHandles = [];
        this.inspectLabelHandle = null;
        this._hideErrorBanner();
        this._hideInspectorOverlay();
        this._hideEnsemblePlayer();
        this.closeStoryBuilder();
        this.exitDetectiveMission();
        this.exitStoryTour(false);
        if (this.isSpinning && this.viewer) {
            this.viewer.spin(false);
        }
        this.isSpinning = false;
        if (this.isMorphing && this.viewer) {
            this.viewer.stopAnimate();
        }
        this.isMorphing = false;
        if (this.viewer) {
            this.viewer.clear();
            this.viewer.render();
        }
        if (this.element) {
            this.element.querySelector("#ambient-placeholder").style.display = "flex";
            const fastChk = this.element.querySelector('#chk-fast-backbone');
            if (fastChk) fastChk.checked = false;
            this._renderEmptyHUD();
            this._updateStylePickerUI();
            this._updateColorSchemePopoverUI();
            this._updateMorphButtonUI();
            this._updateInteractionModeUI();
            const spinBtn = this.element.querySelector('#btn-toggle-spin');
            spinBtn.classList.remove('bg-surface-raised', 'text-primary');
            const surfaceBtn = this.element.querySelector('#btn-toggle-surface');
            surfaceBtn?.classList.remove('bg-surface-raised', 'text-primary');
        }
    }
}
