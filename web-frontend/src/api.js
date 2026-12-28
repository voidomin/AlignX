// VITE_API_BASE points the built SPA at a separately-hosted backend (e.g.
// Vercel frontend + Render backend) - unset in local dev, where Vite's dev
// server and the FastAPI backend are both on 127.0.0.1.
function resolveApiBase() {
    if (import.meta.env.VITE_API_BASE) return import.meta.env.VITE_API_BASE;
    if (import.meta.env.DEV) return "http://127.0.0.1:8000";
    const origin = globalThis.location?.origin;
    return origin && origin !== "null" ? origin : "http://127.0.0.1:8000";
}

const API_BASE = resolveApiBase();

async function parseErrorResponse(res, fallbackMessage) {
    try {
        const errData = await res.json();
        const detail = errData?.detail;
        if (typeof detail === 'string' && detail.trim()) return detail;
        if (Array.isArray(detail) && detail.length > 0) {
            return detail.map(d => (typeof d === 'string' ? d : d?.msg || JSON.stringify(d))).join('; ');
        }
    } catch {
        // Ignore non-JSON error bodies (e.g. proxy 502 HTML/text)
    }
    return `${fallbackMessage} (${res.status})`;
}

async function fetchJson(url, options, fallbackMessage) {
    const res = await fetch(url, options);
    if (!res.ok) {
        throw new Error(await parseErrorResponse(res, fallbackMessage));
    }
    return res.json();
}
// Not const: a shared run link (getShareLink()) carries its own api_key as a
// URL param when ALIGNX_API_KEY is set, since the recipient's build has no
// way to know the deployment's key at build time - main.js calls
// setApiKeyOverride() on load if it finds one in the URL.
let API_KEY = import.meta.env.VITE_ALIGNX_API_KEY || null;

export function setApiKeyOverride(key) {
    API_KEY = key;
}

function authHeaders(extra = {}) {
    return API_KEY ? { ...extra, 'X-API-Key': API_KEY } : extra;
}

// Builds a request URL via the URL/URLSearchParams APIs rather than string
// concatenation - path segments are validated (see assertSafeSegment/
// assertValidPdbId below) before ever reaching this, and query values are
// set through searchParams, which handles encoding itself. This is the
// construction pattern static analysis (SonarCloud jssecurity:S8476,
// "client-side requests should not be vulnerable to forging attacks")
// actually recognizes as safe - unlike encodeURIComponent()-into-a-template-
// literal, which only escapes characters without the analyzer being able to
// verify the resulting value was ever checked against an expected shape.
function buildUrl(path, queryParams) {
    const url = new URL(path, API_BASE);
    if (queryParams) {
        for (const [key, value] of Object.entries(queryParams)) {
            if (value !== undefined && value !== null) {
                url.searchParams.set(key, value);
            }
        }
    }
    return url.toString();
}

function withApiKey(url) {
    if (!API_KEY) return url;
    const withKey = new URL(url);
    withKey.searchParams.set('api_key', API_KEY);
    return withKey.toString();
}

// Mirrors PDBManager.validate_pdb_id on the backend: standard 4-char PDB IDs
// (e.g. "1L2Y"), AlphaFold model IDs (e.g. "AF-P12345-F1", optionally
// versioned "-V2"), SWISS-MODEL IDs (e.g. "SM-P69905"), or ESM Metagenomic
// Atlas IDs (e.g. "ESM-MGYP002537940442").
const PDB_ID_PATTERN = /^\d[A-Z0-9]{3}$/;
const ALPHAFOLD_ID_PATTERN = /^AF-[A-Z0-9]+-F\d+(-V\d+)?$/;
const SWISSMODEL_ID_PATTERN = /^SM-[A-Z0-9]+$/;
const ESMFOLD_ID_PATTERN = /^ESM-MGYP\d+$/;
// Synthetic IDs this app mints itself server-side (POST /api/upload,
// POST /api/fold-sequence - see structure_id = f"UPLOAD-{secrets.token_hex(4)...}"/
// f"PRED-{secrets.token_hex(4)...}"), never typed by a user into the search
// box but passed right back into every other per-structure API call (the
// 3D viewer's single-structure preview, badges, etc.) once added to the
// workspace - isValidPdbId has to recognize these too, or every one of
// those calls throws "Invalid pdbId" for an upload/prediction.
const UPLOAD_ID_PATTERN = /^UPLOAD-[A-F0-9]{8}$/;
const PREDICTED_ID_PATTERN = /^PRED-[A-F0-9]{8}$/;

