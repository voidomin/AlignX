const PDB_ID_PATTERN = /^\d[A-Z0-9]{3}$/;
const ALPHAFOLD_ID_PATTERN = /^AF-[A-Z0-9]+-F\d+(-V\d+)?$/;
const ESMFOLD_ID_PATTERN = /^ESM-MGYP\d+$/;

function isLoadableStructureId(id) {
    return (
        PDB_ID_PATTERN.test(id) ||
        ALPHAFOLD_ID_PATTERN.test(id) ||
        ESMFOLD_ID_PATTERN.test(id)
    );
}

const AF_TARGET_RE = /(AF-[A-Z0-9]+-F\d+)/i;
const ESM_TARGET_RE = /\b(MGYP\d{8,})\b/i;
const CATH_PIPE_RE = /^cath\|[^|]+\|(\d[a-z0-9]{3})([a-z0-9])\d*/i;
const CATH_BARE_RE = /^(\d[a-z0-9]{3})([a-z])\d{2}$/i;
const PDB_FILE_RE = /^(\d[a-z0-9]{3})(?:-assembly\d+)?(?:\.(?:cif|pdb)(?:\.gz)?)?(?:[_:-]([a-z0-9]+))?$/i;

function toValidatedHit(pdbId, chain = null) {
    return isLoadableStructureId(pdbId) ? { pdbId, chain } : null;
}

function matchAlphaFoldTarget(head) {
    const match = AF_TARGET_RE.exec(head);
    return match ? toValidatedHit(match[1].toUpperCase()) : null;
}

function matchEsmTarget(head) {
    const match = ESM_TARGET_RE.exec(head);
    return match ? toValidatedHit(`ESM-${match[1].toUpperCase()}`) : null;
}

function matchCathPipeTarget(head) {
    const match = CATH_PIPE_RE.exec(head);
    if (!match) return null;
    const chain = match[2] === '0' ? null : match[2].toUpperCase();
    return toValidatedHit(match[1].toUpperCase(), chain);
}

function matchCathBareTarget(head) {
    const match = CATH_BARE_RE.exec(head);
    return match ? toValidatedHit(match[1].toUpperCase(), match[2].toUpperCase()) : null;
}

function matchPdbTarget(head) {
    const match = PDB_FILE_RE.exec(head);
    if (!match) return null;
    const rawChain = match[2] || '';
    const chain = /^[A-Za-z0-9]{1,4}$/.test(rawChain) ? rawChain : null;
    return toValidatedHit(match[1].toUpperCase(), chain);
}

const TARGET_MATCHERS = [
    matchAlphaFoldTarget,
    matchEsmTarget,
    matchCathPipeTarget,
    matchCathBareTarget,
    matchPdbTarget,
];

/**
 * Normalizes a Foldseek hit's `target` identifier across `afdb50`,
 * `afdb-swissprot`, `pdb100`, `cath50`, and `mgnify_esm30` into a structure
 * ID (`pdbId`) and optional `chain` that StructScope can load directly in
 * Compare mode and Viewer3D.
 *
 * Returns `{ pdbId, chain }` or `null` when the target comes from an
 * external catalog without direct coordinate resolution (e.g. raw GMGC IDs).
 */
export function parseFoldseekTarget(rawTarget) {
    if (typeof rawTarget !== 'string') return null;
    const head = rawTarget.trim().split(/\s+/)[0];
    if (!head) return null;

    for (const matcher of TARGET_MATCHERS) {
        const parsed = matcher(head);
        if (parsed) return parsed;
    }
    return null;
}

/**
 * Extracts up to `maxHits` unique, loadable non-self structural matches from
 * a Foldseek hit list so the user can superimpose them with the query in one
 * click.
 */
export function collectComparableFoldseekHits(hits, queryPdbId = null, maxHits = 3) {
    if (!Array.isArray(hits)) return [];
    const normalizedQuery = (queryPdbId || '').trim().toUpperCase();
    const seen = new Set(normalizedQuery ? [normalizedQuery] : []);
    const picked = [];

    for (const hit of hits) {
        if (picked.length >= maxHits) break;
        const parsed = parseFoldseekTarget(hit?.target);
        if (!parsed || seen.has(parsed.pdbId)) continue;
        seen.add(parsed.pdbId);
        picked.push(parsed);
    }
    return picked;
}
