import { isValidPdbId } from '../api';

export const SESSION_BUNDLE_SCHEMA = 'structscope.session.v1';

function roundCameraMatrix(camera) {
    if (!Array.isArray(camera)) return null;
    return camera.map(v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0));
}

function bytesToBase64Url(bytes) {
    let binary = '';
    for (const b of bytes) {
        binary += String.fromCodePoint(b);
    }
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function base64UrlToBytes(encoded) {
    const padded = encoded.replaceAll('-', '+').replaceAll('_', '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        out[i] = binary.codePointAt(i);
    }
    return out;
}

/**
 * Encodes a 3D viewer + workspace snapshot (including optional custom 3D Story
 * Tour chapters) into a URL-safe base64url token (`?view=...`).
 */
export function encodeViewStateParam(viewState) {
    if (!viewState || typeof viewState !== 'object') return '';
    const compact = {
        v: 1,
        p: Array.isArray(viewState.pdbs) ? viewState.pdbs.filter(isValidPdbId) : [],
        ch: viewState.chains || {},
        s: viewState.style || 'cartoon',
        c: viewState.colorScheme || 'chain',
        sf: Boolean(viewState.surface),
        st: viewState.surfaceType || 'SAS',
        sc: viewState.surfaceColor || 'white',
        bg: viewState.bg || '#050608',
        cam: roundCameraMatrix(viewState.camera),
        hk: Array.isArray(viewState.hiddenKeys) ? viewState.hiddenKeys.slice(0, 20) : [],
        tour: viewState.customTour?.chapters?.length ? viewState.customTour : null,
    };
    const bytes = new TextEncoder().encode(JSON.stringify(compact));
    return bytesToBase64Url(bytes);
}

function asString(value, fallback) {
    return typeof value === 'string' && value ? value : fallback;
}

/**
 * Decodes a `?view=...` base64url parameter back into a normalized view state,
 * or returns `null` if malformed.
 */
export function decodeViewStateParam(encoded) {
    if (typeof encoded !== 'string' || !encoded.trim()) return null;
    try {
        const bytes = base64UrlToBytes(encoded.trim());
        const raw = JSON.parse(new TextDecoder().decode(bytes));
        if (!raw || typeof raw !== 'object') return null;
        const pdbs = Array.isArray(raw.p)
            ? raw.p.map(id => String(id).trim().toUpperCase()).filter(isValidPdbId)
            : [];
        return {
            pdbs,
            chains: raw.ch && typeof raw.ch === 'object' ? raw.ch : {},
            style: asString(raw.s, 'cartoon'),
            colorScheme: asString(raw.c, 'chain'),
            surface: Boolean(raw.sf),
            surfaceType: asString(raw.st, 'SAS'),
            surfaceColor: asString(raw.sc, 'white'),
            bg: asString(raw.bg, '#050608'),
            camera: Array.isArray(raw.cam) ? raw.cam : null,
            hiddenKeys: Array.isArray(raw.hk) ? raw.hk : [],
            customTour: raw.tour?.chapters?.length ? raw.tour : null,
        };
    } catch {
        return null;
    }
}

/**
 * Builds a complete shareable 3D View / Custom Story Tour permalink URL.
 */
export function buildViewPermalink(viewState, sharedRunId = null) {
    const base = globalThis.location?.origin && globalThis.location.origin !== 'null'
        ? `${globalThis.location.origin}${globalThis.location.pathname || '/'}`
        : 'http://127.0.0.1:8000/';
    const url = new URL(base);
    if (sharedRunId) {
        url.searchParams.set('shared_run', sharedRunId);
    }
    const token = encodeViewStateParam(viewState);
    if (token) {
        url.searchParams.set('view', token);
    }
    return url.toString();
}

/**
 * Packages the active workspace, 3D viewer orientation/styles, optional custom
 * 3D Story Tour, and run summary into a portable `.structscope.json` bundle.
 */
export function serializeSessionBundle({
    selectedPDBs = [],
    chainSelections = {},
    currentRunId = null,
    viewerState = null,
    customTour = null,
    notes = '',
} = {}) {
    const payload = {
        schema: SESSION_BUNDLE_SCHEMA,
        exportedAt: new Date().toISOString(),
        selectedPDBs: selectedPDBs.filter(isValidPdbId),
        chainSelections: chainSelections || {},
        currentRunId: currentRunId || null,
        viewerState: viewerState
            ? { ...viewerState, camera: roundCameraMatrix(viewerState.camera) }
            : null,
        customTour: customTour?.chapters?.length ? customTour : null,
        notes: String(notes || ''),
    };
    return JSON.stringify(payload, null, 2);
}

/**
 * Validates and parses an imported `.structscope.json` file text. Throws a
 * user-friendly `Error` if invalid.
 */
export function parseSessionBundle(jsonText) {
    let parsed;
    try {
        parsed = JSON.parse(String(jsonText || ''));
    } catch {
        throw new Error('Invalid JSON file — select a valid .structscope.json session bundle.');
    }
    if (!parsed || parsed.schema !== SESSION_BUNDLE_SCHEMA) {
        throw new Error('Unrecognized bundle format (expected structscope.session.v1).');
    }
    const selectedPDBs = Array.isArray(parsed.selectedPDBs)
        ? parsed.selectedPDBs.map(id => String(id).trim().toUpperCase()).filter(isValidPdbId)
        : [];
    if (selectedPDBs.length === 0 && !parsed.customTour?.pdbId) {
        throw new Error('This session bundle contains no valid PDB or AlphaFold structure IDs.');
    }
    return {
        selectedPDBs,
        chainSelections: parsed.chainSelections && typeof parsed.chainSelections === 'object' ? parsed.chainSelections : {},
        currentRunId: typeof parsed.currentRunId === 'string' ? parsed.currentRunId : null,
        viewerState: parsed.viewerState && typeof parsed.viewerState === 'object' ? parsed.viewerState : null,
        customTour: parsed.customTour?.chapters?.length ? parsed.customTour : null,
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
    };
}

export function downloadSessionBundleFile(bundleJson, filenamePrefix = 'workspace') {
    const safePrefix = String(filenamePrefix || 'workspace').replaceAll(/[^A-Za-z0-9_-]/g, '_');
    const blob = new Blob([bundleJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safePrefix}.structscope.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
}
