function makeBadge(text, tone = 'neutral') {
    const span = document.createElement('span');
    const tones = {
        accent: 'bg-accent-muted text-accent border-accent/30',
        success: 'bg-success/15 text-success border-success/30',
        warning: 'bg-warning/15 text-warning border-warning/30',
        neutral: 'bg-surface-raised text-secondary border-border-subtle',
    };
    span.className = `px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${tones[tone] || tones.neutral}`;
    span.textContent = text;
    return span;
}

function copyTextSafe(text, buttonEl, copiedLabel = 'Copied .bib') {
    if (!text) return;
    const original = buttonEl.textContent;
    const finish = () => {
        buttonEl.textContent = copiedLabel;
        setTimeout(() => {
            buttonEl.textContent = original;
        }, 1400);
    };
    if (navigator?.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).then(finish).catch(finish);
    } else {
        finish();
    }
}

/**
 * Renders quantitative baseline mRNA expression (median TPM across 54 adult
 * tissues from GTEx Portal API V2) as a clean horizontal bar visual.
 */
export function renderGtexExpressionInto(container, expression) {
    container.innerHTML = '';
    const tissues = expression?.top_tissues || [];
    if (!expression?.gencode_id || tissues.length === 0) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = expression?.gene_symbol
            ? `No GTEx v10 adult tissue mRNA baseline found for ${expression.gene_symbol}.`
            : 'No human gene symbol resolved for GTEx 54-tissue expression profiling.';
        container.appendChild(msg);
        return;
    }

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-center justify-between gap-2';
    const title = document.createElement('span');
    title.className = 'font-mono text-[11px] text-primary font-semibold';
    title.textContent = `${expression.gene_symbol} (${expression.gencode_id}) · Top ${tissues.length} of ${expression.tissue_count} GTEx Tissues`;
    header.appendChild(title);
    header.appendChild(makeBadge('Median TPM (GTEx v10)', 'accent'));
    container.appendChild(header);

    const maxTpm = Math.max(...tissues.map(t => Number(t.median_tpm) || 0), 0.01);
    const list = document.createElement('div');
    list.className = 'flex flex-col gap-1.5 pt-1';

    tissues.forEach(item => {
        const row = document.createElement('div');
        row.className = 'flex items-center gap-2';

        const name = document.createElement('span');
        name.className = 'font-body-sm text-[11px] text-primary w-44 sm:w-52 truncate shrink-0';
        name.title = item.tissue_name;
        name.textContent = item.tissue_name;

        const barTrack = document.createElement('div');
        barTrack.className = 'flex-1 h-2 rounded-full bg-surface-raised border border-border-subtle overflow-hidden';
        const barFill = document.createElement('div');
        barFill.className = 'h-full rounded-full bg-accent';
        const pct = Math.max(2, Math.round(((Number(item.median_tpm) || 0) / maxTpm) * 100));
        barFill.style.width = `${pct}%`;
        barTrack.appendChild(barFill);

        const val = document.createElement('span');
        val.className = 'font-mono text-[10px] text-secondary w-16 text-right shrink-0';
        val.textContent = `${Number(item.median_tpm).toFixed(1)} TPM`;

        row.appendChild(name);
        row.appendChild(barTrack);
        row.appendChild(val);
        list.appendChild(row);
    });

    container.appendChild(list);

    const attr = document.createElement('span');
    attr.className = 'font-mono text-[10px] text-muted pt-1';
    attr.textContent = 'Source: GTEx Portal API V2 (https://gtexportal.org/) — adult non-diseased baseline mRNA.';
    container.appendChild(attr);
}

/**
 * Renders Europe PMC landmark & recent open-access / preprint articles with
 * per-paper and batch BibTeX (`.bib`) copy buttons.
 */
export function renderLiteratureInto(container, literature) {
    container.innerHTML = '';
    const articles = literature?.articles || [];
    if (articles.length === 0) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = 'No matching scientific articles or preprints found in Europe PMC.';
        container.appendChild(msg);
        return;
    }

    const topBar = document.createElement('div');
    topBar.className = 'flex flex-wrap items-center justify-between gap-2';

    const countText = document.createElement('span');
    countText.className = 'font-mono text-[11px] text-secondary';
    const total = literature.total_count || articles.length;
    countText.textContent = `Showing ${articles.length} curated papers (${total.toLocaleString('en-US')} total in Europe PMC)`;
    topBar.appendChild(countText);

    const copyAllBtn = document.createElement('button');
    copyAllBtn.type = 'button';
    copyAllBtn.id = 'literature-copy-all-bib-btn';
    copyAllBtn.className = 'px-2.5 py-0.5 rounded border border-border-subtle bg-surface-raised hover:border-accent font-mono text-[10px] text-accent transition-colors';
    copyAllBtn.textContent = 'Copy All (.bib)';
    const allBib = articles.map(a => a.bibtex).filter(Boolean).join('\n\n');
    copyAllBtn.addEventListener('click', () => copyTextSafe(allBib, copyAllBtn, 'Copied All .bib'));
    topBar.appendChild(copyAllBtn);
    container.appendChild(topBar);

    const list = document.createElement('div');
    list.className = 'flex flex-col gap-2 pt-1';
    articles.forEach(art => list.appendChild(buildArticleCard(art)));
    container.appendChild(list);
}

