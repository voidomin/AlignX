import { describe, it, expect, vi } from 'vitest';
import {
    renderGtexExpressionInto,
    renderLiteratureInto,
    renderStrucmotifMatchesInto,
} from './intelligenceRenderers.js';

describe('intelligenceRenderers', () => {
    it('renders GTEx 54-tissue median TPM bars and handles empty baselines', () => {
        const container = document.createElement('div');
        renderGtexExpressionInto(container, { gene_symbol: null, top_tissues: [] });
        expect(container.textContent).toContain('No human gene symbol resolved');

        renderGtexExpressionInto(container, {
            gene_symbol: 'EGFR',
            gencode_id: 'ENSG00000146648.20',
            tissue_count: 54,
            top_tissues: [
                { tissue_id: 'Skin_Sun_Exposed', tissue_name: 'Skin Sun Exposed', median_tpm: 79.6 },
                { tissue_id: 'Lung', tissue_name: 'Lung', median_tpm: 31.4 },
            ],
        });
        expect(container.textContent).toContain('EGFR (ENSG00000146648.20)');
        expect(container.textContent).toContain('79.6 TPM');
    });

    it('renders Europe PMC literature cards and triggers BibTeX copy buttons', () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        const container = document.createElement('div');

        renderLiteratureInto(container, { articles: [] });
        expect(container.textContent).toContain('No matching scientific articles');

        renderLiteratureInto(container, {
            total_count: 150,
            articles: [
                {
                    title: 'EGFR Kinase Activation Mechanism',
                    authors: 'Zhang X, Kuriyan J',
                    journal: 'Cell',
                    year: '2006',
                    cited_by_count: 2400,
                    is_open_access: true,
                    is_preprint: false,
                    pmid: '16777603',
                    url: 'https://doi.org/10.1016/j.cell.2006.05.013',
                    bibtex: '@article{Zhang200616777603,\n  title = {EGFR Kinase}\n}',
                },
            ],
        });

        expect(container.textContent).toContain('EGFR Kinase Activation Mechanism');
        container.querySelector('.literature-copy-bib-btn').click();
        expect(writeText).toHaveBeenCalledWith(expect.stringContaining('@article{Zhang200616777603'));
        container.querySelector('#literature-copy-all-bib-btn').click();
        expect(writeText).toHaveBeenCalledTimes(2);
    });

    it('renders RCSB 3D StrucMotif matches and fires 3D preview and + Add callbacks', () => {
        const onPreviewHit = vi.fn();
        const onAddHit = vi.fn();
        const container = document.createElement('div');

        renderStrucmotifMatchesInto(container, { matches: [] });
        expect(container.textContent).toContain('No convergent PDB entries');

        renderStrucmotifMatchesInto(
            container,
            {
                pdb_id: '1ACB',
                chain: 'E',
                residues: [57, 102, 195],
                total_count: 5258,
                matches: [{ pdb_id: '1QRW', score: 0.94, title: 'Chymotrypsin', resolution: 1.75 }],
            },
            { onPreviewHit, onAddHit }
        );

        expect(container.textContent).toContain('1QRW');
        container.querySelector('.strucmotif-preview-btn').click();
        expect(onPreviewHit).toHaveBeenCalledWith('1QRW', null);

        const addBtn = container.querySelector('.strucmotif-add-btn');
        addBtn.click();
        expect(onAddHit).toHaveBeenCalledWith('1QRW', null);
        expect(addBtn.textContent).toBe('Added');
    });
});
