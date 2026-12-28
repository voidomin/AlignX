import { describe, it, expect, vi } from 'vitest';
import {
    PROTEIN_DETECTIVE_MISSIONS,
    doesEventCompleteMissionStep,
    renderMissionOverlayInto,
} from './proteinMissions.js';

describe('proteinMissions', () => {
    it('evaluates all 5 interactive mission completion rules accurately', () => {
        expect(PROTEIN_DETECTIVE_MISSIONS).toHaveLength(3);

        const [m1, m2, m3] = PROTEIN_DETECTIVE_MISSIONS;
        expect(doesEventCompleteMissionStep(m1.steps[0], { type: 'colorScheme', scheme: 'hydrophobicity' })).toBe(true);
        expect(doesEventCompleteMissionStep(m1.steps[0], { type: 'colorScheme', scheme: 'chain' })).toBe(false);
        expect(doesEventCompleteMissionStep(m1.steps[1], { type: 'inspect', chain: 'B', resi: 6 })).toBe(true);
        expect(doesEventCompleteMissionStep(m1.steps[1], { type: 'inspect', chain: 'A', resi: 6 })).toBe(false);

        expect(doesEventCompleteMissionStep(m2.steps[0], { type: 'measure', distance: 3.4 })).toBe(true);
        expect(doesEventCompleteMissionStep(m2.steps[0], { type: 'measure', distance: 9.8 })).toBe(false);

        expect(doesEventCompleteMissionStep(m3.steps[0], { type: 'style', style: 'ballstick' })).toBe(true);
        expect(doesEventCompleteMissionStep(m3.steps[1], { type: 'surface', visible: true })).toBe(true);
        expect(doesEventCompleteMissionStep({ checkType: 'unknown' }, { type: 'style' })).toBe(false);
    });

    it('renders active mission clues and completed reward badge overlay', () => {
        const container = document.createElement('div');
        const onFocusHint = vi.fn();
        const onClose = vi.fn();
        const mission = PROTEIN_DETECTIVE_MISSIONS[1];

        renderMissionOverlayInto(container, {
            mission,
            stepIndex: 0,
            completed: false,
            onFocusHint,
            onClose,
        });
        expect(container.classList.contains('hidden')).toBe(false);
        expect(container.textContent).toContain('Measure');
        container.querySelector('#mission-focus-clue-btn').click();
        expect(onFocusHint).toHaveBeenCalledWith({ chain: 'A', resi: [168, 253] });

        renderMissionOverlayInto(container, {
            mission,
            stepIndex: 1,
            completed: true,
            onFocusHint,
            onClose,
        });
        expect(container.textContent).toContain('Pocket Geometry Pro');
        container.querySelector('#mission-overlay-close-btn').click();
        expect(onClose).toHaveBeenCalled();
    });
});