export function isValidPdbId(id) {
    const normalized = (id || "").trim().toUpperCase();
    return (
        PDB_ID_PATTERN.test(normalized) ||
        ALPHAFOLD_ID_PATTERN.test(normalized) ||
        SWISSMODEL_ID_PATTERN.test(normalized) ||
        ESMFOLD_ID_PATTERN.test(normalized) ||
        UPLOAD_ID_PATTERN.test(normalized) ||
        PREDICTED_ID_PATTERN.test(normalized)
    );
}

// Mirrors api.py's _safe_segment(): the only shape a run_id, job_id, or
// ligand_id is ever legitimately in. This is a *validator*, not just a
// sanitizer like encodeURIComponent() - it rejects an unexpected value
// outright before it ever reaches a request URL, rather than just
// escaping it so it doesn't break URL syntax. A value reaching here can
// legitimately originate from a server response (e.g. a shared run's
// stored pdb_ids, re-fetched later and fed back into another request) as
// well as direct user input - either way, validating the shape is what
// actually matters, not where the value came from.
const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;

function assertSafeSegment(value, fieldName) {
    if (typeof value !== 'string' || !SAFE_SEGMENT_PATTERN.test(value)) {
        throw new Error(`Invalid ${fieldName}: ${JSON.stringify(value)}`);
    }
    return value;
}

function assertValidPdbId(id, fieldName) {
    if (!isValidPdbId(id)) {
        throw new Error(`Invalid ${fieldName}: ${JSON.stringify(id)}`);
    }
    return (id || "").trim().toUpperCase();
}

export async function fetchHealth() {
    return fetchJson(buildUrl('/health'), { priority: 'low' }, "Health check failed");
}

export async function fetchSuggestions(q) {
    return fetchJson(buildUrl('/api/suggest', { q }), { headers: authHeaders() }, "Suggestions fetch failed");
}

export async function searchStructuresByText(q, limit = 8) {
    return fetchJson(buildUrl('/api/search-text', { q, limit }), { headers: authHeaders() }, "Plain-English search failed");
}

export async function fetchChains(pdbIds) {
    return fetchJson(buildUrl('/api/chains'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ pdb_ids: pdbIds })
    }, "Chains fetch failed");
}

export async function screenStructures(referencePdbId, targetPdbIds) {
    referencePdbId = assertValidPdbId(referencePdbId, 'referencePdbId');
    return fetchJson(buildUrl('/api/screen'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ reference_pdb_id: referencePdbId, target_pdb_ids: targetPdbIds })
    }, "Structure screen failed");
}

export async function uploadStructure(file) {
    const formData = new FormData();
    formData.append('file', file);

    // No Content-Type header here - the browser sets its own multipart
    // boundary on FormData bodies; overriding it would break the upload.
    return fetchJson(buildUrl('/api/upload'), {
        method: 'POST',
        headers: authHeaders(),
        body: formData
    }, "Upload failed");
}

export async function predictFromSequence(sequence) {
    return fetchJson(buildUrl('/api/fold-sequence'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ sequence })
    }, "Structure prediction failed");
}

export async function runAlignment(pdbIds, chainSelections, removeWater, removeHeteroatoms) {
    return fetchJson(buildUrl('/api/jobs/align'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
            pdb_ids: pdbIds,
            chain_selection: chainSelections,
            remove_water: removeWater,
            remove_heteroatoms: removeHeteroatoms
        })
    }, "Alignment submission failed");
}

export async function fetchJobStatus(jobId) {
    jobId = assertSafeSegment(jobId, 'jobId');
    return fetchJson(buildUrl(`/api/jobs/${jobId}`), { headers: authHeaders() }, "Job status fetch failed");
}

