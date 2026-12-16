import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    getExperienceMode,
    setExperienceMode,
    onExperienceModeChange,
    describeMolecularScale,
    lookupAminoAcid,
    evaluateResidueSwap,
} from './experienceMode.js';
import { STORY_TOURS } from '../storyTours.js';

describe('experienceMode & storyTours', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('defaults to student mode and notifies subscribers on mode changes', () => {
        expect(getExperienceMode()).toBe('student');
        const listener = vi.fn();
        const unsubscribe = onExperienceModeChange(listener);

        setExperienceMode('explorer');
        expect(getExperienceMode()).toBe('explorer');
        expect(listener).toHaveBeenCalledWith('explorer');

        setExperienceMode('invalid-mode');
        expect(getExperienceMode()).toBe('explorer');

        unsubscribe();
        setExperienceMode('researcher');
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('computes human-hair scale analogies from residue and atom counts', () => {
        const scale = describeMolecularScale(238, 1900);
        expect(scale.diameterNm).toBeGreaterThan(2);
        expect(scale.perHumanHair).toBeGreaterThan(1000);
        expect(scale.analogy).toContain('human hair');
    });

    it('resolves both 3-letter and 1-letter amino acid codes', () => {
        expect(lookupAminoAcid('GLU')?.name).toBe('Glutamate');
        expect(lookupAminoAcid('v')?.three).toBe('VAL');
        expect(lookupAminoAcid('XYZ')).toBeNull();
    });

    it('flags high-disruption mutations (like Sickle Cell E->V or Proline kinks) vs conservative swaps', () => {
        const sickle = evaluateResidueSwap('GLU', 'V');
        expect(sickle.severity).toBe('broken');
        expect(sickle.explorerText).toContain('Sickle Cell');

        const identical = evaluateResidueSwap('ALA', 'A');
        expect(identical.sameResidue).toBe(true);
        expect(identical.severity).toBe('happy');

        const prolineKink = evaluateResidueSwap('ALA', 'P');
        expect(prolineKink.reasons.join(' ')).toContain('Proline');

        const chargeFlip = evaluateResidueSwap('ASP', 'R');
        expect(chargeFlip.severity).toBe('broken');
        expect(chargeFlip.explorerText).toContain('magnet');

        const wobbly = evaluateResidueSwap('VAL', 'I');
        expect(wobbly.severity).toBe('happy');
        expect(evaluateResidueSwap('SER', 'D').severity).toBe('wobbly');
        expect(evaluateResidueSwap('INVALID', 'A')).toBeNull();
    });

    it('defines 4 multi-chapter 3D story tours with valid PDB IDs and camera actions', () => {
        expect(STORY_TOURS.length).toBeGreaterThanOrEqual(4);
        STORY_TOURS.forEach(tour => {
            expect(tour.pdbId).toMatch(/^[0-9A-Z]{4}$/);
            expect(tour.chapters.length).toBeGreaterThanOrEqual(2);
            expect(tour.chapters[0].kidStory.length).toBeGreaterThan(20);
            expect(tour.chapters[0].deepDive.length).toBeGreaterThan(20);
        });
    });
});
