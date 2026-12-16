const EXPERIENCE_STORAGE_KEY = 'structscope:experience-mode';

export const EXPERIENCE_MODES = [
    {
        key: 'explorer',
        label: 'Explorer',
        icon: 'rocket_launch',
        audience: 'Ages 8+ & Curious Minds',
        summary: 'Story tours, friendly analogies, plain-English search, and zero intimidating jargon.',
    },
    {
        key: 'student',
        label: 'Student',
        icon: 'school',
        audience: 'High School & University',
        summary: 'Guided virtual lab bench with Rosetta Stone metric tooltips and plain-English verdicts.',
    },
    {
        key: 'researcher',
        label: 'Researcher',
        icon: 'biotech',
        audience: 'PhD & Biotech R&D',
        summary: 'Full structural workbench, raw matrices, batch screens, system telemetry, and publication exports.',
    },
];

const VALID_MODE_KEYS = new Set(EXPERIENCE_MODES.map(m => m.key));
const listeners = new Set();

export function getExperienceMode() {
    try {
        const stored = localStorage.getItem(EXPERIENCE_STORAGE_KEY);
        if (stored && VALID_MODE_KEYS.has(stored)) {
            return stored;
        }
    } catch {
        // localStorage unavailable
    }
    return 'student';
}

export function setExperienceMode(mode) {
    if (!VALID_MODE_KEYS.has(mode)) return getExperienceMode();
    try {
        localStorage.setItem(EXPERIENCE_STORAGE_KEY, mode);
    } catch {
        // ignore storage restrictions
    }
    listeners.forEach((fn) => {
        try {
            fn(mode);
        } catch (err) {
            console.error('Experience mode listener error:', err);
        }
    });
    return mode;
}

export function onExperienceModeChange(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
}

/**
 * Estimates physical diameter of a folded protein in nanometers from residue
 * count (empirical globular scaling d ≈ 0.132 * N^(1/3) * 2 nm) and compares
 * it to an everyday human hair (~75,000 nm thick).
 */
export function describeMolecularScale(residueCount = 0, atomCount = 0) {
    const effectiveResidues = residueCount > 0 ? residueCount : Math.max(1, Math.round(atomCount / 8));
    const diameterNm = Math.max(1.2, 0.28 * Math.cbrt(effectiveResidues) * 3.2);
    const perHumanHair = Math.max(100, Math.round(75000 / diameterNm));
    return {
        diameterNm: Number(diameterNm.toFixed(1)),
        perHumanHair,
        headline: `~${diameterNm.toFixed(1)} nm wide`,
        analogy: `Stack ~${perHumanHair.toLocaleString('en-US')} of these side-by-side to match the thickness of 1 human hair!`,
    };
}

