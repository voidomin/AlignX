import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AnalyticsTab } from './AnalyticsTab.js';

vi.mock('../api.js', () => ({
    fetchAnnotations: vi.fn(),
    fetchContactMap: vi.fn(),
    fetchDifferenceDistance: vi.fn(),
    fetchMutationImpact: vi.fn(),
    resolveVariantImpact: vi.fn(),
    fetchVariantLandscape: vi.fn(),
    fetchClinicalLandscape: vi.fn(),
    fetchGtexExpression: vi.fn(),
    fetchLiterature: vi.fn(),
    fetchStrucmotifSearch: vi.fn(),
    fetchPae: vi.fn(),
    fetchFlexibility: vi.fn(),
    submitDdgStabilityJob: vi.fn(),
    submitInterproscanJob: vi.fn(),
    pollJobUntilDone: vi.fn(),
}));

import { fetchAnnotations, fetchContactMap, fetchDifferenceDistance, fetchMutationImpact, resolveVariantImpact, fetchVariantLandscape, fetchClinicalLandscape, fetchGtexExpression, fetchLiterature, fetchStrucmotifSearch, fetchPae, fetchFlexibility, submitDdgStabilityJob, submitInterproscanJob, pollJobUntilDone } from '../api.js';

function makeTab(overrides = {}) {
    return new AnalyticsTab(overrides);
}

function structuresFor(pdbIds, chainSelections = {}) {
    return pdbIds.map(pdbId => ({ pdbId, chain: chainSelections[pdbId] }));
}