function buildArticleCard(art) {
    const card = document.createElement('div');
    card.className = 'p-2.5 rounded-md bg-surface-raised border border-border-subtle flex flex-col gap-1';

    const top = document.createElement('div');
    top.className = 'flex items-start justify-between gap-2';

    const link = document.createElement('a');
    link.href = art.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'font-label-sm text-label-sm font-semibold text-primary hover:text-accent transition-colors leading-snug';
    link.textContent = art.title;
    top.appendChild(link);

    if (art.bibtex) {
        const bibBtn = document.createElement('button');
        bibBtn.type = 'button';
        bibBtn.className = 'literature-copy-bib-btn px-2 py-0.5 rounded border border-border-subtle bg-surface hover:border-accent font-mono text-[10px] text-secondary hover:text-primary shrink-0 transition-colors';
        bibBtn.textContent = '.bib';
        bibBtn.title = 'Copy BibTeX citation';
        bibBtn.addEventListener('click', () => copyTextSafe(art.bibtex, bibBtn, 'Copied'));
        top.appendChild(bibBtn);
    }
    card.appendChild(top);

    const meta = document.createElement('span');
    meta.className = 'font-body-sm text-[11px] text-secondary truncate';
    const yearSuffix = art.year ? ` (${art.year})` : '';
    meta.textContent = `${art.authors} · ${art.journal}${yearSuffix}`;
    card.appendChild(meta);

    const badges = document.createElement('div');
    badges.className = 'flex flex-wrap items-center gap-1 pt-0.5';
    if (art.is_preprint) {
        badges.appendChild(makeBadge('Preprint', 'warning'));
    } else if (art.is_open_access) {
        badges.appendChild(makeBadge('Open Access', 'success'));
    }
    if (art.cited_by_count > 0) {
        badges.appendChild(makeBadge(`Cited by ${art.cited_by_count.toLocaleString('en-US')}`, 'accent'));
    }
    if (art.pmid) {
        badges.appendChild(makeBadge(`PMID ${art.pmid}`, 'neutral'));
    }
    card.appendChild(badges);
    return card;
}

/**
 * Renders RCSB 3D Structural Motif Search (`strucmotif`) results with direct
 * `3D` preview and `+ Add` workspace buttons.
 */
export function renderStrucmotifMatchesInto(container, result, { onPreviewHit, onAddHit } = {}) {
    container.innerHTML = '';
    const matches = result?.matches || [];
    if (matches.length === 0) {
        const msg = document.createElement('span');
        msg.className = 'font-body-sm text-secondary';
        msg.textContent = 'No convergent PDB entries matched this 3D residue sidechain constellation within the RMSD cutoff.';
        container.appendChild(msg);
        return;
    }

    const summary = document.createElement('span');
    summary.className = 'font-mono text-[11px] text-secondary';
    const total = result.total_count || matches.length;
    summary.textContent = `Found ${total.toLocaleString('en-US')} assemblies sharing 3D motif (${result.pdb_id} ${result.chain}: ${result.residues.join(', ')})`;
    container.appendChild(summary);

    const list = document.createElement('div');
    list.className = 'flex flex-col gap-1.5 pt-1';

    matches.forEach(hit => {
        const row = document.createElement('div');
        row.className = 'p-2 rounded bg-surface-raised border border-border-subtle flex items-center justify-between gap-2';

        const info = document.createElement('div');
        info.className = 'flex flex-col min-w-0';

        const head = document.createElement('div');
        head.className = 'flex items-center gap-1.5 flex-wrap';
        const code = document.createElement('span');
        code.className = 'font-mono text-[11px] font-bold text-accent';
        code.textContent = hit.pdb_id;
        head.appendChild(code);
        head.appendChild(makeBadge(`Geometry ${(hit.score * 100).toFixed(0)}%`, 'success'));
        if (hit.resolution) {
            head.appendChild(makeBadge(`${hit.resolution} Å`, 'neutral'));
        }
        info.appendChild(head);

        const title = document.createElement('span');
        title.className = 'font-body-sm text-[11px] text-secondary truncate';
        title.title = hit.title;
        title.textContent = hit.title;
        info.appendChild(title);
        row.appendChild(info);

        const actions = document.createElement('div');
        actions.className = 'flex items-center gap-1 shrink-0';
        if (onPreviewHit) {
            const pBtn = document.createElement('button');
            pBtn.type = 'button';
            pBtn.className = 'strucmotif-preview-btn px-2 py-0.5 rounded border border-border-subtle bg-surface hover:border-accent font-mono text-[10px] text-secondary hover:text-primary transition-colors';
            pBtn.textContent = '3D';
            pBtn.addEventListener('click', () => onPreviewHit(hit.pdb_id, null));
            actions.appendChild(pBtn);
        }
        if (onAddHit) {
            const aBtn = document.createElement('button');
            aBtn.type = 'button';
            aBtn.className = 'strucmotif-add-btn px-2 py-0.5 rounded border border-border-subtle bg-surface hover:border-accent font-mono text-[10px] text-accent transition-colors';
            aBtn.textContent = '+ Add';
            aBtn.addEventListener('click', () => {
                aBtn.disabled = true;
                aBtn.textContent = 'Added';
                onAddHit(hit.pdb_id, null);
            });
            actions.appendChild(aBtn);
        }
        row.appendChild(actions);
        list.appendChild(row);
    });

    container.appendChild(list);
}