export const AMINO_ACID_INFO = {
    ALA: { letter: 'A', name: 'Alanine', group: 'Hydrophobic', charge: 0, volume: 88.6, hydropathy: 1.8, kidRole: 'Compact water-shy spacer brick' },
    ARG: { letter: 'R', name: 'Arginine', group: 'Positively Charged', charge: 1, volume: 173.4, hydropathy: -4.5, kidRole: 'Long positive magnet arm' },
    ASN: { letter: 'N', name: 'Asparagine', group: 'Polar Uncharged', charge: 0, volume: 114.1, hydropathy: -3.5, kidRole: 'Water-friendly Velcro hook' },
    ASP: { letter: 'D', name: 'Aspartate', group: 'Negatively Charged', charge: -1, volume: 111.1, hydropathy: -3.5, kidRole: 'Short negative magnet brick' },
    CYS: { letter: 'C', name: 'Cysteine', group: 'Special (Disulfide)', charge: 0, volume: 108.5, hydropathy: 2.5, kidRole: 'Sulfur staple lock that welds chains' },
    GLN: { letter: 'Q', name: 'Glutamine', group: 'Polar Uncharged', charge: 0, volume: 143.8, hydropathy: -3.5, kidRole: 'Reachable water-loving connector' },
    GLU: { letter: 'E', name: 'Glutamate', group: 'Negatively Charged', charge: -1, volume: 138.4, hydropathy: -3.5, kidRole: 'Strong negative electric brick' },
    GLY: { letter: 'G', name: 'Glycine', group: 'Special (Flexible)', charge: 0, volume: 60.1, hydropathy: -0.4, kidRole: 'Super-tiny bendy hinge' },
    HIS: { letter: 'H', name: 'Histidine', group: 'Positively Charged', charge: 0.5, volume: 153.2, hydropathy: -3.2, kidRole: 'Smart pH switch in enzyme active sites' },
    ILE: { letter: 'I', name: 'Isoleucine', group: 'Hydrophobic', charge: 0, volume: 166.7, hydropathy: 4.5, kidRole: 'Greasy core-packing block' },
    LEU: { letter: 'L', name: 'Leucine', group: 'Hydrophobic', charge: 0, volume: 166.7, hydropathy: 3.8, kidRole: 'Water-hating core pillar' },
    LYS: { letter: 'K', name: 'Lysine', group: 'Positively Charged', charge: 1, volume: 168.6, hydropathy: -3.9, kidRole: 'Flexible positive surface antenna' },
    MET: { letter: 'M', name: 'Methionine', group: 'Hydrophobic', charge: 0, volume: 162.9, hydropathy: 1.9, kidRole: 'Protein starter brick with sulfur' },
    PHE: { letter: 'F', name: 'Phenylalanine', group: 'Aromatic Hydrophobic', charge: 0, volume: 189.9, hydropathy: 2.8, kidRole: 'Flat carbon ring shield' },
    PRO: { letter: 'P', name: 'Proline', group: 'Special (Rigid Kink)', charge: 0, volume: 112.7, hydropathy: -1.6, kidRole: 'Stiff corner piece that bends helices' },
    SER: { letter: 'S', name: 'Serine', group: 'Polar Uncharged', charge: 0, volume: 89.0, hydropathy: -0.8, kidRole: 'Small water-loving chemical trigger' },
    THR: { letter: 'T', name: 'Threonine', group: 'Polar Uncharged', charge: 0, volume: 116.1, hydropathy: -0.7, kidRole: 'Branched water-friendly connector' },
    TRP: { letter: 'W', name: 'Tryptophan', group: 'Aromatic Hydrophobic', charge: 0, volume: 227.8, hydropathy: -0.9, kidRole: 'Giant double-ring anchor brick' },
    TYR: { letter: 'Y', name: 'Tyrosine', group: 'Aromatic Polar', charge: 0, volume: 193.6, hydropathy: -1.3, kidRole: 'Signaling ring with a water-friendly tip' },
    VAL: { letter: 'V', name: 'Valine', group: 'Hydrophobic', charge: 0, volume: 140.0, hydropathy: 4.2, kidRole: 'V-shaped water-shy brick' },
};

const LETTER_TO_THREE = Object.fromEntries(
    Object.entries(AMINO_ACID_INFO).map(([three, info]) => [info.letter, three])
);

export const MUTATION_PLAYGROUND_SWAPS = [
    { key: 'W', label: 'Giant Brick (Trp)', explorerLabel: 'Make it Huge!', icon: 'open_in_full' },
    { key: 'V', label: 'Greasy Brick (Val)', explorerLabel: 'Make it Water-Shy!', icon: 'water_drop' },
    { key: 'R', label: 'Positive Charge (Arg)', explorerLabel: '+ Electric Magnet', icon: 'bolt' },
    { key: 'E', label: 'Negative Charge (Glu)', explorerLabel: '- Electric Magnet', icon: 'electric_bolt' },
    { key: 'G', label: 'Tiny Hinge (Gly)', explorerLabel: 'Make it Floppy!', icon: 'gesture' },
    { key: 'P', label: 'Rigid Kink (Pro)', explorerLabel: 'Lock a Corner!', icon: 'turn_sharp_right' },
];

export function lookupAminoAcid(code) {
    const clean = (code || '').trim().toUpperCase();
    if (AMINO_ACID_INFO[clean]) {
        return { three: clean, ...AMINO_ACID_INFO[clean] };
    }
    if (LETTER_TO_THREE[clean]) {
        const three = LETTER_TO_THREE[clean];
        return { three, ...AMINO_ACID_INFO[three] };
    }
    return null;
}

function _scoreResidueSwap(wt, mut, volumeDelta, hydropathyDelta, chargeDelta) {
    const chargeReversal = wt.charge * mut.charge < 0;
    const prolineKink = mut.letter === 'P' && wt.letter !== 'P';
    let riskScore = 0;
    const reasons = [];

    if (Math.abs(volumeDelta) >= 85) {
        riskScore += 2;
        reasons.push(volumeDelta > 0 ? 'major steric crowding (+volume)' : 'large core cavity loss (-volume)');
    } else if (Math.abs(volumeDelta) >= 45) {
        riskScore += 1;
        reasons.push(volumeDelta > 0 ? 'moderate side-chain bulk increase' : 'side-chain truncation');
    }

    if (chargeReversal) {
        riskScore += 2;
        reasons.push('electrostatic charge reversal');
    } else if (Math.abs(chargeDelta) >= 1) {
        riskScore += 1;
        reasons.push('net charge shift');
    }

    if (Math.abs(hydropathyDelta) >= 4.5) {
        riskScore += 2;
        reasons.push(hydropathyDelta > 0 ? 'polar-to-greasy polarity flip (aggregation risk)' : 'buried hydrophobic-to-polar disruption');
    } else if (Math.abs(hydropathyDelta) >= 2.5) {
        riskScore += 1;
        reasons.push('hydrophobicity shift');
    }

    if (prolineKink) {
        riskScore += 2;
        reasons.push('Proline backbone ring kinks alpha-helices');
    }

    return { riskScore, reasons, chargeReversal, prolineKink };
}

