import { renderRosettaTooltip } from './rosettaStone';

function createStatChip(label, value, valueClass = 'text-primary') {
    const chip = document.createElement('div');
    chip.className = 'p-2 rounded bg-surface-raised border border-border-subtle flex flex-col gap-0.5';
    const keyEl = document.createElement('span');
    keyEl.className = 'font-mono text-[10px] text-muted uppercase';
    keyEl.textContent = label;
    const valEl = document.createElement('span');
    valEl.className = `font-mono text-[12px] font-semibold ${valueClass}`;
    valEl.textContent = String(value);
    chip.appendChild(keyEl);
    chip.appendChild(valEl);
    return chip;
}

function createBadge(text, tone = 'neutral') {
    const span = document.createElement('span');
    const palette = {
        success: 'bg-success/15 text-success border-success/30',
        warning: 'bg-warning/15 text-warning border-warning/30',
        error: 'bg-error/15 text-error border-error/30',
        accent: 'bg-accent-muted text-accent border-accent/30',
        neutral: 'bg-surface-raised text-secondary border-border-subtle',
    };
    span.className = `px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${palette[tone] || palette.neutral}`;
    span.textContent = text;
    return span;
}

function appendTrialList(parent, trialsBlock) {
    const studies = trialsBlock?.studies || [];
    if (studies.length === 0) return;

    const section = document.createElement('div');
    section.className = 'flex flex-col gap-1.5 pt-2 border-t border-border-subtle';

    const heading = document.createElement('span');
    heading.className = 'font-label-sm text-[10px] text-secondary uppercase tracking-wider';
    const total = trialsBlock.total_count || studies.length;
    heading.textContent = `ClinicalTrials.gov Studies (${studies.length} of ${total.toLocaleString('en-US')})`;
    section.appendChild(heading);

    studies.forEach(study => {
        const row = document.createElement('div');
        row.className = 'p-2 rounded bg-surface-raised border border-border-subtle flex flex-col gap-1';

        const top = document.createElement('div');
        top.className = 'flex flex-wrap items-center justify-between gap-2';

        const link = document.createElement('a');
        link.href = study.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'font-mono text-[11px] font-semibold text-accent hover:underline';
        link.textContent = study.nct_id;
        top.appendChild(link);

        const meta = document.createElement('div');
        meta.className = 'flex flex-wrap items-center gap-1';
        const phaseText = (study.phases || []).join(', ');
        if (phaseText) meta.appendChild(createBadge(phaseText, 'neutral'));
        const isRecruiting = String(study.status || '').toLowerCase().includes('recruiting');
        meta.appendChild(createBadge(study.status || 'Unknown', isRecruiting ? 'success' : 'neutral'));
        top.appendChild(meta);
        row.appendChild(top);

        const title = document.createElement('span');
        title.className = 'font-body-sm text-[11px] text-primary leading-snug';
        title.textContent = study.title;
        row.appendChild(title);

        if (study.conditions?.length) {
            const cond = document.createElement('span');
            cond.className = 'font-body-sm text-[10px] text-secondary';
            cond.textContent = `Conditions: ${study.conditions.join(' · ')}`;
            row.appendChild(cond);
        }
        section.appendChild(row);
    });

    parent.appendChild(section);
}

function buildFdaLabelCard(fda) {
    const card = document.createElement('div');
    card.className = fda.has_boxed_warning
        ? 'p-2.5 rounded-md bg-error/10 border border-error/35 flex flex-col gap-1.5'
        : 'p-2.5 rounded-md bg-surface-raised border border-border-subtle flex flex-col gap-1.5';

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-center justify-between gap-2';

    const title = document.createElement('span');
    title.className = 'font-label-sm text-[11px] font-semibold text-primary';
    const brands = fda.brand_names?.length ? ` (${fda.brand_names.join(', ')})` : '';
    title.textContent = `openFDA Label: ${fda.query_name || 'Approved Drug'}${brands}`;
    header.appendChild(title);

    header.appendChild(
        fda.has_boxed_warning
            ? createBadge('FDA Boxed Warning', 'error')
            : createBadge('FDA Label Indexed', 'success')
    );
    card.appendChild(header);

    if (fda.pharmacologic_class?.length) {
        const cls = document.createElement('span');
        cls.className = 'font-mono text-[10px] text-secondary';
        cls.textContent = fda.pharmacologic_class.join(' · ');
        card.appendChild(cls);
    }

    if (fda.has_boxed_warning && fda.boxed_warning_summary) {
        const boxText = document.createElement('p');
        boxText.className = 'font-body-sm text-[11px] text-error leading-snug';
        boxText.textContent = fda.boxed_warning_summary;
        card.appendChild(boxText);
    }

    if (fda.indications_summary) {
        const indText = document.createElement('p');
        indText.className = 'font-body-sm text-[11px] text-secondary leading-snug';
        indText.textContent = fda.indications_summary;
        card.appendChild(indText);
    }
    return card;
}

