/**
 * Interactive "Protein Detective" Mini-Missions — hands-on challenges that
 * teach curious explorers and students how to use real structural biology
 * tools (3D Color Lenses, Atomic Distance Ruler, and Residue Inspection)
 * through live auto-verified actions.
 */
export const PROTEIN_DETECTIVE_MISSIONS = [
    {
        id: 'sickle-cell-detective',
        title: 'Case 1: The Sickle-Cell Brick Mystery',
        pdbId: '2HBS',
        tag: 'Medical Detective',
        icon: 'mystery',
        summary: 'Use the Water-Shy Color Lens and click residue #6 on Chain B to uncover the 1 brick causing sickle-cell disease.',
        steps: [
            {
                instruction: 'Step 1: Open the "Color" menu in the 3D viewer and pick "Hydrophobicity (Water-shy)" or "Clinical variants (ClinVar)".',
                hint: 'Look at the top of the 3D viewer on the right → click Color.',
                checkType: 'colorScheme',
                acceptedValues: ['hydrophobicity', 'clinical-variants'],
            },
            {
                instruction: 'Step 2: Click directly on the mutant sticky patch on Chain B around residue #6 (or click "Solve Clue" to zoom right to Valine 6!).',
                hint: 'Click any atom near the surface of Chain B (residues 4–8) in Inspect mode.',
                checkType: 'inspectResidueRange',
                chain: 'B',
                minResi: 1,
                maxResi: 12,
                autoFocus: { chain: 'B', resi: [6] },
            },
        ],
        rewardBadge: 'Medical Structure Detective',
        takeaway: 'Case Solved! Swapping just 1 surface brick from water-loving Glutamate to greasy Valine (#6 on β-globin) creates a sticky patch that glues hemoglobin molecules into stiff fibers.',
    },
    {
        id: 'caffeine-pocket-ruler',
        title: 'Case 2: Measure the Caffeine Brain Lock',
        pdbId: '3RFM',
        tag: 'Drug Hunter',
        icon: 'straighten',
        summary: 'Pick up the 3D Atomic Ruler (Measure mode) and measure a tight < 6.0 Å drug-receptor contact inside the brain receptor.',
        steps: [
            {
                instruction: 'Step 1: Click "Measure" (or press M) in the 3D viewer toolbar, then click 2 nearby atoms less than 6.0 Å apart!',
                hint: 'Zoom into the docked caffeine molecule near the top of the helices and click two neighboring atoms.',
                checkType: 'measureUnderAngstroms',
                maxDistance: 6.0,
                autoFocus: { chain: 'A', resi: [168, 253] },
            },
        ],
        rewardBadge: 'Pocket Geometry Pro',
        takeaway: 'Case Solved! Drug molecules anchor inside protein pockets through hydrogen bonds and π-stacking contacts that span just 2.8 to 4.5 Ångströms — ten-billionths of a meter!',
    },
    {
        id: 'crambin-core-explorer',
        title: 'Case 3: Peek Inside a Plant Shield',
        pdbId: '1CRN',
        tag: '3D Explorer',
        icon: 'shield',
        summary: 'Switch 3D styles to Ball & Stick and wrap Crambin in a Molecular Surface to see how nature armors tiny proteins.',
        steps: [
            {
                instruction: 'Step 1: Open "Style" in the 3D viewer and switch from Cartoon ribbons to "Ball & Stick" or "Sphere".',
                hint: 'Click Style in the top-right 3D toolbar → choose Ball & Stick.',
                checkType: 'styleChange',
                acceptedValues: ['ballstick', 'sphere', 'stick'],
            },
            {
                instruction: 'Step 2: Click "Surface" in the 3D toolbar to wrap every atom in a water-tight molecular skin!',
                hint: 'Click the Surface button next to Color in the 3D toolbar.',
                checkType: 'surfaceEnabled',
            },
        ],
        rewardBadge: 'Atomic Architect',
        takeaway: 'Case Solved! Crambin packs its atoms tightly with 3 disulfide bridges so zero water cavities weaken its core — making it one of the sharpest crystal structures ever solved!',
    },
];