function _buildExplorerBrokenDetail({ prolineKink, chargeReversal, hydropathyDelta }) {
    if (prolineKink) return 'It bends the beam at a stiff angle!';
    if (chargeReversal) return 'It flips the magnet backwards!';
    if (Math.abs(hydropathyDelta) >= 4.5) return 'It turns a water-loving spot greasy and sticky (like in Sickle Cell)!';
    return 'The new brick is way too different in size!';
}

function _buildExplorerSwapMessage(wt, mut, severity, flags) {
    if (severity === 'broken') {
        const detail = _buildExplorerBrokenDetail(flags);
        return `Whoa! Swapping ${wt.name} (${wt.kidRole.toLowerCase()}) for ${mut.name} (${mut.kidRole.toLowerCase()}) jams the puzzle! ${detail}`;
    }
    if (severity === 'wobbly') {
        return `Careful! Swapping ${wt.name} for ${mut.name} makes this spot wiggle differently because the brick changed size or stickiness, though the protein might still hold together.`;
    }
    return `Nice swap! ${mut.name} is pretty similar to ${wt.name}, so the protein machine should keep working smoothly.`;
}

function _signedDelta(value) {
    return value > 0 ? `+${value}` : `${value}`;
}

/**
 * Evaluates a proposed amino-acid swap at a clicked residue using real
 * biophysical property deltas (side-chain volume Å³, charge reversal,
 * Kyte-Doolittle hydropathy shift, and Proline/Glycine backbone disruption),
 * returning tailored explanations for Explorer, Student, and Researcher modes.
 */
export function evaluateResidueSwap(wildtypeCode, mutantLetter) {
    const wt = lookupAminoAcid(wildtypeCode);
    const mut = lookupAminoAcid(mutantLetter);
    if (!wt || !mut) {
        return null;
    }

    if (wt.letter === mut.letter) {
        return {
            sameResidue: true,
            severity: 'happy',
            badge: 'Unchanged (Wild-Type)',
            volumeDelta: 0,
            hydropathyDelta: 0,
            chargeDelta: 0,
            explorerText: `That spot is already a ${wt.name} (${wt.kidRole.toLowerCase()}) — the protein stays completely happy!`,
            studentText: `Silent / identical residue (${wt.name} ${wt.letter} → ${mut.letter}): zero steric or electrostatic change.`,
            researcherText: `${wt.three} (${wt.letter}) unchanged: ΔV = 0.0 Å³, ΔHydropathy = 0.0, Δq = 0.`,
        };
    }

    const volumeDelta = Number((mut.volume - wt.volume).toFixed(1));
    const hydropathyDelta = Number((mut.hydropathy - wt.hydropathy).toFixed(1));
    const chargeDelta = Number((mut.charge - wt.charge).toFixed(1));
    const { riskScore, reasons, chargeReversal, prolineKink } = _scoreResidueSwap(
        wt, mut, volumeDelta, hydropathyDelta, chargeDelta
    );

    let severity = 'happy';
    let badge = 'Likely Tolerated ("Still Happy")';
    if (riskScore >= 3) {
        severity = 'broken';
        badge = 'High Disruption Risk ("Structure Stressed!")';
    } else if (riskScore >= 1) {
        severity = 'wobbly';
        badge = 'Moderate Shift ("A Bit Wobbly")';
    }

    const explorerText = _buildExplorerSwapMessage(wt, mut, severity, {
        prolineKink,
        chargeReversal,
        hydropathyDelta,
    });
    const reasonSummary = reasons.length > 0 ? reasons.join(', ') : 'conservative physicochemical substitution';
    const studentText = `${wt.name} (${wt.letter}) → ${mut.name} (${mut.letter}): ${reasonSummary}. Side-chain volume shifts by ${_signedDelta(volumeDelta)} Å³ and hydropathy by ${_signedDelta(hydropathyDelta)}.`;
    const researcherText = `${wt.three}→${mut.three}: ΔV = ${_signedDelta(volumeDelta)} Å³, ΔKD = ${_signedDelta(hydropathyDelta)}, Δq = ${_signedDelta(chargeDelta)} (${reasonSummary}).`;

    return {
        sameResidue: false,
        severity,
        badge,
        volumeDelta,
        hydropathyDelta,
        chargeDelta,
        reasons,
        explorerText,
        studentText,
        researcherText,
    };
}
