/**
 * Guided 3D Story Tours — interactive, multi-chapter camera journeys that make
 * molecular machines understandable to an 8-year-old while preserving real
 * atomic coordinates and optional PhD-level deep dives.
 */
export const STORY_TOURS = [
    {
        id: 'jellyfish-glow',
        title: 'How a Jellyfish Glows',
        pdbId: '1EMA',
        tag: "Nature's Lantern",
        icon: 'flare',
        summary: 'Fly inside the crystal jellyfish protein (GFP) to find the tiny hidden lightbulb.',
        chapters: [
            {
                title: '1. The Glowing Soda Can',
                kidStory: 'Meet GFP! It looks like a tiny protective soda can woven from 11 flat ribbons. Crystal jellyfish use it to flash bright green light in the dark ocean.',
                deepDive: '11-stranded beta-barrel architecture (PDB: 1EMA) forming an extraordinarily stable cylinder ~4.2 nm tall and ~2.4 nm wide.',
                cameraAction: { style: 'cartoon', colorScheme: 'spectrum', zoomAll: true, showHetatms: true },
            },
            {
                title: '2. The Secret Lightbulb Inside',
                kidStory: 'Look right inside the middle of the can! Three amino-acid bricks folded together and baked themselves into a glowing neon ring (the chromophore).',
                deepDive: 'Autocatalytic cyclization and oxidation of Ser65-Tyr66-Gly67 (HETATM CRO 66) creates a conjugated p-hydroxybenzylideneimidazolinone fluorophore.',
                cameraAction: { style: 'cartoon', colorScheme: 'chain', focusHetatm: 'CRO', fallbackResi: [65, 66, 67], chain: 'A', ghostOpacity: 0.25 },
            },
            {
                title: '3. The Water-Proof Shield',
                kidStory: 'If ocean water bumped into that tiny lightbulb, the glow would fizzle out! The tight barrel acts like a glass lantern shield to keep water out.',
                deepDive: 'Solvent exclusion inside the rigid beta-can prevents non-radiative vibrational quenching of the excited-state fluorophore, yielding high quantum efficiency.',
                cameraAction: { style: 'cartoon', colorScheme: 'secondary', zoomAll: true, surface: true },
            },
        ],
    },
    {
        id: 'sickle-cell-mystery',
        title: 'Why 1 Tiny Brick Causes Sickle Cell',
        pdbId: '2HBS',
        tag: 'Medical Detective',
        icon: 'bloodtype',
        summary: 'Zoom into human blood hemoglobin to see how 1 swapped building block changes red blood cells.',
        chapters: [
            {
                title: '1. Your Blood’s Oxygen Truck',
                kidStory: 'Every red blood cell carries 270 million of these Hemoglobin trucks! Its 4 colorful subunits grab oxygen in your lungs and deliver it to your muscles.',
                deepDive: 'Deoxyhemoglobin S tetramer (PDB: 2HBS; α2β2 assembly shown in asymmetric unit) with iron-protoporphyrin IX (HEM) prosthetic groups.',
                cameraAction: { style: 'cartoon', colorScheme: 'chain', zoomAll: true, showHetatms: true },
            },
            {
                title: '2. The Iron Oxygen-Magnet (Heme)',
                kidStory: 'See those flat ring cushions tucked inside? Each one holds a single iron atom — that iron is why your blood is bright red!',
                deepDive: 'Ferrous heme (HEM) coordinates O2 reversibly via the proximal histidine; cooperative T↔R allosteric transitions regulate oxygen affinity.',
                cameraAction: { style: 'cartoon', colorScheme: 'chain', focusHetatm: 'HEM', fallbackResi: [58, 87, 92], chain: 'A', ghostOpacity: 0.28 },
            },
            {
                title: '3. One Sticky Brick on the Outside (Valine 6)',
                kidStory: 'Out of 574 bricks, just ONE outside brick swapped from water-loving to greasy (Valine 6)! Like Velcro, it makes hemoglobin trucks stick into stiff rods.',
                deepDive: 'The β-globin E6V missense mutation (ClinVar Pathogenic) exposes a hydrophobic Val6 patch on the surface that docks into an adjacent tetramer’s Phe85/Leu88 pocket, driving polymerization.',
                cameraAction: { style: 'cartoon', colorScheme: 'hydrophobicity', focusResi: [6], chain: 'B', ghostOpacity: 0.3 },
            },
        ],
    },
    {
        id: 'medicine-lock-and-key',
        title: 'How Medicine Fits Like a Key in a Lock',
        pdbId: '1ATP',
        tag: 'Drug Design',
        icon: 'vpn_key',
        summary: 'Explore a real cellular master-switch (Protein Kinase) and see where cancer medicines park.',
        chapters: [
            {
                title: '1. A Two-Jaw Molecular Switch',
                kidStory: 'This protein is a Kinase — a tiny switch with a top jaw and a bottom jaw that tells cells when to grow and divide.',
                deepDive: 'Catalytic subunit of cAMP-dependent protein kinase (PKA, PDB: 1ATP) showing the conserved bilobal N-lobe (beta-rich) and C-lobe (alpha-helical) fold.',
                cameraAction: { style: 'cartoon', colorScheme: 'secondary', zoomAll: true, showHetatms: true },
            },
            {
                title: '2. Inside the Battery Cave (ATP)',
                kidStory: 'Zoom into the hinge between the jaws! A glowing fuel molecule called ATP parks right inside this cave to power the switch ON.',
                deepDive: 'ATP and two Mn2+ ions sit inside the deep cleft between the glycine-rich P-loop and the catalytic DFG/HRD motifs.',
                cameraAction: { style: 'cartoon', colorScheme: 'chain', focusHetatm: 'ATP', fallbackResi: [49, 50, 57, 72, 166, 184], chain: 'E', ghostOpacity: 0.25 },
            },
            {
                title: '3. Designing a Medicine Decoy Key',
                kidStory: 'In some cancers, this switch gets stuck ON! Scientists design decoy keys (medicines) that fit into this exact cave so ATP cannot turn it on.',
                deepDive: 'ATP-competitive kinase inhibitors (e.g., imatinib, gefitinib) exploit shape complementarity and hinge H-bonds inside this conserved pocket.',
                cameraAction: { style: 'cartoon', colorScheme: 'hydrophobicity', focusHetatm: 'ATP', fallbackResi: [72, 166, 184], chain: 'E', ghostOpacity: 0.35, surface: true },
            },
        ],
    },
    {
        id: 'caffeine-brain-antenna',
        title: 'Why Coffee Wakes Up Your Brain',
        pdbId: '3RFM',
        tag: 'Everyday Science',
        icon: 'local_cafe',
        summary: 'Zoom into the exact brain antenna where a caffeine molecule parks to block sleepiness.',
        chapters: [
            {
                title: '1. Your Brain’s Sleepiness Antenna',
                kidStory: 'These 7 tall spiral pillars sit right across the wall of your brain cells! Normally, a "time-to-sleep" messenger docks at the top.',
                deepDive: 'Human Adenosine A2A G-protein-coupled receptor (GPCR, PDB: 3RFM) displaying the canonical 7-transmembrane alpha-helical bundle.',
                cameraAction: { style: 'cartoon', colorScheme: 'spectrum', zoomAll: true, showHetatms: true },
            },
            {
                title: '2. Caffeine Steals the Parking Spot!',
                kidStory: 'Look at that tiny flat molecule parked near the top! That is real Caffeine — it sneaks into the spot without pressing the "sleepy" button!',
                deepDive: 'Co-crystallized caffeine (HETATM CFF) acts as a competitive antagonist inside the orthosteric ligand-binding pocket (Asn253 / Phe168 π-stacking).',
                cameraAction: { style: 'cartoon', colorScheme: 'chain', focusHetatm: 'CFF', fallbackResi: [168, 253, 277], chain: 'A', ghostOpacity: 0.25 },
            },
        ],
    },
];