/**
 * Checks whether a live 3D viewer event satisfies the active mission step.
 */
export function doesEventCompleteMissionStep(step, event) {
    if (!step || !event) return false;
    switch (step.checkType) {
        case 'colorScheme':
            return event.type === 'colorScheme' && step.acceptedValues.includes(event.scheme);
        case 'styleChange':
            return event.type === 'style' && step.acceptedValues.includes(event.style);
        case 'surfaceEnabled':
            return event.type === 'surface' && Boolean(event.visible);
        case 'measureUnderAngstroms':
            return (
                event.type === 'measure' &&
                typeof event.distance === 'number' &&
                event.distance > 0 &&
                event.distance <= step.maxDistance
            );
        case 'inspectResidueRange':
            return (
                event.type === 'inspect' &&
                typeof event.resi === 'number' &&
                event.resi >= step.minResi &&
                event.resi <= step.maxResi &&
                (!step.chain || !event.chain || event.chain === step.chain)
            );
        default:
            return false;
    }
}

/**
 * Renders the docked Protein Detective Mission tracker into `container`
 * using pure DOM node construction.
 */
export function renderMissionOverlayInto(container, { mission, stepIndex, completed, onFocusHint, onClose }) {
    container.innerHTML = '';
    if (!mission) {
        container.classList.add('hidden');
        return;
    }
    container.classList.remove('hidden');

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between gap-2';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-1.5';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined text-[16px] text-accent';
    icon.textContent = completed ? 'workspace_premium' : (mission.icon || 'mystery');
    const title = document.createElement('span');
    title.className = 'font-label-sm text-[11px] uppercase tracking-wider text-accent font-semibold';
    title.textContent = mission.title;
    left.appendChild(icon);
    left.appendChild(title);
    header.appendChild(left);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'mission-overlay-close-btn';
    closeBtn.className = 'text-secondary hover:text-primary text-[11px]';
    closeBtn.setAttribute('aria-label', 'Close detective mission');
    const closeIcon = document.createElement('span');
    closeIcon.className = 'material-symbols-outlined text-[15px]';
    closeIcon.textContent = 'close';
    closeBtn.appendChild(closeIcon);
    closeBtn.addEventListener('click', () => onClose?.());
    header.appendChild(closeBtn);
    container.appendChild(header);

    if (completed) {
        const badgeRow = document.createElement('div');
        badgeRow.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-success/15 border border-success/35 text-success font-mono text-[11px] font-semibold w-fit';
        badgeRow.textContent = `Badge Earned: ${mission.rewardBadge}`;
        container.appendChild(badgeRow);

        const takeaway = document.createElement('p');
        takeaway.className = 'font-body-sm text-[12px] text-primary leading-relaxed';
        takeaway.textContent = mission.takeaway;
        container.appendChild(takeaway);
        return;
    }

    const step = mission.steps[stepIndex] || mission.steps[0];
    const instr = document.createElement('p');
    instr.className = 'font-body-sm text-[12px] text-primary font-medium leading-snug';
    instr.textContent = step.instruction;
    container.appendChild(instr);

    const footer = document.createElement('div');
    footer.className = 'flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border-subtle';

    const progress = document.createElement('span');
    progress.className = 'font-mono text-[10px] text-muted';
    progress.textContent = `Goal ${stepIndex + 1} of ${mission.steps.length} · ${step.hint}`;
    footer.appendChild(progress);

    if (step.autoFocus && onFocusHint) {
        const hintBtn = document.createElement('button');
        hintBtn.type = 'button';
        hintBtn.id = 'mission-focus-clue-btn';
        hintBtn.className = 'px-2 py-0.5 rounded border border-accent/40 bg-accent-muted text-accent font-mono text-[10px] hover:opacity-90 transition-opacity';
        hintBtn.textContent = 'Zoom to Clue';
        hintBtn.addEventListener('click', () => onFocusHint(step.autoFocus));
        footer.appendChild(hintBtn);
    }
    container.appendChild(footer);
}