export async function pollJobUntilDone(jobId, { intervalMs = 1500, onTick = null } = {}) {
    while (true) {
        const job = await fetchJobStatus(jobId);
        if (onTick) onTick(job);
        if (job.status === 'completed' || job.status === 'failed') {
            return job;
        }
        await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
}

// True sequence-only MSA via EBI's Clustal Omega, independent of Mustang's
// structural alignment - see clustalo_client.py. `sequences` should be each
// structure's own ungapped sequence (not a Mustang-aligned one), keyed by a
// caller-chosen id (typically the pdb_id). Poll the returned job_id with
// pollJobUntilDone(); the completed job's `aligned_fasta` field is the real
// gap-padded aligned FASTA text.
export async function submitClustalOmegaJob(sequences, webhookUrl) {
    const body = { sequences };
    if (webhookUrl) body.webhook_url = webhookUrl;
    return fetchJson(buildUrl('/api/jobs/clustalo'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
    }, "Clustal Omega submission failed");
}

export async function submitConservationJob(sequence, webhookUrl) {
    const body = { sequence };
    if (webhookUrl) body.webhook_url = webhookUrl;
    return fetchJson(buildUrl('/api/jobs/conservation'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
    }, "Conservation search submission failed");
}

export async function submitDdgStabilityJob(pdbId, chain, resi, mutant, webhookUrl, runId, sessionId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    chain = assertSafeSegment(chain, 'chain');
    const body = { pdb_id: pdbId, chain, resi, mutant };
    if (webhookUrl) body.webhook_url = webhookUrl;
    if (runId) body.run_id = assertSafeSegment(runId, 'runId');
    if (sessionId) body.session_id = assertSafeSegment(sessionId, 'sessionId');
    return fetchJson(buildUrl('/api/jobs/ddg-stability'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
    }, "Stability prediction submission failed");
}

export async function submitPrankwebJob(pdbId, runId, sessionId, webhookUrl) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const body = { pdb_id: pdbId };
    if (runId) body.run_id = assertSafeSegment(runId, 'runId');
    if (sessionId) body.session_id = assertSafeSegment(sessionId, 'sessionId');
    if (webhookUrl) body.webhook_url = webhookUrl;
    return fetchJson(buildUrl('/api/jobs/pocket-detection'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
    }, "Pocket detection submission failed");
}

export async function submitInterproscanJob(pdbId, chain, runId, sessionId, webhookUrl) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const body = { pdb_id: pdbId };
    if (chain) body.chain = assertSafeSegment(chain, 'chain');
    if (runId) body.run_id = assertSafeSegment(runId, 'runId');
    if (sessionId) body.session_id = assertSafeSegment(sessionId, 'sessionId');
    if (webhookUrl) body.webhook_url = webhookUrl;
    return fetchJson(buildUrl('/api/jobs/sequence-annotation'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
    }, "Sequence annotation submission failed");
}

export async function submitDiscoveryJob(pdbId, databases, webhookUrl) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const body = { pdb_id: pdbId };
    if (databases && databases.length > 0) body.databases = databases;
    if (webhookUrl) body.webhook_url = webhookUrl;
    return fetchJson(buildUrl('/api/jobs/discover'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
    }, "Discovery submission failed");
}

export async function fetchClusters(rmsdDf, threshold) {
    return fetchJson(buildUrl('/api/clusters'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ rmsd_df: rmsdDf, threshold })
    }, "Clusters fetch failed");
}

export async function fetchComparisonRuns(excludeRunId) {
    const params = excludeRunId ? { exclude_run_id: assertSafeSegment(excludeRunId, 'excludeRunId') } : undefined;
    return fetchJson(buildUrl('/api/comparison/runs', params), { headers: authHeaders() }, "Comparison runs fetch failed");
}

export async function fetchComparison(currentRunId, targetRunId) {
    currentRunId = assertSafeSegment(currentRunId, 'currentRunId');
    targetRunId = assertSafeSegment(targetRunId, 'targetRunId');
    return fetchJson(
        buildUrl('/api/comparison', { current_run_id: currentRunId, target_run_id: targetRunId }),
        { headers: authHeaders() },
        "Comparison fetch failed"
    );
}

export async function fetchLigands(pdbId, runId, ensureDownloaded = !runId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    if (ensureDownloaded) params.ensure_downloaded = 'true';
    return fetchJson(buildUrl('/api/ligands', params), { headers: authHeaders() }, "Ligands fetch failed");
}

export async function fetchLigandInfo(ligandCode) {
    ligandCode = assertSafeSegment(ligandCode, 'ligandCode');
    return fetchJson(buildUrl('/api/ligand-info', { ligand_code: ligandCode }), { headers: authHeaders() }, "Ligand info fetch failed");
}

export async function fetchLigandPharmacology(ligandCode) {
    ligandCode = assertSafeSegment(ligandCode, 'ligandCode');
    return fetchJson(buildUrl('/api/ligand-pharmacology', { ligand_code: ligandCode }), { headers: authHeaders() }, "Ligand pharmacology fetch failed");
}

