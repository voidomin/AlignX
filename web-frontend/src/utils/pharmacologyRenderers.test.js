import { describe, it, expect, vi } from 'vitest';
import {
    renderVariantLandscapeInto,
    renderClinicalLandscapeInto,
    renderLigandPharmacologyInto,
} from './pharmacologyRenderers.js';

describe('pharmacologyRenderers', () => {
    it('renders variant landscape hotspots, disease tags, and triggers 3D callbacks', () => {
        const container = document.createElement('div');
        const onHighlightResidues = vi.fn();
        const onColorAllVariants = vi.fn();

        renderVariantLandscapeInto(container, { accession: null });
        expect(container.textContent).toContain('No UniProt accession');

        renderVariantLandscapeInto(container, { accession: 'P68871', summary: { total_variants: 0 } });
        expect(container.textContent).toContain('No documented human variation');

        renderVariantLandscapeInto(
            container,
            {
                accession: 'P68871',
                chain: 'B',
                summary: {
                    total_variants: 48,
                    pathogenic_residues: 2,
                    vus_residues: 5,
                    benign_residues: 3,
                    top_diseases: [{ name: 'Sickle cell disease', count: 4 }],
                },
                per_residue: {
                    6: {
                        tier: 'pathogenic',
                        pathogenic_count: 2,
                        top_variants: [{ label: 'E7V', diseases: ['Sickle cell disease'] }],
                    },
                },
                highlight_tiers: { pathogenic: [6, 26], vus: [], benign: [] },
            },
            { chain: 'B', onHighlightResidues, onColorAllVariants }
        );

        expect(container.textContent).toContain('Sickle cell disease (4)');
        container.querySelector('#variant-color-3d-btn').click();
        expect(onColorAllVariants).toHaveBeenCalledWith('clinical-variants');

        container.querySelector('#variant-highlight-pathogenic-btn').click();
        expect(onHighlightResidues).toHaveBeenCalledWith({ B: [6, 26] });

        container.querySelector('.variant-hotspot-chip').click();
        expect(onHighlightResidues).toHaveBeenCalledWith({ B: [6] });
    });

    it('renders clinical landscape with Open Targets drugs, openFDA boxed warnings, and NCT trials', () => {
        const container = document.createElement('div');

        renderClinicalLandscapeInto(container, { accession: null });
        expect(container.textContent).toContain('No human / UniProt target');

        renderClinicalLandscapeInto(container, { accession: 'P00533', gene_symbol: 'EGFR', drugs: [], clinical_trials: { studies: [] } });
        expect(container.textContent).toContain('No clinical-stage drugs');

        renderClinicalLandscapeInto(container, {
            accession: 'P00533',
            gene_symbol: 'EGFR',
            approved_count: 4,
            total_candidates: 15,
            lead_fda_label: {
                query_name: 'Gefitinib',
                brand_names: ['IRESSA'],
                pharmacologic_class: ['Kinase Inhibitor'],
                has_boxed_warning: true,
                boxed_warning_summary: 'WARNING: PULMONARY TOXICITY',
                indications_summary: 'First-line metastatic NSCLC.',
            },
            drugs: [
                {
                    name: 'Gefitinib',
                    stage: 'Approved',
                    is_approved: true,
                    drug_type: 'Small molecule',
                    mechanisms: ['EGFR tyrosine kinase inhibitor'],
                    indications: ['NSCLC'],
                    url: 'https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL939/',
                },
            ],
            clinical_trials: {
                total_count: 120,
                studies: [
                    {
                        nct_id: 'NCT01234567',
                        title: 'Phase 3 EGFR Study',
                        status: 'Recruiting',
                        phases: ['Phase 3'],
                        conditions: ['Lung Cancer'],
                        url: 'https://clinicaltrials.gov/study/NCT01234567',
                    },
                ],
            },
        });

        expect(container.textContent).toContain('FDA Boxed Warning');
        expect(container.textContent).toContain('Gefitinib');
        expect(container.textContent).toContain('NCT01234567');
    });

    it('renders ligand ADMET scorecard and hides container when pharmacology is empty', () => {
        const container = document.createElement('div');

        renderLigandPharmacologyInto(container, { admet: null, openfda_label: null, clinical_trials: { studies: [] } });
        expect(container.classList.contains('hidden')).toBe(true);

        renderLigandPharmacologyInto(container, {
            admet: {
                molecular_weight: 194.19,
                xlogp: -0.07,
                tpsa: 58.4,
                hbond_donors: 0,
                hbond_acceptors: 3,
                rotatable_bonds: 0,
                lipinski_passes: true,
                lipinski_violations: 0,
                veber_passes: true,
                bbb_permeability: 'High',
            },
            openfda_label: {
                query_name: 'Caffeine',
                brand_names: ['CAFCIT'],
                has_boxed_warning: false,
                indications_summary: 'Apnea of prematurity.',
            },
            clinical_trials: {
                total_count: 5,
                studies: [
                    {
                        nct_id: 'NCT09999999',
                        title: 'Caffeine Trial',
                        status: 'Completed',
                        phases: ['Phase 4'],
                        conditions: ['Apnea'],
                        url: 'https://clinicaltrials.gov/study/NCT09999999',
                    },
                ],
            },
        });

        expect(container.classList.contains('hidden')).toBe(false);
        expect(container.textContent).toContain('ADMET & Drug-Likeness Scorecard');
        expect(container.textContent).toContain('Lipinski Pass (0 viol.)');
        expect(container.textContent).toContain('BBB: High');
        expect(container.textContent).toContain('NCT09999999');
    });
});
