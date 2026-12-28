import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

function mockFetchOnce(body, ok = true, status = ok ? 200 : 400) {
    global.fetch = vi.fn().mockResolvedValue({
        ok,
        status,
        json: async () => body,
    });
}

describe('api.js (no API key configured)', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('fetchClusters posts the rmsd matrix and threshold, no auth header', async () => {
        mockFetchOnce({ threshold: 3.0, clusters: [] });
        const { fetchClusters } = await import('./api.js');

        const rmsdDf = { index: ['A', 'B'], columns: ['A', 'B'], data: [[0, 1], [1, 0]] };
        const result = await fetchClusters(rmsdDf, 3.0);

        expect(result.clusters).toEqual([]);
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/clusters');
        expect(options.method).toBe('POST');
        expect(JSON.parse(options.body)).toEqual({ rmsd_df: rmsdDf, threshold: 3.0 });
        expect(options.headers['X-API-Key']).toBeUndefined();
    });

    it('runAlignment submits to the job queue endpoint, not the old synchronous one', async () => {
        mockFetchOnce({ job_id: 'abc123', status: 'queued' });
        const { runAlignment } = await import('./api.js');

        const result = await runAlignment(['4RLT', '3UG9'], { '4RLT': 'A' }, true, true);

        expect(result.job_id).toBe('abc123');
        const [url] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/jobs/align');
    });

    it('submitDiscoveryJob posts pdb_id (and optional databases) to the discover endpoint', async () => {
        mockFetchOnce({ job_id: 'disc123', status: 'queued' });
        const { submitDiscoveryJob } = await import('./api.js');

        const result = await submitDiscoveryJob('1CRN', ['pdb100', 'afdb50']);

        expect(result.job_id).toBe('disc123');
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/jobs/discover');
        expect(JSON.parse(options.body)).toEqual({ pdb_id: '1CRN', databases: ['pdb100', 'afdb50'] });
    });

    it('submitDiscoveryJob omits databases when not provided', async () => {
        mockFetchOnce({ job_id: 'disc456', status: 'queued' });
        const { submitDiscoveryJob } = await import('./api.js');

        await submitDiscoveryJob('1CRN');

        const [, options] = global.fetch.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({ pdb_id: '1CRN' });
    });

    it('submitDiscoveryJob includes webhook_url when given', async () => {
        mockFetchOnce({ job_id: 'disc789', status: 'queued' });
        const { submitDiscoveryJob } = await import('./api.js');

        await submitDiscoveryJob('1CRN', null, 'https://example.com/hook');

        const [, options] = global.fetch.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({ pdb_id: '1CRN', webhook_url: 'https://example.com/hook' });
    });

    it('submitClustalOmegaJob posts the sequences dict to the clustalo job endpoint', async () => {
        mockFetchOnce({ job_id: 'clustalo123', status: 'queued' });
        const { submitClustalOmegaJob } = await import('./api.js');

        const result = await submitClustalOmegaJob({ '4RLT': 'MVHL', '3UG9': 'MVLS' });

        expect(result.job_id).toBe('clustalo123');
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/jobs/clustalo');
        expect(JSON.parse(options.body)).toEqual({ sequences: { '4RLT': 'MVHL', '3UG9': 'MVLS' } });
    });

    it('submitClustalOmegaJob throws with the backend detail message on failure', async () => {
        mockFetchOnce({ detail: 'At least 2 sequences are required.' }, false, 400);
        const { submitClustalOmegaJob } = await import('./api.js');
        await expect(submitClustalOmegaJob({ '4RLT': 'MVHL' })).rejects.toThrow('At least 2 sequences are required.');
    });

    it('submitClustalOmegaJob includes webhook_url when given', async () => {
        mockFetchOnce({ job_id: 'clustalo456', status: 'queued' });
        const { submitClustalOmegaJob } = await import('./api.js');

        await submitClustalOmegaJob({ '4RLT': 'MVHL', '3UG9': 'MVLS' }, 'https://example.com/hook');

        const [, options] = global.fetch.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({
            sequences: { '4RLT': 'MVHL', '3UG9': 'MVLS' },
            webhook_url: 'https://example.com/hook',
        });
    });

    it('submitConservationJob posts the sequence to the conservation job endpoint', async () => {
        mockFetchOnce({ job_id: 'blast123', status: 'queued' });
        const { submitConservationJob } = await import('./api.js');

        const result = await submitConservationJob('MVHLTPEEKSAVTALWGKVNV');

        expect(result.job_id).toBe('blast123');
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/jobs/conservation');
        expect(JSON.parse(options.body)).toEqual({ sequence: 'MVHLTPEEKSAVTALWGKVNV' });
    });

    it('submitConservationJob throws with the backend detail message on failure', async () => {
        mockFetchOnce({ detail: 'A real protein sequence (10+ amino-acid letters) is required.' }, false, 400);
        const { submitConservationJob } = await import('./api.js');
        await expect(submitConservationJob('MV')).rejects.toThrow('A real protein sequence');
    });

    it('submitConservationJob includes webhook_url when given', async () => {
        mockFetchOnce({ job_id: 'blast456', status: 'queued' });
        const { submitConservationJob } = await import('./api.js');

        await submitConservationJob('MVHLTPEEKSAVTALWGKVNV', 'https://example.com/hook');

        const [, options] = global.fetch.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({
            sequence: 'MVHLTPEEKSAVTALWGKVNV',
            webhook_url: 'https://example.com/hook',
        });
    });

    it('pollJobUntilDone polls until status is completed', async () => {
        const responses = [
            { status: 'queued' },
            { status: 'running' },
            { status: 'completed', results: { id: 'run_1' } },
        ];
        global.fetch = vi.fn().mockImplementation(() => Promise.resolve({
            ok: true,
            json: async () => responses.shift(),
        }));
        const { pollJobUntilDone } = await import('./api.js');

        const ticks = [];
        const final = await pollJobUntilDone('job_1', { intervalMs: 0, onTick: (j) => ticks.push(j.status) });

        expect(final.status).toBe('completed');
        expect(final.results.id).toBe('run_1');
        expect(ticks).toEqual(['queued', 'running', 'completed']);
        expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('pollJobUntilDone stops on failed status without throwing', async () => {
        mockFetchOnce({ status: 'failed', error: 'boom' });
        const { pollJobUntilDone } = await import('./api.js');

        const final = await pollJobUntilDone('job_2', { intervalMs: 0 });
        expect(final.status).toBe('failed');
        expect(final.error).toBe('boom');
    });

    it('fetchComparison surfaces the backend error detail on failure', async () => {
        mockFetchOnce({ detail: 'No overlapping proteins found between these runs.' }, false, 400);
        const { fetchComparison } = await import('./api.js');

        await expect(fetchComparison('run_a', 'run_b')).rejects.toThrow(
            'No overlapping proteins found between these runs.'
        );
    });

    it('isValidPdbId accepts standard PDB, AlphaFold, SWISS-MODEL, and ESM Atlas IDs', async () => {
        const { isValidPdbId } = await import('./api.js');
        expect(isValidPdbId('1L2Y')).toBe(true);
        expect(isValidPdbId('AF-P69905-F1')).toBe(true);
        expect(isValidPdbId('af-p69905-f1-v2')).toBe(true);
        expect(isValidPdbId('SM-P69905')).toBe(true);
        expect(isValidPdbId('sm-p69905')).toBe(true);
        expect(isValidPdbId('ESM-MGYP002537940442')).toBe(true);
        expect(isValidPdbId('esm-mgyp002537940442')).toBe(true);
    });

    it('isValidPdbId accepts the synthetic UPLOAD-/PRED- IDs this app mints itself', async () => {
        const { isValidPdbId } = await import('./api.js');
        expect(isValidPdbId('UPLOAD-A1B2C3D4')).toBe(true);
        expect(isValidPdbId('upload-a1b2c3d4')).toBe(true);
        expect(isValidPdbId('PRED-E174785C')).toBe(true);
        expect(isValidPdbId('pred-e174785c')).toBe(true);
        expect(isValidPdbId('UPLOAD-XYZ')).toBe(false);
        expect(isValidPdbId('PRED-TOOLONGVALUE')).toBe(false);
    });

    it('isValidPdbId rejects malformed or unrecognized IDs', async () => {
        const { isValidPdbId } = await import('./api.js');
        expect(isValidPdbId('SM-')).toBe(false);
        expect(isValidPdbId('ESM-P69905')).toBe(false);
        expect(isValidPdbId('not an id')).toBe(false);
        expect(isValidPdbId('')).toBe(false);
    });

    it('getAlignmentReportUrl does not append an api_key param when no key is configured', async () => {
        const { getAlignmentReportUrl } = await import('./api.js');
        expect(getAlignmentReportUrl('run_1')).not.toContain('api_key');
    });

    it('getAlignmentPdbUrl/getAlignmentFastaUrl do not append an api_key param when no key is configured', async () => {
        const { getAlignmentPdbUrl, getAlignmentFastaUrl } = await import('./api.js');
        expect(getAlignmentPdbUrl('run_1')).not.toContain('api_key');
        expect(getAlignmentFastaUrl('run_1')).not.toContain('api_key');
    });

    it('getAlignmentReportUrl omits the sections param by default (unchanged default full-report URL)', async () => {
        const { getAlignmentReportUrl } = await import('./api.js');
        expect(getAlignmentReportUrl('run_1')).not.toContain('sections');
    });

    it('getAlignmentReportUrl appends a comma-joined sections param when a subset is given', async () => {
        const { getAlignmentReportUrl } = await import('./api.js');
        const url = getAlignmentReportUrl('run_1', ['summary', 'insights']);
        // URLSearchParams percent-encodes the comma (%2C) - FastAPI decodes
        // query params automatically, so sections.split(",") still works.
        expect(url).toContain('sections=summary%2Cinsights');
    });

    it('getAlignmentReportUrl rejects a section name outside the known allowlist', async () => {
        const { getAlignmentReportUrl } = await import('./api.js');
        expect(() => getAlignmentReportUrl('run_1', ['summary', 'not-a-real-section']))
            .toThrow('Invalid report section');
    });

    it('getLabNotebookUrl points at the notebook endpoint for the given run', async () => {
        const { getLabNotebookUrl } = await import('./api.js');
        expect(getLabNotebookUrl('run_1')).toContain('/api/notebook?run_id=run_1');
    });

    it('getLabNotebookIpynbUrl points at the ipynb notebook endpoint for the given run', async () => {
        const { getLabNotebookIpynbUrl } = await import('./api.js');
        expect(getLabNotebookIpynbUrl('run_1')).toContain('/api/notebook/ipynb?run_id=run_1');
    });

    it('getDiscoveryReportUrl points at the discover report endpoint for the given run', async () => {
        const { getDiscoveryReportUrl } = await import('./api.js');
        expect(getDiscoveryReportUrl('discover_1')).toContain('/api/discover/report?run_id=discover_1');
    });

    it('getDiscoveryExportUrl points at the discover export endpoint for the given run', async () => {
        const { getDiscoveryExportUrl } = await import('./api.js');
        expect(getDiscoveryExportUrl('discover_1')).toContain('/api/discover/export?run_id=discover_1');
    });

    it('getPymolScriptUrl points at the pymol-script endpoint for the given run', async () => {
        const { getPymolScriptUrl } = await import('./api.js');
        expect(getPymolScriptUrl('run_1')).toContain('/api/report/pymol-script?run_id=run_1');
    });

    it('getChimeraxScriptUrl points at the chimerax-script endpoint for the given run', async () => {
        const { getChimeraxScriptUrl } = await import('./api.js');
        expect(getChimeraxScriptUrl('run_1')).toContain('/api/report/chimerax-script?run_id=run_1');
    });

    it('getMorphFramesUrl points at the morph endpoint with both pdb ids and an optional num_frames', async () => {
        const { getMorphFramesUrl } = await import('./api.js');
        const url = getMorphFramesUrl('run_1', '4RLT', '3UG9', 20);
        expect(url).toContain('/api/morph');
        expect(url).toContain('run_id=run_1');
        expect(url).toContain('pdb_id_a=4RLT');
        expect(url).toContain('pdb_id_b=3UG9');
        expect(url).toContain('num_frames=20');
    });

    it('getMorphFramesUrl omits num_frames when not given', async () => {
        const { getMorphFramesUrl } = await import('./api.js');
        expect(getMorphFramesUrl('run_1', '4RLT', '3UG9')).not.toContain('num_frames');
    });

    it('screenStructures posts the reference and target ids to the screen endpoint', async () => {
        mockFetchOnce({ reference_pdb_id: '4RLT', results: [] });
        const { screenStructures } = await import('./api.js');

        const result = await screenStructures('4RLT', ['3UG9', '2ABC']);

        expect(result.reference_pdb_id).toBe('4RLT');
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/screen');
        expect(options.method).toBe('POST');
        expect(JSON.parse(options.body)).toEqual({ reference_pdb_id: '4RLT', target_pdb_ids: ['3UG9', '2ABC'] });
    });

    it('screenStructures throws with the backend detail message on failure', async () => {
        mockFetchOnce({ detail: 'At most 50 target structures are allowed per screen.' }, false, 400);
        const { screenStructures } = await import('./api.js');
        await expect(screenStructures('4RLT', ['3UG9'])).rejects.toThrow('At most 50 target structures are allowed per screen.');
    });

    it('submitDdgStabilityJob posts pdb_id/chain/resi/mutant to the ddg-stability job endpoint', async () => {
        mockFetchOnce({ job_id: 'ddg123', status: 'queued', mutation: 'H461D' });
        const { submitDdgStabilityJob } = await import('./api.js');

        const result = await submitDdgStabilityJob('4RLT', 'A', 461, 'D');

        expect(result.job_id).toBe('ddg123');
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/jobs/ddg-stability');
        expect(JSON.parse(options.body)).toEqual({ pdb_id: '4RLT', chain: 'A', resi: 461, mutant: 'D' });
    });

    it('submitDdgStabilityJob includes webhook_url when given', async () => {
        mockFetchOnce({ job_id: 'ddg456', status: 'queued' });
        const { submitDdgStabilityJob } = await import('./api.js');

        await submitDdgStabilityJob('4RLT', 'A', 461, 'D', 'https://example.com/hook');

        const [, options] = global.fetch.mock.calls[0];
        expect(JSON.parse(options.body)).toEqual({
            pdb_id: '4RLT', chain: 'A', resi: 461, mutant: 'D', webhook_url: 'https://example.com/hook',
        });
    });

    it('submitDdgStabilityJob throws with the backend detail message on failure', async () => {
        mockFetchOnce({ detail: 'No wild-type residue found at chain A residue 999.' }, false, 400);
        const { submitDdgStabilityJob } = await import('./api.js');
        await expect(submitDdgStabilityJob('4RLT', 'A', 999, 'D')).rejects.toThrow('No wild-type residue found');
    });

    it('fetchStats hits the aggregate stats endpoint', async () => {
        mockFetchOnce({ total_runs: 3, total_proteins_analyzed: 7, cache_size_mb: 1.2 });
        const { fetchStats } = await import('./api.js');

        const result = await fetchStats();
        expect(result.total_runs).toBe(3);
        const [url] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/stats');
    });

    it('fetchRun fetches a single run by ID from /api/runs/{id}', async () => {
        mockFetchOnce({ id: 'run_123', pdb_ids: ['4RLT'] });
        const { fetchRun } = await import('./api.js');

        const result = await fetchRun('run_123');
        expect(result.id).toBe('run_123');
        const [url] = global.fetch.mock.calls[0];
        expect(url).toContain('/api/runs/run_123');
    });

    it('fetchRun throws the backend detail message on a 404', async () => {
        mockFetchOnce({ detail: 'Run run_999 not found in history database.' }, false, 404);
        const { fetchRun } = await import('./api.js');

        await expect(fetchRun('run_999')).rejects.toThrow('not found in history database');
    });

    it('getShareLink points at this origin with a shared_run param, no api_key when none is configured', async () => {
        const { getShareLink } = await import('./api.js');
        const link = getShareLink('run_123');
        expect(link).toContain('shared_run=run_123');
        expect(link).not.toContain('api_key=');
    });

    it('setApiKeyOverride makes subsequent calls attach the header even with no build-time key', async () => {
        const { fetchHistory, setApiKeyOverride } = await import('./api.js');
        setApiKeyOverride('shared-link-key');

        mockFetchOnce({ runs: [] });
        await fetchHistory();

        const [, options] = global.fetch.mock.calls[0];
        expect(options.headers['X-API-Key']).toBe('shared-link-key');
    });
});

describe('api.js (API key configured)', () => {
    beforeEach(() => {
        vi.stubEnv('VITE_ALIGNX_API_KEY', 'secret-key');
        vi.resetModules();
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it('attaches the X-API-Key header on fetch-based calls', async () => {
        mockFetchOnce({ runs: [] });
        const { fetchHistory } = await import('./api.js');

        await fetchHistory();
        const [, options] = global.fetch.mock.calls[0];
        expect(options.headers['X-API-Key']).toBe('secret-key');
    });

    it('appends api_key as a query param on the report URL', async () => {
        const { getAlignmentReportUrl } = await import('./api.js');
        expect(getAlignmentReportUrl('run_1')).toContain('api_key=secret-key');
    });

    it('appends api_key as a query param on the /results-backed PDB and FASTA URLs', async () => {
        // /results is gated by the same ALIGNX_API_KEY check as /api/* on the
        // backend (see api.py's require_api_key middleware) - these two
        // link/fetch targets must carry the key too, or they 401 once a key
        // is configured.
        const { getAlignmentPdbUrl, getAlignmentFastaUrl } = await import('./api.js');
        expect(getAlignmentPdbUrl('run_1')).toContain('api_key=secret-key');
        expect(getAlignmentFastaUrl('run_1')).toContain('api_key=secret-key');
    });

    it('getShareLink carries the api_key so a recipient without a build-time key can still authenticate', async () => {
        const { getShareLink } = await import('./api.js');
        const link = getShareLink('run_1');
        expect(link).toContain('shared_run=run_1');
        expect(link).toContain('api_key=secret-key');
    });
});

describe('api.js request-ID validation', () => {
    // SonarCloud jssecurity:S8476 ("client-side requests should not be
    // vulnerable to forging attacks"): a value must be validated against
    // its expected shape *before* it reaches a request URL, not just
    // percent-encoded into it - encodeURIComponent() alone would still let
    // a value like "../other-endpoint" through, just escaped. These tests
    // prove the validators actually reject malformed/malicious values
    // rather than silently passing them through.
    beforeEach(() => {
        global.fetch = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const maliciousRunIds = ['../admin', 'a/b', 'a b', 'run_1?x=y', ''];

    it.each(maliciousRunIds)('fetchRun rejects a malformed run_id: %j', async (bad) => {
        const { fetchRun } = await import('./api.js');
        await expect(fetchRun(bad)).rejects.toThrow('Invalid runId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each(maliciousRunIds)('fetchSequence rejects a malformed run_id: %j', async (bad) => {
        const { fetchSequence } = await import('./api.js');
        await expect(fetchSequence(bad)).rejects.toThrow('Invalid runId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each(maliciousRunIds)('fetchJobStatus rejects a malformed job_id: %j', async (bad) => {
        const { fetchJobStatus } = await import('./api.js');
        await expect(fetchJobStatus(bad)).rejects.toThrow('Invalid jobId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('getAlignmentPdbUrl throws rather than building a URL from a malformed run_id', async () => {
        const { getAlignmentPdbUrl } = await import('./api.js');
        expect(() => getAlignmentPdbUrl('../../etc/passwd')).toThrow('Invalid runId');
    });

    it('getShareLink throws rather than building a link from a malformed run_id', async () => {
        const { getShareLink } = await import('./api.js');
        expect(() => getShareLink('not a real id')).toThrow('Invalid runId');
    });

    it('fetchLigands rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchLigands } = await import('./api.js');
        await expect(fetchLigands('../evil', 'run_1')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('accepts genuinely valid IDs without throwing', async () => {
        mockFetchOnce({ ligands: [] });
        const { fetchLigands } = await import('./api.js');
        await expect(fetchLigands('4RLT', 'run_1783414603_2b797f99f0bee74f')).resolves.toBeDefined();
    });

    it('getNewickUrl throws rather than building a URL from a malformed run_id', async () => {
        const { getNewickUrl } = await import('./api.js');
        expect(() => getNewickUrl('../../etc/passwd')).toThrow('Invalid runId');
    });

    it('getStructureFileUrl throws rather than building a URL from a malformed pdbId', async () => {
        const { getStructureFileUrl } = await import('./api.js');
        expect(() => getStructureFileUrl('../evil')).toThrow('Invalid pdbId');
    });

    it('getStructureFileUrl works with just a pdbId, no session_id required', async () => {
        const { getStructureFileUrl } = await import('./api.js');
        expect(getStructureFileUrl('4RLT')).toContain('pdb_id=4RLT');
    });

    it('fetchInterface rejects a malformed chain_a', async () => {
        const { fetchInterface } = await import('./api.js');
        await expect(fetchInterface('4RLT', '../evil', 'B', 'run_1')).rejects.toThrow('Invalid chainA');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchInterface rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchInterface } = await import('./api.js');
        await expect(fetchInterface('../evil', 'A', 'B', 'run_1')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchLigands works with no runId (a Discover-mode/uploaded structure has no run at all)', async () => {
        mockFetchOnce({ ligands: [] });
        const { fetchLigands } = await import('./api.js');
        await expect(fetchLigands('4RLT')).resolves.toBeDefined();
        expect(global.fetch.mock.calls[0][0]).not.toContain('run_id');
    });

    it('fetchLigands still rejects a malformed runId when one is actually given', async () => {
        const { fetchLigands } = await import('./api.js');
        await expect(fetchLigands('4RLT', '../evil')).rejects.toThrow('Invalid runId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchPockets rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchPockets } = await import('./api.js');
        await expect(fetchPockets('../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchPockets works with no runId', async () => {
        mockFetchOnce({ pockets: [] });
        const { fetchPockets } = await import('./api.js');
        await expect(fetchPockets('4RLT')).resolves.toBeDefined();
        expect(global.fetch.mock.calls[0][0]).not.toContain('run_id');
    });

    it('fetchPockets still rejects a malformed runId when one is actually given', async () => {
        const { fetchPockets } = await import('./api.js');
        await expect(fetchPockets('4RLT', '../evil')).rejects.toThrow('Invalid runId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchInteractions works with no runId', async () => {
        mockFetchOnce({ interactions: { interactions: [] } });
        const { fetchInteractions } = await import('./api.js');
        await expect(fetchInteractions('4RLT', 'LIG_A_1')).resolves.toBeDefined();
        expect(global.fetch.mock.calls[0][0]).not.toContain('run_id');
    });

    it('fetchInterface works with no runId', async () => {
        mockFetchOnce({ interface: {} });
        const { fetchInterface } = await import('./api.js');
        await expect(fetchInterface('4RLT', 'A', 'B')).resolves.toBeDefined();
        expect(global.fetch.mock.calls[0][0]).not.toContain('run_id');
    });

    it('fetchAnnotations rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchAnnotations } = await import('./api.js');
        await expect(fetchAnnotations('../evil', 'A')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchAnnotations rejects a malformed chain', async () => {
        const { fetchAnnotations } = await import('./api.js');
        await expect(fetchAnnotations('4RLT', '../etc')).rejects.toThrow('Invalid chain');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchAnnotations works with no chain given (AlphaFold/SWISS-MODEL structures)', async () => {
        mockFetchOnce({ annotation: {} });
        const { fetchAnnotations } = await import('./api.js');
        await expect(fetchAnnotations('AF-P69905-F1')).resolves.toBeDefined();
    });

    it('predictFromSequence posts the sequence and resolves with the chains shape', async () => {
        mockFetchOnce({ chains: { 'PRED-ABCD1234': { source: 'upload' } } });
        const { predictFromSequence } = await import('./api.js');
        const data = await predictFromSequence('MVHLTPEEKSAVTALWGKVNV');
        expect(Object.keys(data.chains)[0]).toBe('PRED-ABCD1234');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/fold-sequence');
        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ sequence: 'MVHLTPEEKSAVTALWGKVNV' });
    });

    it('predictFromSequence throws with the server detail message on failure', async () => {
        mockFetchOnce({ detail: 'A real protein sequence (10+ amino-acid letters) is required.' }, false, 400);
        const { predictFromSequence } = await import('./api.js');
        await expect(predictFromSequence('MV')).rejects.toThrow('A real protein sequence');
    });

    it('fetchRunsTrend posts run_ids and resolves with the trend list', async () => {
        mockFetchOnce({ trend: [{ run_id: 'run_1', mean_rmsd: 1.0, max_rmsd: 1.5 }] });
        const { fetchRunsTrend } = await import('./api.js');
        const data = await fetchRunsTrend(['run_1', 'run_2']);
        expect(data.trend[0].run_id).toBe('run_1');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/runs/trend');
        expect(global.fetch.mock.calls[0][1].method).toBe('POST');
        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ run_ids: ['run_1', 'run_2'] });
    });

    it('fetchRunsTrend throws with the server detail message on failure', async () => {
        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            json: async () => ({ detail: 'None of the given run_ids resolved to a real RMSD matrix.' }),
        });
        const { fetchRunsTrend } = await import('./api.js');
        await expect(fetchRunsTrend(['nope'])).rejects.toThrow('None of the given run_ids resolved');
    });

    it('fetchMutationTolerance rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchMutationTolerance } = await import('./api.js');
        await expect(fetchMutationTolerance('../evil', 'A')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchMutationTolerance works with no chain given', async () => {
        mockFetchOnce({ pdb_id: 'AF-P69905-F1', chain: null, tolerance: {} });
        const { fetchMutationTolerance } = await import('./api.js');
        await expect(fetchMutationTolerance('AF-P69905-F1')).resolves.toBeDefined();
        expect(global.fetch.mock.calls[0][0]).not.toContain('chain=');
    });

    it('fetchMutationTolerance resolves with the { pdb_id, chain, tolerance } shape', async () => {
        mockFetchOnce({ pdb_id: '4HHB', chain: 'A', tolerance: { accession: 'P68871', per_residue_average: { 6: 0.9 } } });
        const { fetchMutationTolerance } = await import('./api.js');
        const data = await fetchMutationTolerance('4HHB', 'A');
        expect(data.tolerance.accession).toBe('P68871');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/mutation-tolerance');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
        expect(global.fetch.mock.calls[0][0]).toContain('chain=A');
    });

    it('fetchCathClassification rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchCathClassification } = await import('./api.js');
        await expect(fetchCathClassification('../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchCathClassification resolves with the { pdb_id, domains } shape', async () => {
        mockFetchOnce({ pdb_id: '4HHB', domains: [{ chain_id: 'A', domain: '4hhbA00', classification: '1.10.490.10' }] });
        const { fetchCathClassification } = await import('./api.js');
        const data = await fetchCathClassification('4HHB');
        expect(data.domains[0].classification).toBe('1.10.490.10');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/cath');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
    });

    it('fetchAssemblyInfo rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchAssemblyInfo } = await import('./api.js');
        await expect(fetchAssemblyInfo('../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchAssemblyInfo resolves with the { pdb_id, assembly } shape', async () => {
        mockFetchOnce({ pdb_id: '4HHB', assembly: { oligomeric_count: 4, oligomeric_details: 'tetrameric' } });
        const { fetchAssemblyInfo } = await import('./api.js');
        const data = await fetchAssemblyInfo('4HHB');
        expect(data.assembly.oligomeric_details).toBe('tetrameric');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/assembly');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
    });

    it('fetchPae rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchPae } = await import('./api.js');
        await expect(fetchPae('../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchPae resolves with the { pdb_id, pae } shape', async () => {
        mockFetchOnce({ pdb_id: 'AF-P69905-F1', pae: [[0, 5], [5, 0]] });
        const { fetchPae } = await import('./api.js');
        await expect(fetchPae('AF-P69905-F1')).resolves.toEqual({
            pdb_id: 'AF-P69905-F1',
            pae: [[0, 5], [5, 0]],
        });
        expect(global.fetch.mock.calls[0][0]).toContain('/api/pae');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=AF-P69905-F1');
    });

    it('fetchValidation rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchValidation } = await import('./api.js');
        await expect(fetchValidation('../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchValidation resolves with the { pdb_id, validation } shape', async () => {
        mockFetchOnce({ pdb_id: '4HHB', validation: { clashscore: { value: 1.2 } } });
        const { fetchValidation } = await import('./api.js');
        await expect(fetchValidation('4HHB')).resolves.toEqual({
            pdb_id: '4HHB',
            validation: { clashscore: { value: 1.2 } },
        });
        expect(global.fetch.mock.calls[0][0]).toContain('/api/validation');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
    });

    it('fetchLigandInfo rejects an unsafe ligand code', async () => {
        const { fetchLigandInfo } = await import('./api.js');
        await expect(fetchLigandInfo('../evil')).rejects.toThrow('Invalid ligandCode');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchLigandInfo resolves with the { ligand_code, chemistry } shape', async () => {
        mockFetchOnce({ ligand_code: 'HEM', chemistry: { name: 'HEME', formula: 'C34 H32 Fe N4 O4' } });
        const { fetchLigandInfo } = await import('./api.js');
        await expect(fetchLigandInfo('HEM')).resolves.toEqual({
            ligand_code: 'HEM',
            chemistry: { name: 'HEME', formula: 'C34 H32 Fe N4 O4' },
        });
        expect(global.fetch.mock.calls[0][0]).toContain('/api/ligand-info');
        expect(global.fetch.mock.calls[0][0]).toContain('ligand_code=HEM');
    });

    it('fetchContactMap rejects an unsafe pdbId', async () => {
        const { fetchContactMap } = await import('./api.js');
        await expect(fetchContactMap('run_1', '../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchContactMap resolves with the run/pdb-scoped contact map shape', async () => {
        mockFetchOnce({ pdb_id: '4HHB', residue_count: 3, capped: false, matrix: [[0, 1, 0], [1, 0, 0], [0, 0, 0]], contacts: null });
        const { fetchContactMap } = await import('./api.js');
        const data = await fetchContactMap('run_1', '4HHB', 8.0);
        expect(data.residue_count).toBe(3);
        expect(global.fetch.mock.calls[0][0]).toContain('/api/contact-map');
        expect(global.fetch.mock.calls[0][0]).toContain('run_id=run_1');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
        expect(global.fetch.mock.calls[0][0]).toContain('threshold=8');
    });

    it('fetchDifferenceDistance rejects an unsafe pdbIdB', async () => {
        const { fetchDifferenceDistance } = await import('./api.js');
        await expect(fetchDifferenceDistance('run_1', '4HHB', '../evil')).rejects.toThrow('Invalid pdbIdB');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchDifferenceDistance resolves with the pairwise difference-matrix shape', async () => {
        mockFetchOnce({ pdb_id_a: '4HHB', pdb_id_b: '3UG9', column_count: 2, capped: false, matrix: [[0, 1.2], [1.2, 0]], differences: null });
        const { fetchDifferenceDistance } = await import('./api.js');
        const data = await fetchDifferenceDistance('run_1', '4HHB', '3UG9');
        expect(data.column_count).toBe(2);
        expect(global.fetch.mock.calls[0][0]).toContain('/api/difference-distance');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id_a=4HHB');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id_b=3UG9');
    });

    it('fetchMutationImpact rejects an unsafe chain', async () => {
        const { fetchMutationImpact } = await import('./api.js');
        await expect(fetchMutationImpact('4HHB', '../evil', 6, 'V')).rejects.toThrow('Invalid chain');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchMutationImpact resolves with the mutation-impact shape', async () => {
        mockFetchOnce({
            accession: 'P68871', uniprot_position: 7, wildtype_residue: 'V', mutant_residue: 'V',
            gene: 'HBB', clinvar: { clinical_significance: 'Pathogenic' }, known_uniprot_variant: null,
            highlight_chains: { A: [6] },
        });
        const { fetchMutationImpact } = await import('./api.js');
        const data = await fetchMutationImpact('4HHB', 'A', 6, 'V');
        expect(data.gene).toBe('HBB');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/mutation-impact');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
        expect(global.fetch.mock.calls[0][0]).toContain('chain=A');
        expect(global.fetch.mock.calls[0][0]).toContain('resi=6');
        expect(global.fetch.mock.calls[0][0]).toContain('mutant=V');
    });

    it('updateRunNotes rejects an unsafe runId', async () => {
        const { updateRunNotes } = await import('./api.js');
        await expect(updateRunNotes('../evil', { notes: 'x' })).rejects.toThrow('Invalid runId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('updateRunNotes PUTs notes and tags as JSON', async () => {
        mockFetchOnce({ run_id: 'run_1', notes: 'Interesting fold', tags: ['kinase'] });
        const { updateRunNotes } = await import('./api.js');
        const data = await updateRunNotes('run_1', { notes: 'Interesting fold', tags: ['kinase'] });
        expect(data.notes).toBe('Interesting fold');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/history/run_1/notes');
        expect(global.fetch.mock.calls[0][1].method).toBe('PUT');
        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ notes: 'Interesting fold', tags: ['kinase'] });
    });

    it('updateRunNotes throws with the backend detail message on failure', async () => {
        mockFetchOnce({ detail: 'Run not found in history database.' }, false, 404);
        const { updateRunNotes } = await import('./api.js');
        await expect(updateRunNotes('run_1', { notes: 'x' })).rejects.toThrow('Run not found in history database.');
    });

    it('fetchQc rejects a pdbId that is not a recognized structure ID format', async () => {
        const { fetchQc } = await import('./api.js');
        await expect(fetchQc('../evil')).rejects.toThrow('Invalid pdbId');
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('fetchQc resolves with the QC shape', async () => {
        mockFetchOnce({
            pdb_id: '4HHB',
            ramachandran_stats: { favored_percent: 92.5 },
            secondary_structure_stats: { helix_percent: 80.3 },
            validation: { clashscore: { value: 1.2 } },
        });
        const { fetchQc } = await import('./api.js');
        const data = await fetchQc('4HHB');
        expect(data.ramachandran_stats.favored_percent).toBe(92.5);
        expect(global.fetch.mock.calls[0][0]).toContain('/api/qc');
        expect(global.fetch.mock.calls[0][0]).toContain('pdb_id=4HHB');
    });

    it('searchStructuresByText queries /api/search-text and surfaces error on failure', async () => {
        mockFetchOnce({ query: 'jellyfish', results: [{ pdb_id: '1EMA' }] });
        const { searchStructuresByText } = await import('./api.js');
        const data = await searchStructuresByText('jellyfish', 4);
        expect(data.results[0].pdb_id).toBe('1EMA');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/search-text');

        mockFetchOnce({}, false, 500);
        await expect(searchStructuresByText('jellyfish')).rejects.toThrow('Plain-English search failed');
    });

    it('formats FastAPI array detail validation errors and HTTP status fallback for non-JSON responses', async () => {
        const { fetchClusters, fetchStats } = await import('./api.js');

        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 422,
            json: async () => ({ detail: [{ loc: ['body', 'threshold'], msg: 'Input should be greater than 0' }] }),
        });
        await expect(fetchClusters({ index: ['A'], data: [[0]] }, -1)).rejects.toThrow('Input should be greater than 0');

        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 502,
            json: async () => { throw new SyntaxError('Unexpected token <'); },
        });
        await expect(fetchStats()).rejects.toThrow('(502)');
    });

    it('threads optional runId/sessionId on submitDdgStabilityJob and omits empty exclude_run_id on fetchComparisonRuns', async () => {
        const { submitDdgStabilityJob, fetchComparisonRuns } = await import('./api.js');

        mockFetchOnce({ job_id: 'ddg1', status: 'queued' });
        await submitDdgStabilityJob('4HHB', 'A', 6, 'V', undefined, 'run_9', 'sess_1');
        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
            pdb_id: '4HHB',
            chain: 'A',
            resi: 6,
            mutant: 'V',
            run_id: 'run_9',
            session_id: 'sess_1',
        });

        mockFetchOnce({ runs: [] });
        await fetchComparisonRuns('');
        expect(global.fetch.mock.calls[0][0]).not.toContain('exclude_run_id=');
    });

    it('calls fetchLigandPharmacology, resolveVariantImpact, fetchVariantLandscape, and fetchClinicalLandscape', async () => {
        const {
            fetchLigandPharmacology,
            resolveVariantImpact,
            fetchVariantLandscape,
            fetchClinicalLandscape,
        } = await import('./api.js');

        mockFetchOnce({ ligand_code: 'IRE', admet: { lipinski_passes: true } });
        const pharm = await fetchLigandPharmacology('IRE');
        expect(pharm.admet.lipinski_passes).toBe(true);
        expect(global.fetch.mock.calls[0][0]).toContain('/api/ligand-pharmacology?ligand_code=IRE');

        mockFetchOnce({ resi: 6, mutant_residue: 'V', resolution_note: 'Resolved rs334' });
        const resolved = await resolveVariantImpact('4HHB', 'B', ' rs334 ');
        expect(resolved.resi).toBe(6);
        expect(global.fetch.mock.calls[0][0]).toContain('query=rs334');

        mockFetchOnce({ variants: { accession: 'P68871' } });
        await fetchVariantLandscape('4HHB', 'B');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/variant-landscape?pdb_id=4HHB&chain=B');

        mockFetchOnce({ landscape: { accession: 'P00533' } });
        await fetchClinicalLandscape('AF-P00533-F1');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/clinical-landscape?pdb_id=AF-P00533-F1');

        const { fetchGtexExpression, fetchLiterature, fetchStrucmotifSearch } = await import('./api.js');
        mockFetchOnce({ expression: { tissue_count: 54 } });
        await fetchGtexExpression('4RLT', 'A');
        expect(global.fetch.mock.calls[0][0]).toContain('/api/gtex-expression?pdb_id=4RLT&chain=A');

        mockFetchOnce({ literature: { articles: [] } });
        await fetchLiterature({ pdbId: '4RLT', chain: 'A', topic: 'gefitinib' });
        expect(global.fetch.mock.calls[0][0]).toContain('/api/literature?pdb_id=4RLT&chain=A&topic=gefitinib');

        mockFetchOnce({ matches: [] });
        await fetchStrucmotifSearch('1ACB', 'E', [57, 102, 195]);
        expect(global.fetch.mock.calls[0][0]).toContain('residues=57%2C102%2C195');

        const { updateRunPinned } = await import('./api.js');
        mockFetchOnce({ run_id: 'run_1', pinned: true });
        const pinRes = await updateRunPinned('run_1', true);
        expect(pinRes).toEqual({ run_id: 'run_1', pinned: true });
        expect(global.fetch.mock.calls[0][0]).toContain('/api/history/run_1/pin');
        expect(global.fetch.mock.calls[0][1].method).toBe('PUT');
        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ pinned: true });
    });
});