/**
 * Renders the whole-protein Clinical Variant Hotspot summary and interactive
 * pathogenic residue chips inside `AnalyticsTab`.
 */
export function renderVariantLandscapeInto(container, variants, { chain, onHighlightResidues, onColorAllVariants } = {}) {
    container.innerHTML = '';
    if (!variants?.accession) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = 'No UniProt accession resolved for whole-protein clinical variant mapping.';
        container.appendChild(msg);
        return;
    }

    const summary = variants.summary || {};
    if (!summary.total_variants) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = `No documented human variation records found for UniProt ${variants.accession}.`;
        container.appendChild(msg);
        return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2';
    grid.appendChild(createStatChip('Total Variants', summary.total_variants));
    grid.appendChild(createStatChip('Pathogenic Sites', summary.pathogenic_residues || 0, 'text-error'));
    grid.appendChild(createStatChip('Uncertain (VUS)', summary.vus_residues || 0, 'text-warning'));
    grid.appendChild(createStatChip('Benign Sites', summary.benign_residues || 0, 'text-success'));
    container.appendChild(grid);

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-2 pt-1';

    if (onColorAllVariants) {
        const colorBtn = document.createElement('button');
        colorBtn.type = 'button';
        colorBtn.id = 'variant-color-3d-btn';
        colorBtn.className = 'btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm';
        colorBtn.textContent = 'Color All Variants in 3D';
        colorBtn.addEventListener('click', () => onColorAllVariants('clinical-variants'));
        actions.appendChild(colorBtn);
    }

    const pathogenicResi = variants.highlight_tiers?.pathogenic || [];
    const targetChain = variants.chain || chain;
    if (onHighlightResidues && targetChain && pathogenicResi.length > 0) {
        const focusBtn = document.createElement('button');
        focusBtn.type = 'button';
        focusBtn.id = 'variant-highlight-pathogenic-btn';
        focusBtn.className = 'px-3 py-1 rounded-md border border-error/40 bg-error/10 text-error hover:bg-error/20 font-label-sm text-label-sm transition-colors';
        focusBtn.textContent = `Highlight ${pathogenicResi.length} Pathogenic Hotspot${pathogenicResi.length === 1 ? '' : 's'}`;
        focusBtn.addEventListener('click', () => onHighlightResidues({ [targetChain]: pathogenicResi }));
        actions.appendChild(focusBtn);
    }
    if (actions.childNodes.length > 0) container.appendChild(actions);

    appendDiseaseTags(container, summary.top_diseases);
    appendPathogenicHotspotChips(container, variants.per_residue, targetChain, onHighlightResidues);
}

