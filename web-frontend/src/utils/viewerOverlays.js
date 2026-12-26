import { escapeHtml } from '../escapeHtml';
import {
    getExperienceMode,
    lookupAminoAcid,
    evaluateResidueSwap,
    MUTATION_PLAYGROUND_SWAPS,
    describeMolecularScale,
} from './experienceMode';

const COLOR_LEGEND_INFO = {
    chain: { label: 'Chain / Structure Identity', gradient: 'linear-gradient(90deg,#8B5CF6,#06B6D4,#EC4899,#A3E635,#FB923C)', low: 'Chain A', high: 'Chain N' },
    secondary: { label: 'Secondary Structure', gradient: 'linear-gradient(90deg,#FF0080,#FFC800,#FFFFFF)', low: 'Helix', high: 'Sheet / Loop' },
    spectrum: { label: 'Sequence Rainbow (N→C)', gradient: 'linear-gradient(90deg,#3B82F6,#22C55E,#EAB308,#EF4444)', low: 'Start (N)', high: 'End (C)' },
    element: { label: 'Chemical Elements (CPK)', gradient: 'linear-gradient(90deg,#9CA3AF,#3B82F6,#EF4444,#EAB308)', low: 'C / N', high: 'O / S' },
    hydrophobicity: { label: 'Water-Loving vs Water-Shy', gradient: 'linear-gradient(90deg,#06B6D4 0%,#06B6D4 48%,#EAB308 52%,#EAB308 100%)', low: 'Water-Loving', high: 'Greasy Core' },
    charge: { label: 'Electric Charge', gradient: 'linear-gradient(90deg,#EF4444,#94A3B8,#3B82F6)', low: 'Negative (−)', high: 'Positive (+)' },
    bfactor: { label: 'Atomic Motion (B-factor)', gradient: 'linear-gradient(90deg,#3B82F6,#F8FAFC,#EF4444)', low: 'Rigid', high: 'Wiggly' },
    confidence: { label: 'AI Confidence (pLDDT)', gradient: 'linear-gradient(90deg,#EF4444,#EAB308,#22C55E,#3B82F6)', low: 'Uncertain', high: 'Very Sure' },
    flexibility: { label: 'Predicted Wiggle (GNM)', gradient: 'linear-gradient(90deg,#22C55E,#B23A3A)', low: 'Stiff Core', high: 'Flexible Loop' },
    missense: { label: 'Mutation Sensitivity', gradient: 'linear-gradient(90deg,#22C55E,#B23A3A)', low: 'Safe to Swap', high: 'Disease-Sensitive' },
    domain: { label: 'Functional Domains (InterPro)', gradient: 'linear-gradient(90deg,#38BDF8,#F472B6,#84CC16,#A78BFA)', low: 'Domain 1', high: 'Domain N' },
    disorder: { label: 'Intrinsic Disorder (MobiDB)', gradient: 'linear-gradient(90deg,#22C55E,#B23A3A)', low: 'Folded', high: 'Unstructured' },
    'pae-domains': { label: 'Rigid AI Blocks (PAE)', gradient: 'linear-gradient(90deg,#38BDF8,#F472B6,#84CC16)', low: 'Block 1', high: 'Block N' },
    'clinical-variants': { label: 'Clinical Variants (ClinVar)', gradient: 'linear-gradient(90deg,#10B981,#F59E0B,#EF4444)', low: 'Benign', high: 'Pathogenic' },
};

export function renderColorLegendBar(container, schemeKey, atomCount = 0, residueCount = 0) {
    if (!container) return;
    const info = COLOR_LEGEND_INFO[schemeKey] || COLOR_LEGEND_INFO.chain;
    const mode = getExperienceMode();
    const scale = atomCount > 0 ? describeMolecularScale(residueCount, atomCount) : null;

    container.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'flex flex-col gap-1';

    const title = document.createElement('span');
    title.className = 'font-label-sm text-[10px] text-secondary uppercase tracking-wider';
    title.textContent = info.label;

    const barWrap = document.createElement('div');
    barWrap.className = 'flex items-center gap-1.5';

    const low = document.createElement('span');
    low.className = 'font-mono text-[10px] text-muted';
    low.textContent = info.low;

    const bar = document.createElement('div');
    bar.className = 'h-1.5 w-20 rounded-full border border-border-subtle';
    bar.style.background = info.gradient;

    const high = document.createElement('span');
    high.className = 'font-mono text-[10px] text-muted';
    high.textContent = info.high;

    barWrap.appendChild(low);
    barWrap.appendChild(bar);
    barWrap.appendChild(high);
    row.appendChild(title);
    row.appendChild(barWrap);

    if (scale) {
        const scaleEl = document.createElement('span');
        scaleEl.className = 'font-body-sm text-[10px] text-muted pt-0.5 border-t border-border-subtle';
        scaleEl.textContent = mode === 'explorer'
            ? `Tiny scale: ${scale.analogy}`
            : `${atomCount.toLocaleString('en-US')} atoms · ${scale.headline}`;
        scaleEl.title = scale.analogy;
        row.appendChild(scaleEl);
    }

    container.appendChild(row);
}

