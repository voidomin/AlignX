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

    const afMatch = AF_TARGET_RE.exec(head);
    if (afMatch) {
        const pdbId = afMatch[1].toUpperCase();
        return isLoadableStructureId(pdbId) ? { pdbId, chain: null } : null;
    }

    const esmMatch = ESM_TARGET_RE.exec(head);
    if (esmMatch) {
        const pdbId = `ESM-${esmMatch[1].toUpperCase()}`;
        return isLoadableStructureId(pdbId) ? { pdbId, chain: null } : null;
    }

    const cathPipe = CATH_PIPE_RE.exec(head);
    if (cathPipe) {
        const pdbId = cathPipe[1].toUpperCase();
        const chain = cathPipe[2] === '0' ? null : cathPipe[2].toUpperCase();
        return isLoadableStructureId(pdbId) ? { pdbId, chain } : null;
    }

    const cathBare = CATH_BARE_RE.exec(head);
    if (cathBare) {
        const pdbId = cathBare[1].toUpperCase();
        const chain = cathBare[2].toUpperCase();
        return isLoadableStructureId(pdbId) ? { pdbId, chain } : null;
    }

    const pdbMatch = PDB_FILE_RE.exec(head);
    if (pdbMatch) {
        const pdbId = pdbMatch[1].toUpperCase();
        const rawChain = pdbMatch[2] || null;
        const chain = rawChain && /^[A-Za-z0-9]{1,4}$/.test(rawChain) ? rawChain : null;
        return isLoadableStructureId(pdbId) ? { pdbId, chain } : null;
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