function appendDiseaseTags(container, topDiseases) {
    if (!topDiseases?.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-wrap items-center gap-1.5 pt-1';
    const label = document.createElement('span');
    label.className = 'font-mono text-[10px] text-muted uppercase mr-1';
    label.textContent = 'Top Associated Conditions:';
    wrap.appendChild(label);
    topDiseases.slice(0, 6).forEach(d => {
        wrap.appendChild(createBadge(`${d.name} (${d.count})`, 'neutral'));
    });
    container.appendChild(wrap);
}

function appendPathogenicHotspotChips(container, perResidue, targetChain, onHighlightResidues) {
    const entries = Object.entries(perResidue || {})
        .filter(([, bucket]) => bucket?.tier === 'pathogenic')
        .sort((a, b) => (b[1].pathogenic_count - a[1].pathogenic_count) || (Number(a[0]) - Number(b[0])))
        .slice(0, 14);
    if (entries.length === 0) return;

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-1.5 pt-1';
    const heading = document.createElement('span');
    heading.className = 'font-mono text-[10px] text-muted uppercase';
    heading.textContent = 'Pathogenic Hotspot Residues (click to zoom in 3D):';
    wrap.appendChild(heading);

    const chips = document.createElement('div');
    chips.className = 'flex flex-wrap gap-1.5';
    entries.forEach(([resiStr, bucket]) => {
        const resi = Number.parseInt(resiStr, 10);
        const topVar = bucket.top_variants?.[0];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'variant-hotspot-chip px-2 py-0.5 rounded border border-error/35 bg-surface-raised hover:border-error font-mono text-[10px] text-primary transition-colors';
        btn.textContent = topVar ? `Res ${resi} (${topVar.label})` : `Res ${resi}`;
        if (topVar?.diseases?.length) {
            btn.title = topVar.diseases.join('; ');
        }
        if (onHighlightResidues && targetChain && Number.isFinite(resi)) {
            btn.addEventListener('click', () => onHighlightResidues({ [targetChain]: [resi] }));
        }
        chips.appendChild(btn);
    });
    wrap.appendChild(chips);
    container.appendChild(wrap);
}

/**
 * Renders the Target Therapeutic & Clinical Trials Landscape inside `AnalyticsTab`.
 */
export function renderClinicalLandscapeInto(container, landscape) {
    container.innerHTML = '';
    if (!landscape?.accession) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = 'No human / UniProt target resolved for clinical drug discovery lookup.';
        container.appendChild(msg);
        return;
    }

    const drugs = landscape.drugs || [];
    const studies = landscape.clinical_trials?.studies || [];
    if (drugs.length === 0 && studies.length === 0) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = `No clinical-stage drugs or registered trials found yet for ${landscape.gene_symbol || landscape.accession}.`;
        container.appendChild(msg);
        return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-3 gap-2';
    grid.appendChild(createStatChip('Target Gene', landscape.gene_symbol || landscape.accession));
    grid.appendChild(createStatChip('Approved Drugs', landscape.approved_count || 0, 'text-success'));
    grid.appendChild(createStatChip('Clinical Candidates', landscape.total_candidates || 0, 'text-accent'));
    container.appendChild(grid);

    if (landscape.lead_fda_label) {
        container.appendChild(buildFdaLabelCard(landscape.lead_fda_label));
    }

    appendDrugCandidatesList(container, drugs);
    appendTrialList(container, landscape.clinical_trials);
}