function _formatAtomMetric(bVal, isPlddt) {
    if (!bVal) return null;
    return isPlddt ? `pLDDT ${bVal}` : `B-factor ${bVal}`;
}

function _resolveVerdictColor(severity) {
    if (severity === 'broken') return 'text-error';
    if (severity === 'wobbly') return 'text-warning';
    return 'text-success';
}

function _resolveModeText(result, activeMode) {
    if (activeMode === 'explorer') return result.explorerText;
    if (activeMode === 'researcher') return result.researcherText;
    return result.studentText;
}

async function _enrichClinvarLine(clinvarLine, { pdbId, atom, mutant, onFetchClinvar }) {
    if (!clinvarLine) return;
    clinvarLine.textContent = 'Checking human ClinVar medical records…';
    try {
        const clinical = await onFetchClinvar(pdbId, atom.chain, atom.resi, mutant);
        const sig = clinical?.clinvar?.clinical_significance;
        const gene = clinical?.gene || '';
        if (sig) {
            clinvarLine.textContent = `ClinVar (${gene || pdbId}): ${sig}`;
            clinvarLine.className = 'text-[10px] text-accent mt-1 font-mono font-semibold';
        } else {
            clinvarLine.textContent = gene
                ? `Gene ${gene}: No documented human ClinVar disease entry for this exact swap.`
                : 'Biophysical simulation (no external ClinVar record linked).';
        }
    } catch {
        clinvarLine.textContent = 'Biophysical simulation active.';
    }
}

/**
 * Renders the floating Residue Inspector + "Break a Protein" Mutation Playground
 * when an atom is clicked in Inspect mode.
 */
export function renderResidueInspectorCard(container, { atom, pdbId, isPlddt, onClose, onFetchClinvar }) {
    if (!container || !atom) return;
    const mode = getExperienceMode();
    const aa = lookupAminoAcid(atom.resn);
    const titleText = aa
        ? `${aa.name} (${aa.three} / ${aa.letter}) · #${atom.resi}`
        : `${atom.resn || 'HET'} #${atom.resi ?? '?'}`;
    const chainText = atom.chain ? `Chain ${atom.chain}` : 'Model';
    const bVal = typeof atom.b === 'number' ? atom.b.toFixed(1) : null;
    const metricText = _formatAtomMetric(bVal, isPlddt);
    const atomSubtitle = aa
        ? aa.kidRole
        : `Atom ${atom.atom || atom.elem || ''} at (${atom.x?.toFixed?.(1) ?? 0}, ${atom.y?.toFixed?.(1) ?? 0}, ${atom.z?.toFixed?.(1) ?? 0})`;

    container.classList.remove('hidden');
    container.innerHTML = `
        <div class="flex items-start justify-between gap-2">
            <div class="flex flex-col gap-0.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-label-md text-label-md font-semibold text-primary">${escapeHtml(titleText)}</span>
                    <span class="px-1.5 py-0.5 rounded bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary">${escapeHtml(chainText)}</span>
                    ${aa ? `<span class="px-1.5 py-0.5 rounded bg-accent-muted text-accent font-mono text-[10px]">${escapeHtml(aa.group)}</span>` : ''}
                    ${metricText ? `<span class="px-1.5 py-0.5 rounded bg-surface-raised border border-border-subtle font-mono text-[10px] text-muted">${escapeHtml(metricText)}</span>` : ''}
                </div>
                <span class="font-body-sm text-[11px] text-secondary">${escapeHtml(atomSubtitle)}</span>
            </div>
            <button type="button" id="inspect-card-close-btn" class="text-secondary hover:text-primary shrink-0" aria-label="Close inspector">
                <span class="material-symbols-outlined text-[16px]">close</span>
            </button>
        </div>
        ${aa ? `
        <div class="pt-2 mt-1 border-t border-border-subtle flex flex-col gap-1.5">
            <span class="font-label-sm text-[10px] uppercase tracking-wider text-accent flex items-center gap-1">
                <span class="material-symbols-outlined text-[13px]">science</span>
                ${mode === 'explorer' ? 'Break-a-Protein Playground: Swap this brick!' : 'Test Amino-Acid Substitution'}
            </span>
            <div class="flex flex-wrap gap-1">
                ${MUTATION_PLAYGROUND_SWAPS.map(sw => `
                    <button type="button" data-swap="${sw.key}" class="inspect-swap-btn px-2 py-1 rounded bg-surface-raised border border-border-subtle hover:border-accent text-[10px] font-label-sm text-secondary hover:text-primary transition-colors inline-flex items-center gap-1">
                        <span class="material-symbols-outlined text-[12px] text-accent">${sw.icon}</span>
                        <span>${escapeHtml(mode === 'explorer' ? sw.explorerLabel : sw.label)}</span>
                    </button>
                `).join('')}
            </div>
            <div id="inspect-swap-verdict" class="hidden p-2 rounded bg-surface-raised border border-border-subtle text-[11px] leading-snug"></div>
        </div>
        ` : ''}
    `;

    container.querySelector('#inspect-card-close-btn')?.addEventListener('click', () => {
        container.classList.add('hidden');
        container.innerHTML = '';
        onClose?.();
    });

    container.querySelectorAll('.inspect-swap-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const mutant = btn.dataset.swap;
            const verdictEl = container.querySelector('#inspect-swap-verdict');
            const result = verdictEl ? evaluateResidueSwap(atom.resn, mutant) : null;
            if (!result || !verdictEl) return;

            const colorClass = _resolveVerdictColor(result.severity);
            const bodyText = _resolveModeText(result, getExperienceMode());

            verdictEl.classList.remove('hidden');
            verdictEl.innerHTML = `
                <div class="font-semibold ${colorClass} mb-0.5">${escapeHtml(result.badge)}</div>
                <div class="text-secondary">${escapeHtml(bodyText)}</div>
                <div id="inspect-clinvar-line" class="text-[10px] text-muted mt-1 font-mono"></div>
            `;

            const clinvarEl = verdictEl.querySelector('#inspect-clinvar-line');
            if (!result.sameResidue && pdbId && atom.chain && typeof atom.resi === 'number' && onFetchClinvar) {
                void _enrichClinvarLine(clinvarEl, {
                    pdbId,
                    atom,
                    mutant,
                    onFetchClinvar,
                });
            } else if (clinvarEl && !result.sameResidue) {
                clinvarEl.textContent = 'Biophysical property simulation (no chain-linked ClinVar record).';
            }
        });
    });
}

