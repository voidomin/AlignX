import {
    getAlignmentReportUrl,
    getLabNotebookIpynbUrl,
    getReportZipUrl,
    getPymolScriptUrl,
    getChimeraxScriptUrl,
    getRmsdCsvUrl,
    getCitationsUrl,
    getStructureFileUrl,
} from '../api';
import { escapeHtml } from '../escapeHtml';
import { showToast } from '../utils/toast';

function wireModalDismissLifecycle(overlay) {
    const previousFocus = document.activeElement;
    const onKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            closeModal();
        }
    };
    const closeModal = () => {
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
        previousFocus?.focus?.();
    };
    document.addEventListener('keydown', onKeyDown);
    overlay.querySelector('#close-export-modal-btn')?.addEventListener('click', closeModal);
    overlay.querySelector('#dismiss-export-modal-btn')?.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal();
    });
    overlay.querySelector('#close-export-modal-btn')?.focus();
}

function wireClipboardButton(btn, textToCopy, idleLabel) {
    if (!btn) return;
    btn.addEventListener('click', async () => {
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard API unavailable');
            }
            await navigator.clipboard.writeText(textToCopy);
            btn.textContent = 'Copied!';
            setTimeout(() => {
                if (btn.isConnected) btn.textContent = idleLabel;
            }, 2000);
        } catch {
            showToast('Could not copy automatically — select the text and press Cmd/Ctrl+C.', 'warning');
        }
    });
}

function buildMethodsParagraph(selectedPDBs, isAligned) {
    const ids = selectedPDBs.length > 0 ? selectedPDBs.join(', ') : 'target structures';
    if (isAligned) {
        return `Multiple structural alignment and superposition of ${ids} were performed in StructScope using MUSTANG v3.2.3 (Konagurthu et al., Proteins 2006) with independent pairwise TM-score normalization via tmtools (Zhang & Skolnick, NAR 2005) and interactive WebGL molecular visualization rendered in 3Dmol.js (Rego & Koes, Bioinformatics 2015). Functional domain and clinical variant annotations were aggregated via Foldseek, InterPro, SIFTS, and ClinVar.`;
    }
    return `Three-dimensional structural inspection, pocket geometry analysis, and biophysical annotation of ${ids} were performed in StructScope using BioPython (Cock et al., Bioinformatics 2009) and 3Dmol.js WebGL molecular rendering (Rego & Koes, Bioinformatics 2015), with domain and clinical annotations cross-referenced against InterPro, SIFTS, ChEMBL, and ClinVar.`;
}

export const REPORT_SECTIONS = [
    {
        key: 'summary',
        label: 'Executive Overview',
        description: 'Global RMSD, TM-score, Mustang sequence identity, and alignment length.',
        defaultChecked: true,
    },
    {
        key: 'insights',
        label: 'Structural Insights',
        description: 'Plain-English biochemical findings, fold classification, and secondary structure.',
        defaultChecked: true,
    },
    {
        key: 'heatmap',
        label: 'Pairwise RMSD Heatmap',
        description: 'Color-coded all-against-all structural deviation matrix.',
        defaultChecked: true,
    },
    {
        key: 'tree',
        label: 'Phylogenetic Tree',
        description: 'Neighbor-joining hierarchical tree diagram derived from structural distances.',
        defaultChecked: true,
    },
    {
        key: 'matrix',
        label: 'Numerical Metric Matrix',
        description: 'Raw pairwise distance table and detailed chain-by-chain stats.',
        defaultChecked: true,
    },
];

export const PRESETS = {
    executive: {
        label: 'Executive Summary',
        icon: 'summarize',
        badge: '1-Page',
        description: 'Compact high-level overview with key alignment metrics and structural insights.',
        sections: ['summary', 'insights'],
    },
    appendix: {
        label: 'Full Publication Appendix',
        icon: 'library_books',
        badge: 'Complete',
        description: 'Everything included: complete figures, phylogenetic tree, and all matrices.',
        sections: ['summary', 'insights', 'heatmap', 'tree', 'matrix'],
    },
    drugDiscovery: {
        label: 'Drug Discovery Brief',
        icon: 'science',
        badge: 'Focused',
        description: 'Targeted overview focusing on summary metrics and pairwise deviation matrix.',
        sections: ['summary', 'matrix'],
    },
};