function appendDrugCandidatesList(container, drugs) {
    if (!drugs.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-1.5 pt-1';

    const heading = document.createElement('span');
    heading.className = 'font-label-sm text-[10px] text-secondary uppercase tracking-wider';
    heading.textContent = 'Open Targets Clinical Candidates';
    wrap.appendChild(heading);

    drugs.slice(0, 8).forEach(drug => {
        const card = document.createElement('div');
        card.className = 'p-2 rounded bg-surface-raised border border-border-subtle flex flex-col gap-1';

        const top = document.createElement('div');
        top.className = 'flex flex-wrap items-center justify-between gap-2';

        const link = document.createElement('a');
        link.href = drug.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'font-label-sm text-label-sm font-semibold text-accent hover:underline';
        link.textContent = drug.name;
        top.appendChild(link);

        const badges = document.createElement('div');
        badges.className = 'flex items-center gap-1';
        badges.appendChild(createBadge(drug.stage, drug.is_approved ? 'success' : 'accent'));
        if (drug.drug_type && drug.drug_type !== 'Unknown') {
            badges.appendChild(createBadge(drug.drug_type, 'neutral'));
        }
        top.appendChild(badges);
        card.appendChild(top);

        if (drug.mechanisms?.length) {
            const moa = document.createElement('span');
            moa.className = 'font-body-sm text-[11px] text-primary';
            moa.textContent = drug.mechanisms.join(' · ');
            card.appendChild(moa);
        }
        if (drug.indications?.length) {
            const ind = document.createElement('span');
            ind.className = 'font-body-sm text-[10px] text-secondary';
            ind.textContent = `Indications: ${drug.indications.join(', ')}`;
            card.appendChild(ind);
        }
        wrap.appendChild(card);
    });
    container.appendChild(wrap);
}

/**
 * Renders the Medicinal Chemistry ADMET & Drug-Likeness Scorecard + FDA Label
 * and ClinicalTrials.gov studies inside `LigandTab`.
 */
export function renderLigandPharmacologyInto(container, pharmacology) {
    container.innerHTML = '';
    const admet = pharmacology?.admet;
    const fda = pharmacology?.openfda_label;
    const studies = pharmacology?.clinical_trials?.studies || [];

    if (!admet && !fda && studies.length === 0) {
        container.classList.add('hidden');
        container.classList.remove('flex');
        return;
    }

    container.classList.remove('hidden');
    container.classList.add('flex');

    if (admet) {
        container.appendChild(buildAdmetScorecard(admet));
    }

    if (fda || studies.length > 0) {
        const details = document.createElement('details');
        details.id = 'ligand-fda-trials-disclosure';
        details.open = Boolean(fda?.has_boxed_warning);
        details.className = 'group pt-2 border-t border-border-subtle';

        const summary = document.createElement('summary');
        summary.className = 'flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden';

        const left = document.createElement('span');
        left.className = 'inline-flex items-center gap-1 font-label-sm text-[11px] text-secondary group-hover:text-primary uppercase tracking-wider';
        const chevron = document.createElement('span');
        chevron.className = 'material-symbols-outlined text-[15px] transition-transform group-open:rotate-90';
        chevron.textContent = 'chevron_right';
        left.appendChild(chevron);
        left.appendChild(document.createTextNode('FDA Drug Label & Clinical Trials'));
        summary.appendChild(left);

        const right = document.createElement('div');
        right.className = 'flex items-center gap-1';
        if (fda?.has_boxed_warning) {
            right.appendChild(createBadge('Boxed Warning', 'error'));
        } else if (fda) {
            right.appendChild(createBadge('FDA Approved', 'success'));
        }
        if (studies.length > 0) {
            right.appendChild(createBadge(`${pharmacology.clinical_trials.total_count || studies.length} Trials`, 'accent'));
        }
        summary.appendChild(right);
        details.appendChild(summary);

        const body = document.createElement('div');
        body.className = 'flex flex-col gap-2 pt-2 pl-4';
        if (fda) body.appendChild(buildFdaLabelCard(fda));
        appendTrialList(body, pharmacology.clinical_trials);
        details.appendChild(body);
        container.appendChild(details);
    }
}

function buildAdmetScorecard(admet) {
    const card = document.createElement('div');
    card.id = 'ligand-admet-scorecard';
    card.className = 'p-3 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-2.5';

    const top = document.createElement('div');
    top.className = 'flex flex-wrap items-center justify-between gap-2';

    const headingWrap = document.createElement('div');
    headingWrap.className = 'flex flex-wrap items-center gap-2';
    const title = document.createElement('span');
    title.className = 'font-label-sm text-[11px] font-semibold text-primary uppercase tracking-wider';
    title.textContent = 'ADMET & Drug-Likeness Scorecard';
    headingWrap.appendChild(title);

    const tooltipHolder = document.createElement('span');
    tooltipHolder.className = 'inline-flex flex-wrap items-center gap-1.5';
    tooltipHolder.innerHTML = `${renderRosettaTooltip('lipinski')}${renderRosettaTooltip('tpsa')}${renderRosettaTooltip('bbb')}`;
    headingWrap.appendChild(tooltipHolder);
    top.appendChild(headingWrap);

    const verdicts = document.createElement('div');
    verdicts.className = 'flex flex-wrap items-center gap-1.5';
    verdicts.appendChild(
        admet.lipinski_passes
            ? createBadge(`Lipinski Pass (${admet.lipinski_violations} viol.)`, 'success')
            : createBadge(`Lipinski Fail (${admet.lipinski_violations} viol.)`, 'warning')
    );
    verdicts.appendChild(
        admet.veber_passes
            ? createBadge('Veber Oral: Pass', 'success')
            : createBadge('Veber Oral: Low', 'warning')
    );
    const bbbTone = admet.bbb_permeability === 'High' ? 'accent' : 'neutral';
    verdicts.appendChild(createBadge(`BBB: ${admet.bbb_permeability}`, bbbTone));
    top.appendChild(verdicts);
    card.appendChild(top);

    const metrics = document.createElement('div');
    metrics.className = 'grid grid-cols-3 sm:grid-cols-6 gap-1.5';
    metrics.appendChild(createStatChip('MW (Da)', admet.molecular_weight ?? '--'));
    metrics.appendChild(createStatChip('XLogP', admet.xlogp ?? '--'));
    metrics.appendChild(createStatChip('TPSA (Å²)', admet.tpsa ?? '--'));
    metrics.appendChild(createStatChip('H-Donors', admet.hbond_donors ?? '--'));
    metrics.appendChild(createStatChip('H-Acceptors', admet.hbond_acceptors ?? '--'));
    metrics.appendChild(createStatChip('Rot. Bonds', admet.rotatable_bonds ?? '--'));
    card.appendChild(metrics);

    return card;
}