export async function fetchPockets(pdbId, runId, ensureDownloaded = !runId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    if (ensureDownloaded) params.ensure_downloaded = 'true';
    return fetchJson(buildUrl('/api/pockets', params), { headers: authHeaders() }, "Pocket detection failed");
}

export async function fetchInteractions(pdbId, ligandId, runId, ensureDownloaded = !runId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    ligandId = assertSafeSegment(ligandId, 'ligandId');
    const params = { pdb_id: pdbId, ligand_id: ligandId };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    if (ensureDownloaded) params.ensure_downloaded = 'true';
    return fetchJson(buildUrl('/api/interactions', params), { headers: authHeaders() }, "Interactions fetch failed");
}

export async function fetchMemoryStats() {
    return fetchJson(buildUrl('/api/memory'), { headers: authHeaders(), priority: 'low' }, "Memory stats fetch failed");
}

export async function triggerClearMemory() {
    return fetchJson(buildUrl('/api/memory/clear'), { method: 'POST', headers: authHeaders() }, "Clear memory execution failed");
}

export async function fetchRun(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return fetchJson(buildUrl(`/api/runs/${runId}`), { headers: authHeaders() }, "Run fetch failed");
}

export function getShareLink(runId) {
    runId = assertSafeSegment(runId, 'runId');
    const url = new URL(window.location.origin);
    url.searchParams.set('shared_run', runId);
    return withApiKey(url.toString());
}

export async function fetchHistory(limit = 20, offset = 0) {
    return fetchJson(buildUrl('/api/history', { limit, offset }), { headers: authHeaders() }, "History fetch failed");
}

export async function deleteRun(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return fetchJson(buildUrl(`/api/history/${runId}`), { method: 'DELETE', headers: authHeaders() }, "Failed to delete run");
}

export async function updateRunNotes(runId, { notes, tags } = {}) {
    runId = assertSafeSegment(runId, 'runId');
    return fetchJson(buildUrl(`/api/history/${runId}/notes`), {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notes ?? null, tags: tags ?? null }),
    }, "Failed to update run notes");
}

export async function updateRunPinned(runId, pinned) {
    runId = assertSafeSegment(runId, 'runId');
    return fetchJson(buildUrl(`/api/history/${runId}/pin`), {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned: Boolean(pinned) }),
    }, "Failed to update run pin status");
}

export async function clearAllHistory() {
    return fetchJson(buildUrl('/api/history'), { method: 'DELETE', headers: authHeaders() }, "Failed to clear history");
}

export async function fetchStats() {
    return fetchJson(buildUrl('/api/stats'), { headers: authHeaders() }, "Stats fetch failed");
}

export async function fetchSequence(runId, motif) {
    runId = assertSafeSegment(runId, 'runId');
    const params = { run_id: runId };
    if (motif) params.motif = motif;
    return fetchJson(buildUrl('/api/sequence', params), { headers: authHeaders() }, "Sequence alignment fetch failed");
}

export function getAlignmentPdbUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl(`/results/${runId}/alignment.pdb`));
}

export function getAlignmentFastaUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl(`/results/${runId}/alignment.fasta`));
}

// A synthetic multi-model PDB morphing pdbIdA into pdbIdB over their
// commonly-aligned columns - see the backend's get_morph_frames(). Served
// as plain text (not an attachment), fetched the same way as
// getAlignmentPdbUrl above, then fed straight into 3Dmol's addModelsAsFrames.
export function getMorphFramesUrl(runId, pdbIdA, pdbIdB, numFrames) {
    runId = assertSafeSegment(runId, 'runId');
    pdbIdA = assertValidPdbId(pdbIdA, 'pdbIdA');
    pdbIdB = assertValidPdbId(pdbIdB, 'pdbIdB');
    const params = { run_id: runId, pdb_id_a: pdbIdA, pdb_id_b: pdbIdB };
    if (numFrames) params.num_frames = numFrames;
    return withApiKey(buildUrl('/api/morph', params));
}

// Unlike getAlignmentPdbUrl (Mustang's alignment output, only exists for a
// completed Compare-mode run), this resolves any downloaded structure by
// id alone - e.g. a Discover-mode query structure that was never part of
// an alignment - via the same backend lookup /api/ligands already uses.
export function getStructureFileUrl(pdbId, sessionId, ensureDownloaded = false, runId = null) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (sessionId) params.session_id = assertSafeSegment(sessionId, 'sessionId');
    if (ensureDownloaded) params.ensure_downloaded = 'true';
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/structure-file', params));
}

