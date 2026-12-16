import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    renderColorLegendBar,
    renderResidueInspectorCard,
    renderStoryTourOverlay,
} from './viewerOverlays.js';
import { setExperienceMode } from './experienceMode.js';
import { STORY_TOURS } from '../storyTours.js';

describe('viewerOverlays', () => {
    beforeEach(() => {
        localStorage.clear();
        setExperienceMode('explorer');
    });

    it('renders color legend bar with human-hair scale analogy in Explorer mode', () => {
        const div = document.createElement('div');
        renderColorLegendBar(div, 'hydrophobicity', 2400, 300);
        expect(div.textContent).toContain('Water-Loving vs Water-Shy');
        expect(div.textContent).toContain('human hair');
    });

    it('renders Residue Inspector + Break-a-Protein swap playground and enriches with ClinVar', async () => {
        const div = document.createElement('div');
        const onFetchClinvar = vi.fn().mockResolvedValue({
            gene: 'HBB',
            clinvar: { clinical_significance: 'Pathogenic' },
        });

        renderResidueInspectorCard(div, {
            atom: { resn: 'GLU', resi: 6, chain: 'B', b: 18.4 },
            pdbId: '4HHB',
            isPlddt: false,
            onFetchClinvar,
        });

        expect(div.textContent).toContain('Glutamate');
        const swapValBtn = div.querySelector('[data-swap="V"]');
        swapValBtn.click();
        await Promise.resolve();
        await Promise.resolve();

        expect(onFetchClinvar).toHaveBeenCalledWith('4HHB', 'B', 6, 'V');
        expect(div.textContent).toContain('ClinVar (HBB): Pathogenic');

        setExperienceMode('researcher');
        div.querySelector('[data-swap="W"]').click();
        await Promise.resolve();
        await Promise.resolve();
        expect(div.textContent).toContain('ΔV');

        const onClose = vi.fn();
        renderResidueInspectorCard(div, { atom: { resn: 'ATP', resi: 400 }, pdbId: '1ATP', isPlddt: true, onClose });
        div.querySelector('#inspect-card-close-btn').click();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('steps forward and exits a Guided 3D Story Tour', () => {
        const div = document.createElement('div');
        const onStepChange = vi.fn();
        const onExit = vi.fn();
        const tour = STORY_TOURS[0];

        renderStoryTourOverlay(div, { tour, chapterIndex: 0, onStepChange, onExit });
        expect(div.textContent).toContain(tour.title);
        div.querySelector('#story-tour-next-btn').click();
        expect(onStepChange).toHaveBeenCalledWith(1);

        renderStoryTourOverlay(div, {
            tour,
            chapterIndex: tour.chapters.length - 1,
            onStepChange,
            onExit,
        });
        div.querySelector('#story-tour-next-btn').click();
        expect(onExit).toHaveBeenCalledTimes(1);
    });
});