/**
 * Renders the Guided 3D Story Tour stepper overlay inside the 3D viewport.
 */
export function renderStoryTourOverlay(container, { tour, chapterIndex, onStepChange, onExit }) {
    if (!container || !tour) return;
    const chapter = tour.chapters[chapterIndex] || tour.chapters[0];
    const mode = getExperienceMode();
    const isFirst = chapterIndex <= 0;
    const isLast = chapterIndex >= tour.chapters.length - 1;

    container.classList.remove('hidden');
    container.innerHTML = `
        <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px] text-accent">${escapeHtml(tour.icon || 'auto_stories')}</span>
                <span class="font-label-sm text-[11px] uppercase tracking-wider text-accent font-semibold">${escapeHtml(tour.title)}</span>
            </div>
            <button type="button" id="story-tour-close-btn" class="text-secondary hover:text-primary text-[11px] inline-flex items-center gap-0.5" aria-label="Exit story tour">
                <span class="material-symbols-outlined text-[15px]">close</span>
            </button>
        </div>
        <div class="font-label-md text-label-md font-semibold text-primary">${escapeHtml(chapter.title)}</div>
        <p class="font-body-sm text-[12px] text-primary leading-relaxed">${escapeHtml(chapter.kidStory)}</p>
        <details class="group" ${mode === 'researcher' ? 'open' : ''}>
            <summary class="cursor-pointer select-none font-mono text-[10px] text-secondary hover:text-accent list-none [&::-webkit-details-marker]:hidden inline-flex items-center gap-1">
                <span class="material-symbols-outlined text-[13px] transition-transform group-open:rotate-90">chevron_right</span>
                <span>Science Deep Dive</span>
            </summary>
            <p class="font-body-sm text-[11px] text-secondary mt-1 pl-3 border-l border-accent/40 leading-snug">${escapeHtml(chapter.deepDive)}</p>
        </details>
        <div class="flex items-center justify-between pt-1.5 border-t border-border-subtle">
            <span class="font-mono text-[10px] text-muted">Step ${chapterIndex + 1} of ${tour.chapters.length}</span>
            <div class="flex items-center gap-1.5">
                <button type="button" id="story-tour-prev-btn" ${isFirst ? 'disabled' : ''} class="px-2.5 py-1 rounded bg-surface-raised border border-border-subtle text-[11px] font-label-sm text-secondary hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed">Prev</button>
                <button type="button" id="story-tour-next-btn" class="px-2.5 py-1 rounded bg-accent text-bg text-[11px] font-label-sm font-semibold hover:opacity-90">${isLast ? 'Finish' : 'Next →'}</button>
            </div>
        </div>
    `;

    container.querySelector('#story-tour-close-btn')?.addEventListener('click', () => {
        container.classList.add('hidden');
        container.innerHTML = '';
        if (onExit) onExit();
    });
    container.querySelector('#story-tour-prev-btn')?.addEventListener('click', () => {
        if (!isFirst && onStepChange) onStepChange(chapterIndex - 1);
    });
    container.querySelector('#story-tour-next-btn')?.addEventListener('click', () => {
        if (isLast) {
            container.classList.add('hidden');
            container.innerHTML = '';
            if (onExit) onExit();
        } else if (onStepChange) {
            onStepChange(chapterIndex + 1);
        }
    });
}