// The fixed set of report sections the backend understands - not free text,
// so any value outside this allowlist is rejected rather than merely encoded.
const VALID_REPORT_SECTIONS = new Set(['summary', 'insights', 'heatmap', 'tree', 'matrix']);

// `sections` is optional - omit (or pass all 5 known sections) to get the
// default full report; pass a subset array to generate a trimmed one.
export function getAlignmentReportUrl(runId, sections) {
    runId = assertSafeSegment(runId, 'runId');
    if (!sections || sections.length === 0) {
        return withApiKey(buildUrl('/api/report', { run_id: runId }));
    }

    sections.forEach(s => {
        if (!VALID_REPORT_SECTIONS.has(s)) {
            throw new Error(`Invalid report section: ${JSON.stringify(s)}`);
        }
    });
    return withApiKey(buildUrl('/api/report', { run_id: runId, sections: sections.join(',') }));
}

export function getLabNotebookUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/notebook', { run_id: runId }));
}

// A real, runnable Jupyter notebook for this run - unlike getLabNotebookUrl's
// static HTML snapshot, every code cell re-fetches this run's data live from
// this same deployment's own documented REST API (see /api/notebook/ipynb).
export function getLabNotebookIpynbUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/notebook/ipynb', { run_id: runId }));
}

export function getCitationsUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/citations', { run_id: runId }));
}

export function getRmsdCsvUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/rmsd-csv', { run_id: runId }));
}

export function getHeatmapPngUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/heatmap-png', { run_id: runId }));
}

export function getReportZipUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/zip', { run_id: runId }));
}

export function getNewickUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/newick', { run_id: runId }));
}

export function getPymolScriptUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/pymol-script', { run_id: runId }));
}

export function getChimeraxScriptUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/report/chimerax-script', { run_id: runId }));
}

export async function fetchAnnotations(pdbId, chain) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/annotations', params), { headers: authHeaders() }, "Annotation fetch failed");
}

export async function fetchMutationImpact(pdbId, chain, resi, mutant) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/mutation-impact', { pdb_id: pdbId, chain, resi, mutant }), { headers: authHeaders() }, "Mutation impact fetch failed");
}

export async function resolveVariantImpact(pdbId, chain, query) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/resolve-variant', { pdb_id: pdbId, chain, query: String(query ?? '').trim() }), { headers: authHeaders() }, "Variant resolution failed");
}

export async function fetchVariantLandscape(pdbId, chain) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/variant-landscape', params), { headers: authHeaders() }, "Variant landscape fetch failed");
}

export async function fetchClinicalLandscape(pdbId, chain) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/clinical-landscape', params), { headers: authHeaders() }, "Clinical landscape fetch failed");
}

export async function fetchGtexExpression(pdbId, chain) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/gtex-expression', params), { headers: authHeaders() }, "GTEx tissue expression fetch failed");
}

export async function fetchLiterature({ pdbId = null, chain = null, topic = null } = {}) {
    const params = {};
    if (pdbId) params.pdb_id = assertValidPdbId(pdbId, 'pdbId');
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    if (topic && String(topic).trim()) params.topic = String(topic).trim();
    return fetchJson(buildUrl('/api/literature', params), { headers: authHeaders() }, "Literature fetch failed");
}

export async function fetchStrucmotifSearch(pdbId, chain, residues, rmsdCutoff = 1.5) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    chain = assertSafeSegment(chain, 'chain');
    const resStr = Array.isArray(residues) ? residues.join(',') : String(residues ?? '');
    return fetchJson(
        buildUrl('/api/strucmotif', { pdb_id: pdbId, chain, residues: resStr, rmsd_cutoff: rmsdCutoff }),
        { headers: authHeaders() },
        "3D structural motif search failed"
    );
}

export async function fetchValidation(pdbId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    return fetchJson(buildUrl('/api/validation', { pdb_id: pdbId }), { headers: authHeaders() }, "Validation fetch failed");
}

export async function fetchQc(pdbId, runId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    return fetchJson(buildUrl('/api/qc', params), { headers: authHeaders() }, "QC fetch failed");
}

export async function fetchRunsTrend(runIds) {
    return fetchJson(buildUrl('/api/runs/trend'), {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ run_ids: runIds }),
    }, "Run trend fetch failed");
}