describe('AnalyticsTab', () => {
    beforeEach(() => {
        global.Plotly = { newPlot: vi.fn() };
    });

    afterEach(() => {
        vi.clearAllMocks();
        delete global.Plotly;
    });

    it('shows the pre-run placeholder for insights before any run', () => {
        const tab = makeTab();
        tab.render();

        expect(tab.element.querySelectorAll('#analytics-insights-list li')).toHaveLength(0);
        const empty = tab.element.querySelector('#analytics-insights-empty');
        expect(empty.classList.contains('hidden')).toBe(false);
        expect(empty.textContent).toContain('Run alignment');
    });

    it('renders insight bullets with **bold** markdown converted to <strong>', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], [
            '**Best Match**: `4RLT` and `3UG9` are nearly identical (0.42 Å).',
            'Plain insight with no markdown.',
        ]);

        const items = tab.element.querySelectorAll('#analytics-insights-list li');
        expect(items).toHaveLength(2);
        expect(items[0].innerHTML).toContain('<strong>Best Match</strong>');
        expect(items[1].textContent).toBe('Plain insight with no markdown.');
        expect(tab.element.querySelector('#analytics-insights-empty').classList.contains('hidden')).toBe(true);
    });

    it('renders a real inline SVG icon from a leading [[icon_name]] marker, stripped from the text', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], [
            '[[check_circle]] **High Homogeneity**: very similar (0.42 Å).',
        ]);

        const item = tab.element.querySelector('#analytics-insights-list li');
        const icon = item.querySelector('svg');
        expect(icon).not.toBeNull();
        expect(icon.children.length).toBeGreaterThan(0);
        expect(item.textContent).not.toContain('[[check_circle]]');
        expect(item.querySelector('strong').textContent).toBe('High Homogeneity');
    });

    it('renders a plain insight with no icon svg when there is no [[icon_name]] marker', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], ['Plain insight with no markdown.']);

        const item = tab.element.querySelector('#analytics-insights-list li');
        expect(item.querySelector('svg')).toBeNull();
        expect(item.textContent).toBe('Plain insight with no markdown.');
    });

    it('renders no icon svg for an unrecognized icon name, but still shows the text', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], ['[[not_a_real_icon]] Some insight text.']);

        const item = tab.element.querySelector('#analytics-insights-list li');
        expect(item.querySelector('svg')).toBeNull();
        expect(item.textContent).toBe('Some insight text.');
    });

    it('toggles viewMode between simple overview and deep dive when buttons are clicked', () => {
        const tab = makeTab();
        tab.render();

        expect(tab.viewMode).toBe('simple');
        const deepBtn = tab.element.querySelector('#viewmode-btn-deep');
        const simpleBtn = tab.element.querySelector('#viewmode-btn-simple');

        deepBtn.click();
        expect(tab.viewMode).toBe('deep');
        expect(deepBtn.className).toContain('font-semibold');

        simpleBtn.click();
        expect(tab.viewMode).toBe('simple');
        expect(simpleBtn.className).toContain('font-semibold');
    });

    it('escapes HTML in insight text before applying markdown formatting', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], [
            '**Bold** <img src=x onerror=alert(1)>',
        ]);

        const item = tab.element.querySelector('#analytics-insights-list li');
        expect(item.querySelector('img')).toBeNull();
        expect(item.innerHTML).toContain('&lt;img');
        expect(item.innerHTML).toContain('<strong>Bold</strong>');
    });

    it('shows the "no insights" empty state for a completed run with none', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], []);

        expect(tab.element.querySelectorAll('#analytics-insights-list li')).toHaveLength(0);
        const empty = tab.element.querySelector('#analytics-insights-empty');
        expect(empty.classList.contains('hidden')).toBe(false);
        expect(empty.textContent).toContain('No automated insights available');
    });

    it('renders a TM-score/GDT-TS row per structure when quality_metrics is present', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], [], {
            '4RLT': { tm_score: 0.912, gdt_ts: 0.874 },
            '3UG9': { tm_score: 0.885, gdt_ts: 0.831 },
        });

        const card = tab.element.querySelector('#quality-metrics-table-card');
        expect(card.classList.contains('hidden')).toBe(false);
        const rows = tab.element.querySelectorAll('#quality-metrics-table-body tr');
        expect(rows).toHaveLength(2);
        expect(rows[0].textContent).toContain('4RLT');
        expect(rows[0].textContent).toContain('0.912');
        expect(rows[0].textContent).toContain('0.874');
    });

    it('hides the quality-metrics table when no quality_metrics is given', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], []);

        const card = tab.element.querySelector('#quality-metrics-table-card');
        expect(card.classList.contains('hidden')).toBe(true);
    });

    it('renders %helix/%sheet/%coil when secondary_structure_stats is present', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, {
            secondaryStructure: { total_residues: 100, helix_percent: 45.5, sheet_percent: 20.25, coil_percent: 34.25 },
        }, [], []);

        const card = tab.element.querySelector('#secondary-structure-card');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(tab.element.querySelector('#ss-helix-percent').innerText).toBe('45.5%');
        expect(tab.element.querySelector('#ss-sheet-percent').innerText).toBe('20.3%');
        expect(tab.element.querySelector('#ss-coil-percent').innerText).toBe('34.3%');
    });

    it('hides the secondary-structure section when no stats are given, or when total_residues is 0', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], []);
        expect(tab.element.querySelector('#secondary-structure-card').classList.contains('hidden')).toBe(true);

        tab.updateResults('run_1', null, { secondaryStructure: { total_residues: 0, helix_percent: 0, sheet_percent: 0, coil_percent: 0 } }, [], []);
        expect(tab.element.querySelector('#secondary-structure-card').classList.contains('hidden')).toBe(true);
    });

    it('still populates the Ramachandran section from the bundled structuralStats.ramachandran', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, {
            ramachandran: { favored_percent: 92.5, outlier_count: 2, outliers_list: ['PRO12 (Chain A)'] },
        }, [], []);

        expect(tab.element.querySelector('#ramachandran-score').innerText).toBe('92.5%');
        expect(tab.element.querySelector('#ramachandran-outliers').innerText).toBe(2);
    });

    it('renders a pairwise TM-score row per pair when tmScoreMatrix is present', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, {
            tmScoreMatrix: {
                index: ['4RLT', '3UG9', '1ABC'],
                columns: ['4RLT', '3UG9', '1ABC'],
                data: [
                    [1.0, 0.812, 0.55],
                    [0.812, 1.0, 0.61],
                    [0.55, 0.61, 1.0],
                ],
            },
        }, [], []);

        const card = tab.element.querySelector('#pairwise-tm-score-card');
        expect(card.classList.contains('hidden')).toBe(false);
        const rows = tab.element.querySelectorAll('#pairwise-tm-score-table-body tr');
        expect(rows).toHaveLength(3);
        expect(rows[0].textContent).toContain('4RLT');
        expect(rows[0].textContent).toContain('3UG9');
        expect(rows[0].textContent).toContain('0.812');
    });

    it('hides the pairwise TM-score table when no tmScoreMatrix is given, or for a single structure', () => {
        const tab = makeTab();
        tab.render();

        tab.updateResults('run_1', null, null, [], []);
        expect(tab.element.querySelector('#pairwise-tm-score-card').classList.contains('hidden')).toBe(true);

        tab.updateResults('run_1', null, { tmScoreMatrix: { index: ['4RLT'], columns: ['4RLT'], data: [[1.0]] } }, [], []);
        expect(tab.element.querySelector('#pairwise-tm-score-card').classList.contains('hidden')).toBe(true);
    });

    it('sub-tab switching still works, including the new insights sub-tab', () => {
        const tab = makeTab();
        tab.render();

        tab.switchSubTab('insights');
        expect(tab.element.querySelector('[data-panel="insights"]').classList.contains('hidden')).toBe(false);
        expect(tab.element.querySelector('[data-panel="quality"]').classList.contains('hidden')).toBe(true);

        tab.switchSubTab('rmsf');
        expect(tab.element.querySelector('[data-panel="rmsf"]').classList.contains('hidden')).toBe(false);
        expect(tab.element.querySelector('[data-panel="insights"]').classList.contains('hidden')).toBe(true);
    });

    describe('functional annotation sub-tab', () => {
        it('loads annotations for a single un-aligned structure (no completed run)', async () => {
            // Regression: this sub-tab used to gate entirely on
            // this.currentRunId, which meant it never worked for a lone
            // structure that had never been through a Compare alignment -
            // fetchAnnotations takes no run_id at all, so there was never
            // a backend reason for that gate.
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults(null, null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            tab.switchSubTab('annotations');
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchAnnotations).toHaveBeenCalledWith('4HHB', 'A');
            expect(tab.element.querySelector('#annotations-content').textContent).toContain('Globin');
        });

        it('populates the structure picker from selectedPDBs', () => {
            const tab = makeTab();
            tab.render();

            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', 'AF-P69905-F1'], { '4HHB': 'A' }));

            const options = Array.from(tab.element.querySelector('#annotations-structure-select').options).map(o => o.value);
            expect(options).toEqual(['4HHB', 'AF-P69905-F1']);
        });

        it('fetches annotation per structure with its chain and renders domains/GO terms', async () => {
            fetchAnnotations.mockImplementation(async (pdbId) => {
                if (pdbId === '4HHB') {
                    return {
                        annotation: {
                            pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                            domains: [{ name: 'Globin', type: 'domain' }],
                            go_terms: [{ id: 'GO:0005344', name: 'oxygen carrier activity', aspect: 'F' }],
                            reactome_pathways: [],
                        },
                    };
                }
                return {
                    annotation: {
                        pdb_id: 'AF-P69905-F1', chain: null, accession: 'P69905',
                        domains: [{ name: 'Globin', type: 'domain' }],
                        go_terms: [],
                        reactome_pathways: [],
                    },
                };
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', 'AF-P69905-F1'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(fetchAnnotations).toHaveBeenCalledWith('4HHB', 'A');
            expect(fetchAnnotations).toHaveBeenCalledWith('AF-P69905-F1', undefined);
            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('P69905');
            expect(content.textContent).toContain('Globin');
            expect(content.textContent).toContain('oxygen carrier activity');
        });

        it('renders the real UniProt function summary when one resolves', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [],
                    function_summary: 'Involved in oxygen transport from the lung',
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .toContain('Involved in oxygen transport from the lung');
        });

        it('renders the real Human Protein Atlas tissue/subcellular expression when it resolves', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [], reactome_pathways: [],
                    tissue_expression: {
                        tissue_specificity: 'Tissue enhanced',
                        tissue_distribution: 'Detected in some',
                        subcellular_location: ['Cytosol', 'Nucleoplasm'],
                    },
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Tissue enhanced');
            expect(content.textContent).toContain('Detected in some');
            expect(content.textContent).toContain('Cytosol');
            expect(content.textContent).toContain('Nucleoplasm');
        });

        it('renders real KEGG pathways in their own labeled list, alongside Reactome', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [],
                    reactome_pathways: [{ id: 'R-HSA-1247673', name: 'Erythrocytes take up oxygen' }],
                    kegg_pathways: [{ id: 'hsa05144', name: 'Malaria' }],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('KEGG pathways');
            expect(content.textContent).toContain('Malaria');
            expect(content.textContent).toContain('Reactome pathways');
            expect(content.textContent).toContain('Erythrocytes take up oxygen');
        });

        it('does not render a KEGG pathways section when none resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [], kegg_pathways: [],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .not.toContain('KEGG pathways');
        });

        it('renders real cross-species ortholog gene symbols (OrthoDB) when they resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [], reactome_pathways: [],
                    orthologs: { mouse: ['HBA', 'Hba-x'], zebrafish: ['hbae1'] },
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Orthologs (OrthoDB)');
            expect(content.textContent).toContain('Mouse: HBA, Hba-x');
            expect(content.textContent).toContain('Zebrafish: hbae1');
        });

        it('does not render an orthologs section when none resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [], orthologs: null,
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .not.toContain('Orthologs (OrthoDB)');
        });

        it('renders real curated disordered regions (DisProt) when they resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P04637',
                    domains: [], go_terms: [], reactome_pathways: [],
                    disprot_regions: [[1, 93], [291, 312], [361, 393]],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Curated disordered regions (DisProt)');
            expect(content.textContent).toContain('1-93, 291-312, 361-393');
        });

        it('does not render a DisProt section when no regions resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [], disprot_regions: null,
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .not.toContain('Curated disordered regions (DisProt)');
        });

        it('renders real curated interaction partners (IntAct) when they resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [], reactome_pathways: [],
                    intact_partners: ['AHSP'],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Curated interaction partners (IntAct)');
            expect(content.textContent).toContain('AHSP');
        });

        it('does not render an IntAct section when no partners resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [], intact_partners: [],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .not.toContain('Curated interaction partners (IntAct)');
        });

        it('renders real catalyzed reactions (Rhea) linking to their real Rhea entry', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P00918',
                    domains: [], go_terms: [], reactome_pathways: [],
                    rhea_reactions: [
                        { id: '10748', equation: 'hydrogencarbonate + H(+) = CO2 + H2O' },
                    ],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Catalyzed reactions (Rhea)');
            expect(content.textContent).toContain('hydrogencarbonate + H(+) = CO2 + H2O');
            const link = content.querySelector('a[href="https://www.rhea-db.org/rhea/10748"]');
            expect(link).not.toBeNull();
        });

        it('does not render a Rhea section when no reactions resolve', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [], rhea_reactions: [],
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .not.toContain('Catalyzed reactions (Rhea)');
        });

        it('renders real druggability/tractability data (Open Targets) when it resolves', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P04637',
                    domains: [], go_terms: [], reactome_pathways: [],
                    tractability: { SM: ['Advanced Clinical', 'Structure with Ligand'] },
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Druggability (Open Targets)');
            expect(content.textContent).toContain('Small molecule: Advanced Clinical, Structure with Ligand');
        });

        it('does not render a druggability section when none resolves', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [], reactome_pathways: [], tractability: null,
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .not.toContain('Druggability (Open Targets)');
        });

        it('shows the "no curated annotation" message rather than the function summary line when neither is present', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [], reactome_pathways: [],
                    uniprot_features: [], catalytic_sites: [], function_summary: null,
                    tissue_expression: null, orthologs: null, disprot_regions: null,
                    intact_partners: [], rhea_reactions: [], tractability: null,
                },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent)
                .toContain('no curated domains, GO terms, pathways, or sequence features were found');
        });

        it('shows a graceful message when no accession resolves (e.g. an ESM Atlas structure)', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { pdb_id: 'ESM-MGYP1', chain: null, accession: null, domains: [], go_terms: [], reactome_pathways: [] },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['ESM-MGYP1']));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-content').textContent).toContain('No UniProt accession could be resolved');
        });

        it('offers a sequence-based InterProScan5 annotation action when no accession resolves', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { pdb_id: 'ESM-MGYP1', chain: null, accession: null, domains: [], go_terms: [], reactome_pathways: [] },
            });
            submitInterproscanJob.mockResolvedValue({ job_id: 'job-1', status: 'queued' });
            pollJobUntilDone.mockResolvedValue({
                status: 'completed',
                domains: [{ name: 'Globin', type: 'DOMAIN' }],
                go_terms: [{ id: 'GO:0020037', name: 'heme binding', aspect: 'MOLECULAR_FUNCTION' }],
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['ESM-MGYP1']));

            await tab.loadAllAnnotations();
            tab.element.querySelector('#interproscan-annotate-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(submitInterproscanJob).toHaveBeenCalledWith('ESM-MGYP1', undefined, 'run_1');
            const resultDiv = tab.element.querySelector('#interproscan-result');
            expect(resultDiv.textContent).toContain('Globin');
            expect(resultDiv.textContent).toContain('heme binding');
            expect(tab.element.querySelector('#interproscan-feedback').textContent).toContain('Found 1 domain(s), 1 GO term(s)');
        });

        it('shows the job error message when the InterProScan5 job fails', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { pdb_id: 'ESM-MGYP1', chain: null, accession: null, domains: [], go_terms: [], reactome_pathways: [] },
            });
            submitInterproscanJob.mockResolvedValue({ job_id: 'job-1', status: 'queued' });
            pollJobUntilDone.mockResolvedValue({ status: 'failed', error: 'InterProScan5 job job-1 did not complete within 600s' });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['ESM-MGYP1']));

            await tab.loadAllAnnotations();
            tab.element.querySelector('#interproscan-annotate-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#interproscan-feedback').textContent).toContain('did not complete within 600s');
        });

        it('shows an error message when InterProScan5 submission itself fails', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { pdb_id: 'ESM-MGYP1', chain: null, accession: null, domains: [], go_terms: [], reactome_pathways: [] },
            });
            submitInterproscanJob.mockRejectedValue(new Error('Could not extract a real amino-acid sequence'));

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['ESM-MGYP1']));

            await tab.loadAllAnnotations();
            tab.element.querySelector('#interproscan-annotate-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#interproscan-feedback').textContent).toContain('Could not extract a real amino-acid sequence');
        });

        it('shows a "Go to Workspace" button when there are no structures at all, and it calls onGoToWorkspace', () => {
            const onGoToWorkspace = vi.fn();
            const tab = makeTab({ onGoToWorkspace });
            tab.render();

            const content = tab.element.querySelector('#annotations-content');
            expect(content.textContent).toContain('Add a structure in the Workspace tab');

            content.querySelector('button').click();
            expect(onGoToWorkspace).toHaveBeenCalled();
        });

        it('computes a shared-domains summary across structures that share one', async () => {
            fetchAnnotations.mockImplementation(async (pdbId) => ({
                annotation: {
                    pdb_id: pdbId, chain: null, accession: `ACC_${pdbId}`,
                    domains: [{ name: 'Globin', type: 'domain' }],
                    go_terms: [{ id: 'GO:0005344', name: 'oxygen carrier activity', aspect: 'F' }],
                    reactome_pathways: [],
                },
            }));

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            await tab.loadAllAnnotations();

            const sharedSection = tab.element.querySelector('#annotations-shared-section');
            expect(sharedSection.classList.contains('hidden')).toBe(false);
            expect(sharedSection.textContent).toContain('Globin');
            expect(sharedSection.textContent).toContain('oxygen carrier activity');
        });

        it('hides the shared-domains summary for a single-structure run', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { pdb_id: '4HHB', chain: 'A', accession: 'P69905', domains: [{ name: 'Globin', type: 'domain' }], go_terms: [], reactome_pathways: [] },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('#annotations-shared-section').classList.contains('hidden')).toBe(true);
        });

        it('shows a "Highlight in 3D" button for a domain with highlight_chains and calls onHighlightResidues when clicked', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: 'AF-P69905-F1', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain', highlight_chains: { A: [2, 3, 4, 5] } }],
                    go_terms: [], reactome_pathways: [],
                },
            });
            const onHighlightResidues = vi.fn();
            const tab = makeTab({ onHighlightResidues });
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['AF-P69905-F1'], { 'AF-P69905-F1': 'A' }));

            await tab.loadAllAnnotations();

            const btn = tab.element.querySelector('.domain-highlight-btn');
            expect(btn.textContent).toContain('Highlight in 3D');
            btn.click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [2, 3, 4, 5] });
        });

        it('shows a "Highlight in 3D" button for a UniProt feature with highlight_chains and calls onHighlightResidues when clicked', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: 'AF-P69905-F1', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [], reactome_pathways: [],
                    uniprot_features: [{ type: 'Binding site', description: 'proximal binding residue', start: 88, end: 88, highlight_chains: { A: [88] } }],
                },
            });
            const onHighlightResidues = vi.fn();
            const tab = makeTab({ onHighlightResidues });
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['AF-P69905-F1'], { 'AF-P69905-F1': 'A' }));

            await tab.loadAllAnnotations();

            const btn = tab.element.querySelector('.feature-highlight-btn');
            expect(btn.textContent).toContain('Highlight in 3D');
            btn.click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [88] });
        });

        it('splits UniProt features into a distinct "PTM sites" section, separate from other features', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: 'AF-P69905-F1', chain: 'A', accession: 'P69905',
                    domains: [], go_terms: [], reactome_pathways: [],
                    uniprot_features: [
                        { type: 'Binding site', description: '', start: 88, end: 88, highlight_chains: { A: [88] } },
                        { type: 'Glycosylation', description: 'N-linked', start: 4, end: 4, highlight_chains: { A: [4] } },
                        { type: 'Lipidation', description: 'S-palmitoyl cysteine', start: 181, end: 181, highlight_chains: { A: [181] } },
                    ],
                },
            });
            const onHighlightResidues = vi.fn();
            const tab = makeTab({ onHighlightResidues });
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['AF-P69905-F1'], { 'AF-P69905-F1': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.textContent).toContain('PTM sites');
            const ptmButtons = tab.element.querySelectorAll('.ptm-highlight-btn');
            expect(ptmButtons).toHaveLength(2);

            ptmButtons[0].click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [4] });

            const otherButtons = tab.element.querySelectorAll('.feature-highlight-btn');
            expect(otherButtons).toHaveLength(1);
            otherButtons[0].click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [88] });
        });

        it('renders real M-CSA catalytic-site annotation when present', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: 'AF-P56868-F1', chain: 'A', accession: 'P56868',
                    domains: [], go_terms: [], reactome_pathways: [], uniprot_features: [],
                    catalytic_sites: [
                        {
                            mcsa_id: 1, enzyme_name: 'glutamate racemase', ec_numbers: ['5.1.1.3'],
                            residues: [{ roles_summary: 'proton acceptor', reference_pdb_id: '1b73', chain: 'A', resi: 7, code: 'Asp' }],
                        },
                    ],
                },
            });
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['AF-P56868-F1'], { 'AF-P56868-F1': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.textContent).toContain('Catalytic sites (M-CSA)');
            expect(tab.element.textContent).toContain('glutamate racemase');
        });

        it('omits the "Highlight in 3D" button for a domain with no highlight_chains (e.g. a plain PDB structure)', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: {
                    pdb_id: '4HHB', chain: 'A', accession: 'P69905',
                    domains: [{ name: 'Globin', type: 'domain', highlight_chains: null }],
                    go_terms: [], reactome_pathways: [],
                },
            });
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));

            await tab.loadAllAnnotations();

            expect(tab.element.querySelector('.domain-highlight-btn')).toBeNull();
        });

        it('does not re-fetch when switching back to an already-loaded run', async () => {
            fetchAnnotations.mockResolvedValue({
                annotation: { pdb_id: '4HHB', chain: 'A', accession: 'P69905', domains: [], go_terms: [], reactome_pathways: [] },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));
            await tab.loadAllAnnotations();
            fetchAnnotations.mockClear();

            tab.switchSubTab('quality');
            tab.switchSubTab('annotations');

            expect(fetchAnnotations).not.toHaveBeenCalled();
        });
    });

    describe('contact map & difference-distance matrix', () => {
        it('populates both selectors from the structure list', () => {
            const tab = makeTab();
            tab.render();

            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            const single = tab.element.querySelector('#contact-map-pdb-select');
            expect(Array.from(single.options).map(o => o.value)).toEqual(['4HHB', '2HHB']);
            const pairB = tab.element.querySelector('#diff-distance-pdb-b-select');
            expect(pairB.value).toBe('2HHB');
        });

        it('loads and renders a dense contact map heatmap on button click', async () => {
            fetchContactMap.mockResolvedValue({
                pdb_id: '4HHB', residue_count: 2, capped: false,
                matrix: [[0, 1], [1, 0]], contacts: null,
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            tab.element.querySelector('#contact-map-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchContactMap).toHaveBeenCalledWith('run_1', '4HHB');
            expect(global.Plotly.newPlot).toHaveBeenCalled();
        });

        it('shows a message instead of a heatmap when the contact map is capped', async () => {
            fetchContactMap.mockResolvedValue({
                pdb_id: '4HHB', residue_count: 5000, capped: true,
                matrix: null, contacts: [[0, 1], [2, 3]],
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            tab.element.querySelector('#contact-map-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(global.Plotly.newPlot).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#contact-map-plotly').textContent).toContain('5000 residues');
        });

        it('shows a graceful message when the contact map fetch fails', async () => {
            fetchContactMap.mockRejectedValue(new Error('boom'));

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            tab.element.querySelector('#contact-map-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#contact-map-plotly').textContent).toContain('Failed to load contact map.');
        });

        it('loads and renders a dense difference-distance heatmap on button click', async () => {
            fetchDifferenceDistance.mockResolvedValue({
                pdb_id_a: '4HHB', pdb_id_b: '2HHB', column_count: 2, capped: false,
                matrix: [[0, 1.2], [1.2, 0]], differences: null,
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            tab.element.querySelector('#diff-distance-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchDifferenceDistance).toHaveBeenCalledWith('run_1', '4HHB', '2HHB');
            expect(global.Plotly.newPlot).toHaveBeenCalled();
        });

        it('refuses to load a difference-distance matrix for the same structure twice', async () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));
            tab.element.querySelector('#diff-distance-pdb-b-select').value = '4HHB';

            tab.element.querySelector('#diff-distance-load-btn').click();
            await Promise.resolve();

            expect(fetchDifferenceDistance).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#diff-distance-plotly').textContent)
                .toContain('Select two different structures.');
        });

        it('shows a message instead of a heatmap when the difference-distance matrix is capped', async () => {
            fetchDifferenceDistance.mockResolvedValue({
                pdb_id_a: '4HHB', pdb_id_b: '2HHB', column_count: 5000, capped: true,
                matrix: null, differences: [[0, 1, 4.2]],
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', '2HHB']));

            tab.element.querySelector('#diff-distance-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(global.Plotly.newPlot).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#diff-distance-plotly').textContent).toContain('5000 aligned columns');
        });
    });

    describe('PAE viewer', () => {
        it('only lists AlphaFold-sourced structures in the selector', () => {
            const tab = makeTab();
            tab.render();

            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', 'AF-P69905-F1', '2HHB']));

            const select = tab.element.querySelector('#pae-pdb-select');
            expect(Array.from(select.options).map(o => o.value)).toEqual(['AF-P69905-F1']);
        });

        it('loads and renders a PAE heatmap on button click', async () => {
            fetchPae.mockResolvedValue({ pdb_id: 'AF-P69905-F1', pae: [[0, 5], [5, 0]] });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['AF-P69905-F1']));

            tab.element.querySelector('#pae-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchPae).toHaveBeenCalledWith('AF-P69905-F1');
            expect(global.Plotly.newPlot).toHaveBeenCalled();
        });

        it('shows a graceful message when no PAE data is available', async () => {
            fetchPae.mockRejectedValue(new Error('boom'));

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['AF-P69905-F1']));

            tab.element.querySelector('#pae-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(global.Plotly.newPlot).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#pae-plotly').textContent).toContain('No PAE data available');
        });

        it('does nothing when no AlphaFold structure is selected', async () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB']));

            tab.element.querySelector('#pae-load-btn').click();
            await Promise.resolve();

            expect(fetchPae).not.toHaveBeenCalled();
        });
    });

    describe('GNM flexibility prediction', () => {
        it('lists every loaded structure in the selector, not just AlphaFold-sourced ones', () => {
            const tab = makeTab();
            tab.render();

            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB', 'AF-P69905-F1']));

            const select = tab.element.querySelector('#flexibility-pdb-select');
            expect(Array.from(select.options).map(o => o.value)).toEqual(['4HHB', 'AF-P69905-F1']);
        });

        it('loads and renders a flexibility chart on button click, passing the current run id', async () => {
            fetchFlexibility.mockResolvedValue({
                flexibility: { residue_numbers: [1, 2, 3], flexibility: [0.9, 0.1, 0.8], b_factor: null },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB']));

            tab.element.querySelector('#flexibility-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchFlexibility).toHaveBeenCalledWith('4HHB', 'run_1');
            expect(global.Plotly.newPlot).toHaveBeenCalled();
        });

        it('overlays a real B-factor trace when the structure carries one', async () => {
            fetchFlexibility.mockResolvedValue({
                flexibility: { residue_numbers: [1, 2, 3], flexibility: [0.9, 0.1, 0.8], b_factor: [20, 25, 22] },
            });

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB']));

            tab.element.querySelector('#flexibility-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const traces = global.Plotly.newPlot.mock.calls[global.Plotly.newPlot.mock.calls.length - 1][1];
            expect(traces).toHaveLength(2);
            expect(traces[1].y).toEqual([20, 25, 22]);
        });

        it('shows a graceful message when no flexibility prediction is available', async () => {
            fetchFlexibility.mockRejectedValue(new Error('Too few CA-bearing residues in 4HHB to model flexibility.'));

            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB']));

            tab.element.querySelector('#flexibility-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(global.Plotly.newPlot).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#flexibility-plotly').textContent).toContain('Too few CA-bearing residues');
        });

        it('does nothing when no structure is selected', async () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, []);

            tab.element.querySelector('#flexibility-load-btn').click();
            await Promise.resolve();

            expect(fetchFlexibility).not.toHaveBeenCalled();
        });
    });

    describe('structure-diff narrative', () => {
        const heatmap = {
            data: [{ z: [[0, 1.2], [1.2, 0]], x: ['4RLT', '3UG9'], y: ['4RLT', '3UG9'] }],
        };

        it('populates both selectors, defaulting the second to a different structure', () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap }, null, [], [], null, structuresFor(['4RLT', '3UG9']));

            const a = tab.element.querySelector('#diff-narrative-pdb-a-select');
            const b = tab.element.querySelector('#diff-narrative-pdb-b-select');
            expect(Array.from(a.options).map(o => o.value)).toEqual(['4RLT', '3UG9']);
            expect(b.value).toBe('3UG9');
        });

        it('describes a low-RMSD pair as very similar', () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap }, null, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-pdb-a-select').value = '4RLT';
            tab.element.querySelector('#diff-narrative-pdb-b-select').value = '3UG9';
            tab.element.querySelector('#diff-narrative-load-btn').click();

            const text = tab.element.querySelector('#diff-narrative-text').textContent;
            expect(text).toContain('very similar');
            expect(text).toContain('1.20');
        });

        it('describes a moderate-RMSD pair accordingly', () => {
            const moderateHeatmap = { data: [{ z: [[0, 3.5], [3.5, 0]], x: ['4RLT', '3UG9'], y: ['4RLT', '3UG9'] }] };
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap: moderateHeatmap }, null, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-load-btn').click();

            expect(tab.element.querySelector('#diff-narrative-text').textContent).toContain('moderate structural divergence');
        });

        it('describes a high-RMSD pair as substantially different', () => {
            const divergentHeatmap = { data: [{ z: [[0, 8.1], [8.1, 0]], x: ['4RLT', '3UG9'], y: ['4RLT', '3UG9'] }] };
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap: divergentHeatmap }, null, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-load-btn').click();

            expect(tab.element.querySelector('#diff-narrative-text').textContent).toContain('substantially different');
        });

        it('appends a TM-score sentence when the independent TM-score matrix is available', () => {
            const tmScoreMatrix = { index: ['4RLT', '3UG9'], columns: ['4RLT', '3UG9'], data: [[1.0, 0.95], [0.95, 1.0]] };
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap }, { tmScoreMatrix }, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-load-btn').click();

            const text = tab.element.querySelector('#diff-narrative-text').textContent;
            expect(text).toContain('0.950');
            expect(text).toContain('same fold with high confidence');
        });

        it('flags a low TM-score as possibly not the same fold', () => {
            const tmScoreMatrix = { index: ['4RLT', '3UG9'], columns: ['4RLT', '3UG9'], data: [[1.0, 0.3], [0.3, 1.0]] };
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap }, { tmScoreMatrix }, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-load-btn').click();

            expect(tab.element.querySelector('#diff-narrative-text').textContent).toContain('may not share the same fold');
        });

        it('prompts for two different structures when the same one is selected twice', () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', { heatmap }, null, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-pdb-a-select').value = '4RLT';
            tab.element.querySelector('#diff-narrative-pdb-b-select').value = '4RLT';
            tab.element.querySelector('#diff-narrative-load-btn').click();

            expect(tab.element.querySelector('#diff-narrative-text').textContent)
                .toBe('Select two different structures to compare.');
        });

        it('shows a graceful message when no RMSD data is available yet', () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4RLT', '3UG9']));

            tab.element.querySelector('#diff-narrative-load-btn').click();

            expect(tab.element.querySelector('#diff-narrative-text').textContent)
                .toContain('run alignment first');
        });
    });

    describe('map a mutation', () => {
        function setUpForMutation(tab) {
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));
            tab.element.querySelector('#mutation-resi-input').value = '6';
            tab.element.querySelector('#mutation-mutant-input').value = 'V';
        }

        it('fetches and renders a real-looking mutation impact result', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB',
                clinvar: { clinical_significance: 'Pathogenic', review_status: 'reviewed by expert panel' },
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchMutationImpact).toHaveBeenCalledWith('4HHB', 'A', 6, 'V');
            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('P68871');
            expect(result.textContent).toContain('Pathogenic');
        });

        it('shows the AlphaMissense pathogenicity score when one is available', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB',
                clinvar: { clinical_significance: 'Pathogenic', review_status: 'reviewed by expert panel' },
                alphamissense: { pathogenicity: 0.4231, class: 'Amb' },
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('AlphaMissense: 0.423 (Amb)');
        });

        it('shows a fallback message when no AlphaMissense score is available', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB', clinvar: null, alphamissense: null,
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('No AlphaMissense score available for this substitution.');
        });

        it('shows the gnomAD population frequency when one is available', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'I',
                gene: 'HBB',
                clinvar: null, alphamissense: null,
                gnomad: { af_exome: 0.856674, af_genome: 0.831182 },
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('gnomAD population frequency');
            expect(result.textContent).toContain('exome 85.7%');
            expect(result.textContent).toContain('genome 83.1%');
        });

        it('shows a fallback message when no gnomAD frequency data is available', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB', clinvar: null, alphamissense: null, gnomad: null,
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('No gnomAD population frequency data found for this substitution.');
        });

        it('shows the REVEL pathogenicity score when one is available', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'I',
                gene: 'HBB', clinvar: null, alphamissense: null,
                gnomad: { af_exome: 0.856674, af_genome: 0.831182, revel_score: 0.051 },
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('REVEL pathogenicity: 0.051');
        });

        it('shows a fallback message when no REVEL score is available', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB', clinvar: null, alphamissense: null,
                gnomad: { af_exome: 0.001, af_genome: 0.0009, revel_score: null },
                known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('No REVEL score available for this substitution.');
        });

        it('shows a known UniProt variant when ClinVar has no match', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB', clinvar: null,
                known_uniprot_variant: { type: 'Natural variant', description: 'in HBS', start: 7, end: 7 },
                highlight_chains: { A: [6] },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            const result = tab.element.querySelector('#mutation-impact-result');
            expect(result.textContent).toContain('No matching ClinVar record found.');
            expect(result.textContent).toContain('in HBS');
        });

        it('triggers onHighlightResidues when "Highlight in 3D" is clicked', async () => {
            fetchMutationImpact.mockResolvedValue({
                accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
                gene: 'HBB', clinvar: null, known_uniprot_variant: null,
                highlight_chains: { A: [6] },
            });
            const onHighlightResidues = vi.fn();
            const tab = makeTab({ onHighlightResidues });
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            tab.element.querySelector('#mutation-impact-result button').click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [6] });
        });

        it('shows a validation message instead of fetching when inputs are incomplete', async () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));
            tab.element.querySelector('#mutation-resi-input').value = '';
            tab.element.querySelector('#mutation-mutant-input').value = 'V';

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();

            expect(fetchMutationImpact).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#mutation-impact-result').textContent)
                .toContain('Enter a positive integer residue number (1 or greater).');
        });

        it('shows a graceful message when the fetch fails', async () => {
            fetchMutationImpact.mockRejectedValue(new Error('boom'));

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-map-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#mutation-impact-result').textContent)
                .toContain('boom');
        });
    });

    describe('predict stability impact (DDMut)', () => {
        function setUpForMutation(tab) {
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));
            tab.element.querySelector('#mutation-resi-input').value = '6';
            tab.element.querySelector('#mutation-mutant-input').value = 'V';
        }

        it('submits a job, polls it, and renders the real predicted ddG', async () => {
            submitDdgStabilityJob.mockResolvedValue({ job_id: 'ddmut-1', status: 'queued' });
            pollJobUntilDone.mockResolvedValue({
                status: 'completed',
                prediction: { prediction: 0.22, chain: 'A', position: '6', 'wild-type': 'LYS', mutant: 'ALA' },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-ddg-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(submitDdgStabilityJob).toHaveBeenCalledWith('4HHB', 'A', 6, 'V');
            expect(pollJobUntilDone).toHaveBeenCalledWith('ddmut-1', expect.objectContaining({ intervalMs: 10000 }));
            expect(tab.element.querySelector('#mutation-ddg-result').textContent)
                .toContain('+0.22 kcal/mol (stabilizing)');
        });

        it('shows a destabilizing prediction with a minus sign', async () => {
            submitDdgStabilityJob.mockResolvedValue({ job_id: 'ddmut-1', status: 'queued' });
            pollJobUntilDone.mockResolvedValue({
                status: 'completed',
                prediction: { prediction: -1.67 },
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-ddg-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#mutation-ddg-result').textContent)
                .toContain('-1.67 kcal/mol (destabilizing)');
        });

        it('shows the real failure reason when the job fails', async () => {
            submitDdgStabilityJob.mockResolvedValue({ job_id: 'ddmut-1', status: 'queued' });
            pollJobUntilDone.mockResolvedValue({
                status: 'failed',
                error: 'DDMut job ddmut-1 did not complete within 600s',
            });

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-ddg-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#mutation-ddg-result').textContent)
                .toContain('did not complete within 600s');
        });

        it('validates inputs before submitting a job', async () => {
            const tab = makeTab();
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));
            tab.element.querySelector('#mutation-resi-input').value = '';
            tab.element.querySelector('#mutation-mutant-input').value = 'V';

            tab.element.querySelector('#mutation-ddg-btn').click();
            await Promise.resolve();

            expect(submitDdgStabilityJob).not.toHaveBeenCalled();
            expect(tab.element.querySelector('#mutation-ddg-result').textContent)
                .toContain('Enter a positive integer residue number (1 or greater).');
        });

        it('shows a graceful message when submission fails', async () => {
            submitDdgStabilityJob.mockRejectedValue(new Error('boom'));

            const tab = makeTab();
            tab.render();
            setUpForMutation(tab);

            tab.element.querySelector('#mutation-ddg-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(tab.element.querySelector('#mutation-ddg-result').textContent)
                .toContain('boom');
        });
    });

    describe('sub-tab strip ARIA/keyboard semantics', () => {
        it('exposes role="tablist"/role="tab", roving tabindex, and real tabpanel pairing', () => {
            const tab = makeTab();
            tab.render();

            expect(tab.element.querySelector('#analytics-subtab-strip').getAttribute('role')).toBe('tablist');
            const qualityTab = tab.element.querySelector('.analytics-subtab-btn[data-subtab="quality"]');
            expect(qualityTab.getAttribute('role')).toBe('tab');
            expect(qualityTab.tabIndex).toBe(0);
            expect(qualityTab.getAttribute('aria-controls')).toBe('analytics-subtab-panel-quality');

            const otherTab = tab.element.querySelector('.analytics-subtab-btn[data-subtab="rmsf"]');
            expect(otherTab.tabIndex).toBe(-1);

            const qualityPanel = tab.element.querySelector('[data-panel="quality"]');
            expect(qualityPanel.getAttribute('role')).toBe('tabpanel');
            expect(qualityPanel.id).toBe('analytics-subtab-panel-quality');
            expect(qualityPanel.getAttribute('aria-labelledby')).toBe('analytics-subtab-tab-quality');
        });

        it('ArrowRight moves focus and switches to the next sub-tab', () => {
            const tab = makeTab();
            document.body.appendChild(tab.render());

            const buttons = tab.element.querySelectorAll('.analytics-subtab-btn');
            buttons[0].focus();
            buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

            expect(document.activeElement).toBe(buttons[1]);
            expect(tab.activeSubTab).toBe(buttons[1].dataset.subtab);
            expect(buttons[1].getAttribute('aria-selected')).toBe('true');

            tab.element.remove();
        });
    });

    describe('sub-tab strip responsive wrapping', () => {
        it('lets the sub-tab strip wrap onto a second row instead of squeezing labels at narrow widths', () => {
            const tab = makeTab();
            tab.render();

            expect(tab.element.querySelector('#analytics-subtab-strip').className).toContain('flex-wrap');
            const rmsdBtn = tab.element.querySelector('.analytics-subtab-btn[data-subtab="rmsd"]');
            expect(rmsdBtn.className).toContain('min-w-[84px]');
            expect(rmsdBtn.className).toContain('whitespace-nowrap');
        });
    });

    describe('structure-selector accessible names', () => {
        it('gives every plain structure-selector <select> a real aria-label, not just the annotations one', () => {
            const tab = makeTab();
            tab.render();

            const idsAndExpectedSubstrings = [
                ['#pae-pdb-select', 'PAE'],
                ['#flexibility-pdb-select', 'flexibility'],
                ['#contact-map-pdb-select', 'contact map'],
                ['#diff-distance-pdb-a-select', 'First structure'],
                ['#diff-distance-pdb-b-select', 'Second structure'],
                ['#diff-narrative-pdb-a-select', 'First structure'],
                ['#diff-narrative-pdb-b-select', 'Second structure'],
            ];
            idsAndExpectedSubstrings.forEach(([id, substring]) => {
                const label = tab.element.querySelector(id).getAttribute('aria-label');
                expect(label).toBeTruthy();
                expect(label).toContain(substring);
            });
        });
    });

    describe('health verdict banner and Simple Overview vs Deep Dive disclosures', () => {
        it('hides the health verdict banner before stats arrive and renders plain-English health pills once populated', () => {
            const tab = makeTab();
            tab.render();

            const banner = tab.element.querySelector('#analytics-verdict-banner');
            expect(banner.classList.contains('hidden')).toBe(true);

            tab.updateResults(
                'run_1',
                null,
                {
                    ramachandran: { favored_percent: 97.4, outlier_count: 1, outliers_list: [] },
                    tmScoreMatrix: { index: ['4RLT', '3UG9'], columns: ['4RLT', '3UG9'], data: [[1.0, 0.86], [0.86, 1.0]] },
                },
                [],
                []
            );

            expect(banner.classList.contains('hidden')).toBe(false);
            expect(banner.textContent).toContain('Healthy Backbone');
            expect(banner.textContent).toContain('Same Fold Family');
            expect(banner.textContent).toContain('97.4% favored dihedral angles');
            expect(banner.textContent).toContain('Mean TM-score 0.86');
        });

        it('keeps specialist deep-dive disclosures collapsed in simple mode and opens them in deep mode', () => {
            const tab = makeTab();
            tab.render();

            const disclosureIds = [
                '#analytics-pae-disclosure',
                '#analytics-flexibility-disclosure',
                '#analytics-contact-map-disclosure',
                '#analytics-diff-distance-disclosure',
                '#analytics-mutation-disclosure',
            ];

            disclosureIds.forEach(id => {
                expect(tab.element.querySelector(id).open).toBe(false);
            });

            tab.element.querySelector('#viewmode-btn-deep').click();
            disclosureIds.forEach(id => {
                expect(tab.element.querySelector(id).open).toBe(true);
            });

            tab.element.querySelector('#viewmode-btn-simple').click();
            disclosureIds.forEach(id => {
                expect(tab.element.querySelector(id).open).toBe(false);
            });
        });

        it('keeps deep-dive chart containers compact before loading and adds tooltips to sub-tabs', () => {
            const tab = makeTab();
            tab.render();

            ['#pae-plotly', '#flexibility-plotly', '#contact-map-plotly', '#diff-distance-plotly'].forEach(sel => {
                const container = tab.element.querySelector(sel);
                expect(container.className).toContain('min-h-[36px]');
                expect(container.className).not.toContain('h-[240px]');
            });

            tab.element.querySelectorAll('.analytics-subtab-btn').forEach(btn => {
                expect(btn.getAttribute('title')).toBeTruthy();
            });
        });

        it('auto-loads annotations on updateResults when annotations subtab is active and guards empty chart payloads', async () => {
            fetchAnnotations.mockResolvedValue({ annotation: { accession: 'P69905', domains: [{ id: 'IPR1', name: 'Globin', type: 'domain', highlight_chains: { A: [1] } }] } });
            const tab = makeTab();
            tab.render();
            tab.switchSubTab('annotations');

            tab.updateResults('run_auto', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'A' }));
            await Promise.resolve();
            await Promise.resolve();

            expect(fetchAnnotations).toHaveBeenCalledWith('4HHB', 'A');
            tab.renderPaeHeatmap({ pae: [] });
            expect(tab.element.querySelector('#pae-plotly').textContent).toContain('No PAE matrix data');
            tab.renderFlexibilityChart({ residue_numbers: [] });
            expect(tab.element.querySelector('#flexibility-plotly').textContent).toContain('No flexibility values');
            tab.renderContactMapHeatmap({ matrix: [] });
            expect(tab.element.querySelector('#contact-map-plotly').textContent).toContain('No contact map matrix');
            tab.renderDifferenceDistanceHeatmap({ matrix: [] });
            expect(tab.element.querySelector('#diff-distance-plotly').textContent).toContain('No difference-distance matrix');
        });

        it('resolves smart clinical variants (rsID/HGVS), loads ClinVar hotspot map, and loads clinical trials landscape', async () => {
            const onHighlightResidues = vi.fn();
            const onColorSchemeRequest = vi.fn();
            resolveVariantImpact.mockResolvedValue({
                pdb_id: '4HHB',
                chain: 'B',
                resi: 6,
                accession: 'P68871',
                uniprot_position: 7,
                wildtype_residue: 'E',
                mutant_residue: 'V',
                resolution_note: 'Resolved rs334 → E7V → 4HHB chain B residue 6.',
                clinvar: { clinical_significance: 'Pathogenic', review_status: 'reviewed' },
                highlight_chains: { B: [6] },
            });
            fetchVariantLandscape.mockResolvedValue({
                variants: {
                    accession: 'P68871',
                    chain: 'B',
                    summary: { total_variants: 10, pathogenic_residues: 1, vus_residues: 2, benign_residues: 1, top_diseases: [] },
                    per_residue: { 6: { tier: 'pathogenic', pathogenic_count: 1, top_variants: [{ label: 'E7V' }] } },
                    highlight_tiers: { pathogenic: [6], vus: [], benign: [] },
                },
            });
            fetchClinicalLandscape.mockResolvedValue({
                landscape: {
                    accession: 'P68871',
                    gene_symbol: 'HBB',
                    approved_count: 1,
                    total_candidates: 2,
                    drugs: [{ name: 'Voxelotor', stage: 'Approved', is_approved: true, url: 'https://www.ebi.ac.uk/chembl/' }],
                    clinical_trials: { total_count: 4, studies: [] },
                },
            });

            const tab = makeTab({ onHighlightResidues, onColorSchemeRequest });
            tab.render();
            tab.updateResults('run_1', null, null, [], [], null, structuresFor(['4HHB'], { '4HHB': 'B' }));

            const smartInput = tab.element.querySelector('#mutation-smart-query-input');
            smartInput.value = 'rs334';
            tab.element.querySelector('#mutation-smart-resolve-btn').click();
            await Promise.resolve();
            await Promise.resolve();

            expect(resolveVariantImpact).toHaveBeenCalledWith('4HHB', 'B', 'rs334');
            expect(tab.element.querySelector('#mutation-resi-input').value).toBe('6');
            expect(tab.element.querySelector('#mutation-mutant-input').value).toBe('V');
            expect(tab.element.querySelector('[data-field="variant-resolution-note"]').textContent).toContain('rs334');

            tab.element.querySelector('#variant-landscape-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            expect(fetchVariantLandscape).toHaveBeenCalledWith('4HHB', 'B');
            tab.element.querySelector('#variant-color-3d-btn').click();
            expect(onColorSchemeRequest).toHaveBeenCalledWith('clinical-variants');

            tab.element.querySelector('#clinical-landscape-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            expect(fetchClinicalLandscape).toHaveBeenCalledWith('4HHB', 'B');
            expect(tab.element.querySelector('#clinical-landscape-content').textContent).toContain('Voxelotor');
        });

        it('supports 2D-to-3D chart brushing, clickable Ramachandran outlier chips, GTEx, StrucMotif, and Europe PMC panels', async () => {
            const onHighlightResidues = vi.fn();
            const onDrawResiduePair = vi.fn();
            const onSoloStructurePair = vi.fn();

            fetchGtexExpression.mockResolvedValue({
                expression: {
                    gene_symbol: 'HBB',
                    gencode_id: 'ENSG00000244734.4',
                    tissue_count: 54,
                    top_tissues: [{ tissue_id: 'Whole_Blood', tissue_name: 'Whole Blood', median_tpm: 42000.5 }],
                },
            });
            fetchStrucmotifSearch.mockResolvedValue({
                pdb_id: '1ACB',
                chain: 'E',
                residues: [57, 102, 195],
                total_count: 100,
                matches: [{ pdb_id: '1QRW', score: 0.94, title: 'Chymotrypsin' }],
            });
            fetchLiterature.mockResolvedValue({
                literature: {
                    total_count: 5,
                    articles: [{ title: 'Sickle Hemoglobin Structure', authors: 'Pauling L', journal: 'Science', year: '1949', url: 'https://europepmc.org/', bibtex: '@article{p1}' }],
                },
            });

            const tab = makeTab({ onHighlightResidues, onDrawResiduePair, onSoloStructurePair });
            tab.render();

            const handlers = {};
            ['#rmsf-plotly-chart', '#rmsd-plotly-heatmap', '#pae-plotly', '#contact-map-plotly'].forEach(sel => {
                const el = tab.element.querySelector(sel);
                el.on = vi.fn((evtName, cb) => { handlers[sel] = cb; });
            });

            tab.updateResults(
                'run_1',
                { heatmap: { data: [{ x: ['1ACB', '4HHB'], y: ['1ACB', '4HHB'], z: [[0, 1.2], [1.2, 0]] }], layout: {} } },
                { ramachandran: { favored_percent: 94.0, outlier_count: 2, outliers_list: ['GLU43 (Chain A)', 'B:VAL12'] } },
                [0.5, 1.8, 2.4],
                [],
                null,
                structuresFor(['1ACB', '4HHB'], { '1ACB': 'E', '4HHB': 'B' })
            );

            // Clickable Ramachandran outlier chip
            const outlierChips = tab.element.querySelectorAll('.ramachandran-outlier-chip');
            expect(outlierChips).toHaveLength(2);
            outlierChips[0].click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [43] });
            outlierChips[1].click();
            expect(onHighlightResidues).toHaveBeenCalledWith({ B: [12] });

            // Plotly RMSF & RMSD heatmap brushing
            handlers['#rmsf-plotly-chart']({ points: [{ x: 2 }] });
            expect(onHighlightResidues).toHaveBeenCalledWith({ A: [2], B: [2] });
            handlers['#rmsd-plotly-heatmap']({ points: [{ x: '4HHB', y: '1ACB' }] });
            expect(onSoloStructurePair).toHaveBeenCalledWith('1ACB', '4HHB');

            // Contact Map 2D -> 3D vector brushing
            tab.renderContactMapHeatmap({ matrix: [[0, 1], [1, 0]] });
            handlers['#contact-map-plotly']({ points: [{ x: 1, y: 0 }] });
            expect(onDrawResiduePair).toHaveBeenCalledWith({ pdbId: '1ACB', resiA: 1, resiB: 2, isAuthorResi: false });

            // GTEx 54-tissue panel
            tab.element.querySelector('#gtex-expression-load-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            expect(fetchGtexExpression).toHaveBeenCalledWith('1ACB', 'E');
            expect(tab.element.querySelector('#gtex-expression-content').textContent).toContain('Whole Blood');

            // Catalytic autofill + StrucMotif search
            tab.annotationsCache['1ACB'] = { catalytic_sites: [{ resi: 57 }, { resi: 102 }, { resi: 195 }] };
            tab.element.querySelector('#strucmotif-autofill-btn').click();
            expect(tab.element.querySelector('#strucmotif-residues-input').value).toBe('57, 102, 195');
            tab.element.querySelector('#strucmotif-search-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            expect(fetchStrucmotifSearch).toHaveBeenCalledWith('1ACB', 'E', [57, 102, 195]);
            expect(tab.element.querySelector('#strucmotif-results-content').textContent).toContain('1QRW');

            // Europe PMC literature panel
            tab.element.querySelector('#literature-topic-input').value = 'inhibitor';
            tab.element.querySelector('#literature-search-btn').click();
            await Promise.resolve();
            await Promise.resolve();
            expect(fetchLiterature).toHaveBeenCalledWith({ pdbId: '1ACB', chain: 'E', topic: 'inhibitor' });
            expect(tab.element.querySelector('#literature-results-content').textContent).toContain('Sickle Hemoglobin Structure');
        });
    });
});