export function showExportModal({ runId, selectedPDBs = [], onCaptureHiDpiPng = null }) {
    const existing = document.getElementById('export-studio-modal');
    if (existing) {
        existing.remove();
    }

    const overlay = document.createElement('div');
    overlay.id = 'export-studio-modal';
    overlay.className = 'fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200';

    if (!runId && selectedPDBs.length === 0) {
        overlay.innerHTML = `
            <div role="dialog" aria-modal="true" aria-labelledby="export-empty-title" class="relative w-full max-w-lg bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-4">
                <div class="flex items-start justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-lg bg-surface-raised flex items-center justify-center text-secondary">
                            <span class="material-symbols-outlined text-[24px]">description</span>
                        </div>
                        <div>
                            <h3 id="export-empty-title" class="font-headline-sm text-headline-sm font-bold text-primary">Export Studio</h3>
                            <p class="font-body-sm text-body-sm text-secondary">No active alignment results to export.</p>
                        </div>
                    </div>
                    <button id="close-export-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                        <span class="material-symbols-outlined text-[20px]">close</span>
                    </button>
                </div>
                <div class="p-4 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-secondary leading-relaxed">
                    Add 1 structure to export coordinates, 2× publication 3D figures, and manuscript methods, or select 2+ structures and click <strong class="text-primary">Run Alignment</strong> for full pairwise reports &amp; Jupyter notebooks.
                </div>
                <div class="flex justify-end pt-2">
                    <button id="dismiss-export-modal-btn" type="button" class="btn-primary px-4 py-2 rounded-md font-label-md text-label-md">
                        Understood
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        wireModalDismissLifecycle(overlay);
        return overlay;
    }

    if (!runId && selectedPDBs.length > 0) {
        const methodsText = buildMethodsParagraph(selectedPDBs, false);
        overlay.innerHTML = `
            <div role="dialog" aria-modal="true" aria-labelledby="export-single-title" class="relative w-full max-w-xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
                <div class="flex items-start justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
                            <span class="material-symbols-outlined text-[24px]">deployed_code</span>
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 id="export-single-title" class="font-headline-sm text-headline-sm font-bold text-primary">Structure &amp; Figure Export Studio</h3>
                                <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent uppercase font-semibold">Single / Pre-Align</span>
                            </div>
                            <p class="font-body-sm text-body-sm text-secondary">${escapeHtml(selectedPDBs.join(', '))}</p>
                        </div>
                    </div>
                    <button id="close-export-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                        <span class="material-symbols-outlined text-[20px]">close</span>
                    </button>
                </div>
                <div class="flex flex-col gap-2">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Coordinate Files &amp; High-DPI Figure</span>
                    <div class="flex flex-wrap gap-2">
                        ${selectedPDBs.map(pid => `
                            <a href="${getStructureFileUrl(pid, undefined, true)}" download="${escapeHtml(pid)}.pdb" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-2 rounded-md font-mono text-[12px] inline-flex items-center gap-1.5">
                                <span class="material-symbols-outlined text-[16px] text-accent">download</span>
                                <span>Download ${escapeHtml(pid)}</span>
                            </a>
                        `).join('')}
                        ${onCaptureHiDpiPng ? `
                            <button type="button" id="export-single-hidpi-btn" class="btn-primary px-3 py-2 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1.5">
                                <span class="material-symbols-outlined text-[16px]">high_quality</span>
                                <span>Capture 2× Publication PNG</span>
                            </button>
                        ` : ''}
                    </div>
                </div>
                <div class="flex flex-col gap-1.5 pt-2 border-t border-border">
                    <div class="flex items-center justify-between">
                        <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Manuscript Methods Paragraph</span>
                        <button type="button" id="copy-methods-btn" class="text-accent hover:underline font-label-sm text-[11px]">Copy Text</button>
                    </div>
                    <p id="export-methods-text" class="p-3 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-[11px] text-secondary leading-relaxed select-all">${escapeHtml(methodsText)}</p>
                </div>
                <p class="font-body-sm text-[11px] text-muted">Tip: Add 2+ structures and click <strong class="text-secondary">Run Structural Alignment</strong> to unlock pairwise PDF reports, Jupyter notebooks, and PyMOL/ChimeraX scripts.</p>
                <div class="flex justify-end pt-2 border-t border-border">
                    <button id="dismiss-export-modal-btn" type="button" class="btn-secondary px-4 py-2 rounded-md font-label-md text-label-md">Done</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        wireModalDismissLifecycle(overlay);
        overlay.querySelector('#export-single-hidpi-btn')?.addEventListener('click', () => {
            onCaptureHiDpiPng();
        });
        wireClipboardButton(overlay.querySelector('#copy-methods-btn'), methodsText, 'Copy Text');
        return overlay;
    }

    const pdbListText = selectedPDBs.length > 0 ? selectedPDBs.join(', ') : 'Aligned Structures';

    overlay.innerHTML = `
        <div role="dialog" aria-modal="true" aria-labelledby="export-run-title" class="relative w-full max-w-3xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <!-- Header -->
            <div class="flex items-start justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
                        <span class="material-symbols-outlined text-[24px]">description</span>
                    </div>
                    <div>
                        <div class="flex items-center gap-2">
                            <h3 id="export-run-title" class="font-headline-sm text-headline-sm font-bold text-primary">Custom Report &amp; Export Studio</h3>
                            <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-success/20 text-success border border-success/30 uppercase font-semibold">Active Run</span>
                        </div>
                        <p class="font-body-sm text-body-sm text-secondary">
                            Run: <span class="font-mono text-primary">${escapeHtml(runId)}</span> &middot; ${escapeHtml(pdbListText)}
                        </p>
                    </div>
                </div>
                <button id="close-export-modal-btn" type="button" class="text-secondary hover:text-primary p-1 rounded-md transition-colors" aria-label="Close modal">
                    <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <!-- Presets Section -->
            <div class="flex flex-col gap-2">
                <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">1-Click Presets</span>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    ${Object.entries(PRESETS).map(([key, preset]) => `
                        <button type="button" data-preset="${key}" class="preset-btn p-3 rounded-lg bg-surface-raised border border-border-subtle hover:border-accent hover:bg-surface-raised/80 transition-all text-left flex flex-col gap-1.5 group cursor-pointer">
                            <div class="flex items-center justify-between">
                                <span class="material-symbols-outlined text-[20px] text-accent">${preset.icon}</span>
                                <span class="px-1.5 py-0.5 rounded text-[9px] font-mono bg-accent-muted text-accent font-semibold">${preset.badge}</span>
                            </div>
                            <span class="font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">${preset.label}</span>
                            <span class="font-body-sm text-[11px] text-secondary leading-snug">${preset.description}</span>
                        </button>
                    `).join('')}
                </div>
            </div>

            <!-- Sections Customizer -->
            <div class="flex flex-col gap-2 pt-2 border-t border-border">
                <div class="flex items-baseline justify-between">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Report Figures &amp; Sections</span>
                    <button id="toggle-all-sections-btn" type="button" class="font-body-sm text-[11px] text-accent hover:underline">Deselect All</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${REPORT_SECTIONS.map(s => `
                        <label class="flex items-start gap-2.5 p-2.5 rounded-lg bg-surface-raised border border-border-subtle cursor-pointer hover:border-border transition-colors">
                            <input type="checkbox" data-section="${s.key}" class="export-section-checkbox mt-0.5 rounded border-border text-accent focus:ring-accent" ${s.defaultChecked ? 'checked' : ''}>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">${s.label}</span>
                                <span class="font-body-sm text-[11px] text-secondary leading-snug">${s.description}</span>
                            </div>
                        </label>
                    `).join('')}
                </div>
            </div>

            <!-- Export Actions Grid -->
            <div class="flex flex-col gap-2 pt-2 border-t border-border">
                <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Export Formats</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <!-- Custom HTML / PDF Report -->
                    <button id="export-html-report-btn" type="button" class="btn-primary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px]">print</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold">Custom Report (HTML / PDF)</span>
                                <span class="text-[11px] opacity-80">Renders selected sections for browser print &amp; PDF</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                    </button>

                    <!-- Full Publication ZIP -->
                    <a id="export-zip-btn" href="${getReportZipUrl(runId)}" target="_blank" rel="noopener noreferrer" class="btn-secondary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px] text-accent">folder_zip</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">Complete ZIP Bundle</span>
                                <span class="font-body-sm text-[11px] text-secondary">All PDBs, FASTAs, matrices &amp; figures</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px] text-secondary">download</span>
                    </a>

                    <!-- Jupyter Notebook -->
                    <a id="export-ipynb-btn" href="${getLabNotebookIpynbUrl(runId)}" target="_blank" rel="noopener noreferrer" class="btn-secondary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px] text-accent">terminal</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">Jupyter Notebook (.ipynb)</span>
                                <span class="font-body-sm text-[11px] text-secondary">Interactive runnable Python analysis</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px] text-secondary">download</span>
                    </a>

                    <!-- RMSD CSV -->
                    <a id="export-csv-btn" href="${getRmsdCsvUrl(runId)}" target="_blank" rel="noopener noreferrer" class="btn-secondary p-3 rounded-lg flex items-center justify-between gap-3 text-left">
                        <div class="flex items-center gap-2.5">
                            <span class="material-symbols-outlined text-[20px] text-accent">table_chart</span>
                            <div class="flex flex-col">
                                <span class="font-label-md text-label-md font-semibold text-primary">Pairwise RMSD Matrix (CSV)</span>
                                <span class="font-body-sm text-[11px] text-secondary">Raw numerical distance dataset</span>
                            </div>
                        </div>
                        <span class="material-symbols-outlined text-[18px] text-secondary">download</span>
                    </a>
                </div>

                <!-- Secondary Session Scripts -->
                <div class="flex flex-wrap items-center gap-2 pt-1 text-label-sm">
                    <span class="font-body-sm text-[11px] text-secondary mr-1">Molecular Viewers:</span>
                    <a id="export-pymol-btn" href="${getPymolScriptUrl(runId)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-primary hover:border-accent text-[11px] font-mono flex items-center gap-1 transition-colors">
                        <span class="material-symbols-outlined text-[14px] text-accent">code</span>
                        PyMOL (.pml)
                    </a>
                    <a id="export-chimerax-btn" href="${getChimeraxScriptUrl(runId)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-primary hover:border-accent text-[11px] font-mono flex items-center gap-1 transition-colors">
                        <span class="material-symbols-outlined text-[14px] text-accent">code</span>
                        ChimeraX (.cxc)
                    </a>
                    <a id="export-citations-btn" href="${getCitationsUrl(runId)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-md bg-surface-raised border border-border text-primary hover:border-accent text-[11px] font-mono flex items-center gap-1 transition-colors ml-auto">
                        <span class="material-symbols-outlined text-[14px] text-accent">format_quote</span>
                        Citations (BibTeX)
                    </a>
                </div>
            </div>

            <!-- Auto-Generated Manuscript Methods & Citations -->
            <div class="flex flex-col gap-1.5 pt-2 border-t border-border">
                <div class="flex items-center justify-between">
                    <span class="font-label-sm text-label-sm text-secondary uppercase tracking-wider">Auto-Generated Manuscript Methods</span>
                    <button type="button" id="copy-methods-btn" class="text-accent hover:underline font-label-sm text-[11px]">Copy Methods</button>
                </div>
                <p id="export-methods-text" class="p-2.5 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-[11px] text-secondary leading-relaxed select-all">${escapeHtml(buildMethodsParagraph(selectedPDBs, true))}</p>
            </div>

            <!-- Footer -->
            <div class="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <button id="dismiss-export-modal-btn" type="button" class="btn-secondary px-4 py-2 rounded-md font-label-md text-label-md">
                    Done
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    wireModalDismissLifecycle(overlay);
    wireClipboardButton(
        overlay.querySelector('#copy-methods-btn'),
        buildMethodsParagraph(selectedPDBs, true),
        'Copy Methods'
    );

    const getSelectedSections = () => {
        const checkboxes = overlay.querySelectorAll('.export-section-checkbox:checked');
        return Array.from(checkboxes).map(cb => cb.dataset.section);
    };

    const toggleAllBtn = overlay.querySelector('#toggle-all-sections-btn');
    const htmlReportBtn = overlay.querySelector('#export-html-report-btn');

    const syncSectionsUI = () => {
        const checkboxes = Array.from(overlay.querySelectorAll('.export-section-checkbox'));
        const checkedCount = checkboxes.filter(cb => cb.checked).length;
        const allChecked = checkboxes.length > 0 && checkedCount === checkboxes.length;
        if (toggleAllBtn) toggleAllBtn.textContent = allChecked ? 'Deselect All' : 'Select All';
        if (htmlReportBtn) {
            htmlReportBtn.disabled = checkedCount === 0;
            htmlReportBtn.title = checkedCount === 0 ? 'Select at least one report section first' : '';
        }
        const selectedSet = new Set(checkboxes.filter(cb => cb.checked).map(cb => cb.dataset.section));
        overlay.querySelectorAll('.preset-btn').forEach(b => {
            const preset = PRESETS[b.dataset.preset];
            const matches = Boolean(preset && preset.sections.length === selectedSet.size && preset.sections.every(s => selectedSet.has(s)));
            b.classList.toggle('border-accent', matches);
            b.classList.toggle('bg-accent/10', matches);
        });
    };

    overlay.querySelectorAll('.export-section-checkbox').forEach(cb => {
        cb.addEventListener('change', syncSectionsUI);
    });

    // Preset button click handling
    overlay.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const preset = PRESETS[btn.dataset.preset];
            if (!preset) return;
            overlay.querySelectorAll('.export-section-checkbox').forEach(cb => {
                cb.checked = preset.sections.includes(cb.dataset.section);
            });
            syncSectionsUI();
        });
    });

    // Select all toggle
    if (toggleAllBtn) {
        toggleAllBtn.addEventListener('click', () => {
            const checkboxes = overlay.querySelectorAll('.export-section-checkbox');
            const allChecked = Array.from(checkboxes).every(cb => cb.checked);
            checkboxes.forEach(cb => { cb.checked = !allChecked; });
            syncSectionsUI();
        });
    }

    // HTML / PDF Report Launch
    if (htmlReportBtn) {
        htmlReportBtn.addEventListener('click', () => {
            const sections = getSelectedSections();
            if (sections.length === 0) return;
            const url = getAlignmentReportUrl(runId, sections);
            window.open(url, '_blank');
        });
    }

    syncSectionsUI();
    return overlay;
}