export async function fetchMutationTolerance(pdbId, chain) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/mutation-tolerance', params), { headers: authHeaders() }, "Mutation tolerance fetch failed");
}

export async function fetchDisorderPrediction(pdbId, chain) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (chain) params.chain = assertSafeSegment(chain, 'chain');
    return fetchJson(buildUrl('/api/disorder', params), { headers: authHeaders() }, "Disorder prediction fetch failed");
}

// Real-time Gaussian Network Model flexibility prediction - see the
// backend's flexibility_calculator.calculate_gnm_flexibility(). No
// external service call at all, unlike every other annotation fetch here -
// pure coordinate math on a structure already downloaded, same
// run_id/session_id resolution /api/pockets and /api/contact-map use.
export async function fetchFlexibility(pdbId, runId, sessionId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    if (sessionId) params.session_id = assertSafeSegment(sessionId, 'sessionId');
    return fetchJson(buildUrl('/api/flexibility', params), { headers: authHeaders() }, "Flexibility prediction fetch failed");
}

export async function fetchClashScore(pdbId, runId, sessionId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    const params = { pdb_id: pdbId };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    if (sessionId) params.session_id = assertSafeSegment(sessionId, 'sessionId');
    return fetchJson(buildUrl('/api/clash-score', params), { headers: authHeaders() }, "Clash score fetch failed");
}

export async function fetchCathClassification(pdbId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    return fetchJson(buildUrl('/api/cath', { pdb_id: pdbId }), { headers: authHeaders() }, "CATH classification fetch failed");
}

export async function fetchAssemblyInfo(pdbId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    return fetchJson(buildUrl('/api/assembly', { pdb_id: pdbId }), { headers: authHeaders() }, "Assembly info fetch failed");
}

export async function fetchPae(pdbId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    return fetchJson(buildUrl('/api/pae', { pdb_id: pdbId }), { headers: authHeaders() }, "PAE fetch failed");
}

export async function fetchPaeDomains(pdbId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    return fetchJson(buildUrl('/api/pae-domains', { pdb_id: pdbId }), { headers: authHeaders() }, "PAE domain segmentation fetch failed");
}

export async function fetchContactMap(runId, pdbId, threshold) {
    runId = assertSafeSegment(runId, 'runId');
    pdbId = assertSafeSegment(pdbId, 'pdbId');
    const params = { run_id: runId, pdb_id: pdbId };
    if (threshold !== undefined) params.threshold = threshold;
    return fetchJson(buildUrl('/api/contact-map', params), { headers: authHeaders() }, "Contact map fetch failed");
}

export async function fetchDifferenceDistance(runId, pdbIdA, pdbIdB) {
    runId = assertSafeSegment(runId, 'runId');
    pdbIdA = assertSafeSegment(pdbIdA, 'pdbIdA');
    pdbIdB = assertSafeSegment(pdbIdB, 'pdbIdB');
    const params = { run_id: runId, pdb_id_a: pdbIdA, pdb_id_b: pdbIdB };
    return fetchJson(buildUrl('/api/difference-distance', params), { headers: authHeaders() }, "Difference-distance fetch failed");
}

export async function fetchInterface(pdbId, chainA, chainB, runId) {
    pdbId = assertValidPdbId(pdbId, 'pdbId');
    chainA = assertSafeSegment(chainA, 'chainA');
    chainB = assertSafeSegment(chainB, 'chainB');
    const params = { pdb_id: pdbId, chain_a: chainA, chain_b: chainB };
    if (runId) params.run_id = assertSafeSegment(runId, 'runId');
    return fetchJson(buildUrl('/api/interface', params), { headers: authHeaders() }, "Interface analysis fetch failed");
}

export async function fetchSettings() {
    return fetchJson(buildUrl('/api/settings'), { headers: authHeaders() }, "Settings fetch failed");
}

export async function saveSettings(settings) {
    return fetchJson(buildUrl('/api/settings'), {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(settings),
    }, "Failed to save settings");
}

export async function resetSettings() {
    return fetchJson(buildUrl('/api/settings/reset'), { method: 'POST', headers: authHeaders() }, "Failed to reset settings");
}

export function getDiscoveryReportUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/discover/report', { run_id: runId }));
}

export function getDiscoveryExportUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/discover/export', { run_id: runId }));
}

export function getDiscoveryCitationsUrl(runId) {
    runId = assertSafeSegment(runId, 'runId');
    return withApiKey(buildUrl('/api/discover/citations', { run_id: runId }));
}
