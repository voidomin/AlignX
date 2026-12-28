import { fetchHistory, getShareLink, deleteRun, clearAllHistory, updateRunNotes, updateRunPinned, fetchRunsTrend } from '../api';
import { escapeHtml } from '../escapeHtml';
import { showToast, showConfirmDialog } from '../utils/toast';

const PAGE_SIZE = 20;

export class HistoryPanel {
    constructor(props = {}) {
        this.onReloadRun = props.onReloadRun;
        this.onGoToWorkspace = props.onGoToWorkspace || null;
        this.isSharedView = Boolean(props.isSharedView);
        this.element = null;
        this.runsList = [];
        this.filterQuery = '';
        this.total = 0;
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-history-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Table — Session History</span>
                    <h2 class="section-title">Past runs</h2>
                </div>
                ${this.isSharedView ? '<span class="font-label-sm text-label-sm text-muted">Shared View (Read-only)</span>' : '<button id="history-clear-all-btn" class="font-label-sm text-label-sm text-secondary hover:text-error transition-colors underline decoration-dotted">Clear All History</button>'}
            </header>

            <div class="section-body flex flex-col gap-6">
                <div class="flex flex-col gap-1">
                    <input id="history-search-input" type="search" placeholder="Filter loaded runs by PDB ID, tag, note, or mode (compare / discover)…" aria-label="Filter loaded past runs" class="w-full bg-surface-raised border border-border rounded-md px-3 py-1.5 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" />
                    <span id="history-filter-status" class="hidden font-mono text-[10px] text-muted"></span>
                </div>
                <div id="history-runs-list" class="flex flex-col">
                    <div class="text-center py-12 text-secondary font-body-sm">
                        <span class="animate-spin material-symbols-outlined text-[24px] mb-2">sync</span>
                        Loading run logs...
                    </div>
                </div>

                <details id="history-trend-disclosure" class="group border border-border rounded-lg p-4 bg-surface">
                    <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <span class="flex items-center gap-1.5 font-label-md text-label-md text-secondary group-hover:text-primary uppercase tracking-wider">
                            <span class="material-symbols-outlined text-[16px] transition-transform group-open:rotate-90">chevron_right</span>
                            RMSD trend across runs
                        </span>
                        <span class="font-mono text-[11px] text-muted">Compare multi-run trajectory</span>
                    </summary>
                    <div class="flex flex-col gap-2 pt-3 pl-5">
                        <span class="font-body-sm text-body-sm text-secondary">Pick 2 or more past runs (Ctrl/Cmd-click for multiple) to see how their structural similarity has shifted over time.</span>
                        <div class="flex gap-2 items-center">
                            <select id="trend-run-select" multiple size="4" aria-label="Past runs to compare RMSD trend across (select 2 or more)" class="flex-1 bg-surface-raised border border-border-subtle rounded-md px-2 py-1 font-body-sm text-body-sm font-mono"></select>
                            <button id="trend-load-btn" class="btn-secondary px-3 py-1.5 rounded-md font-label-md text-label-md self-start">Show trend</button>
                        </div>
                        <div id="trend-plotly" class="w-full min-h-[36px]">
                            <div class="flex items-center justify-center py-2 text-secondary font-body-sm">
                                Select runs above and click "Show trend".
                            </div>
                        </div>
                    </div>
                </details>
            </div>
        `;
        this.element = div;
        this.element.querySelector('#history-clear-all-btn')?.addEventListener('click', () => this.clearAll());
        this.element.querySelector('#trend-load-btn').addEventListener('click', () => this.loadTrend());
        this.element.querySelector('#history-trend-disclosure')?.addEventListener('toggle', (e) => {
            if (!e.currentTarget.open || typeof Plotly === 'undefined') return;
            const plotDiv = this.element?.querySelector('#trend-plotly');
            if (plotDiv?.data) Plotly.Plots.resize(plotDiv);
        });
        this.element.querySelector('#history-search-input')?.addEventListener('input', (e) => {
            this.filterQuery = e.target.value.trim().toLowerCase();
            this._applySearchFilter();
        });
        this.element.addEventListener('click', (e) => {
            if (e.target?.closest('#history-goto-workspace-btn') && this.onGoToWorkspace) {
                this.onGoToWorkspace();
            }
        });
        this.loadHistoryData();
        return div;
    }

    async clearAll() {
        if (this.isSharedView || this.runsList.length === 0) return;
        const confirmed = await showConfirmDialog({
            title: 'Clear Run History',
            message: 'Clear all past alignment runs from history? This cannot be undone.',
            confirmLabel: 'Clear All',
            danger: true,
        });
        if (!confirmed) return;

        try {
            await clearAllHistory();
            this.runsList = [];
            this.total = 0;
            this._syncClearButtonState();
            this.populateTrendSelect();
            const container = this.element.querySelector('#history-runs-list');
            container.innerHTML = this._emptyStateHTML();
            showToast('Run history cleared.', 'success');
        } catch (err) {
            console.error("Failed to clear history:", err);
            showToast(err.message || "Failed to clear history.", 'error');
        }
    }

    _emptyStateHTML(customText = 'No past alignment sessions found.') {
        return `
            <div class="flex flex-col items-center justify-center py-10 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                <span class="material-symbols-outlined text-[24px] text-muted">history</span>
                <span>${escapeHtml(customText)}</span>
                ${this.onGoToWorkspace ? `<button type="button" id="history-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>` : ''}
            </div>
        `;
    }

    _syncClearButtonState() {
        const btn = this.element?.querySelector('#history-clear-all-btn');
        if (!btn) return;
        const empty = this.runsList.length === 0;
        btn.disabled = empty;
        btn.classList.toggle('opacity-40', empty);
        btn.classList.toggle('cursor-not-allowed', empty);
    }

    _applySearchFilter() {
        if (!this.element) return;
        const container = this.element.querySelector('#history-runs-list');
        const filterStatus = this.element.querySelector('#history-filter-status');
        container.innerHTML = '';
        if (this.runsList.length === 0) {
            filterStatus?.classList.add('hidden');
            container.innerHTML = this._emptyStateHTML();
            return;
        }
        const q = this.filterQuery;
        const filtered = !q
            ? this.runsList
            : this.runsList.filter(run => {
                const hay = JSON.stringify([
                    run.id,
                    run.pdb_ids,
                    run.timestamp,
                    run.notes,
                    run.tags,
                    run.metadata?.notes,
                    run.metadata?.tags,
                    run.metadata?.run_type || 'compare',
                ]).toLowerCase();
                return hay.includes(q);
            });
        if (filterStatus) {
            if (q && this.total > this.runsList.length) {
                filterStatus.textContent = `Showing ${filtered.length} matching runs from ${this.runsList.length} loaded (${this.total} total — Load More to search older runs).`;
                filterStatus.classList.remove('hidden');
            } else {
                filterStatus.classList.add('hidden');
            }
        }
        if (filtered.length === 0) {
            container.innerHTML = this._emptyStateHTML('No past runs match your filter among loaded runs.');
            return;
        }
        this.renderRuns(filtered);
        if (!q) this.renderLoadMoreControl();
    }

    async loadHistoryData() {
        const container = this.element.querySelector('#history-runs-list');
        try {
            const data = await fetchHistory(PAGE_SIZE, 0);
            this.runsList = data.runs || [];
            this.total = data.total || this.runsList.length;
            this._syncClearButtonState();

            container.innerHTML = "";
            if (this.runsList.length === 0) {
                container.innerHTML = this._emptyStateHTML();
                return;
            }

            this.renderRuns(this.runsList);
            this.renderLoadMoreControl();
            this.populateTrendSelect();
        } catch (err) {
            console.error("Failed to load history data:", err);
            container.innerHTML = `
                <div class="text-center py-12 text-error font-body-sm">
                    Failed to retrieve session history log.
                </div>
            `;
        }
    }

    renderRuns(runs) {
        const container = this.element.querySelector('#history-runs-list');
        runs.forEach(run => {
            const div = document.createElement('div');
            div.className = "flex flex-col gap-2 py-3 border-b border-border-subtle hover:bg-surface-raised transition-colors cursor-pointer group px-2 -mx-2 rounded-md";

            let pids;
            try {
                pids = typeof run.pdb_ids === 'string' ? JSON.parse(run.pdb_ids) : run.pdb_ids;
            } catch {
                pids = [run.pdb_ids];
            }

            // Format timestamp
            let displayTime = run.timestamp;
            try {
                const dt = new Date(run.timestamp);
                if (!Number.isNaN(dt.getTime())) {
                    displayTime = dt.toLocaleString();
                }
            } catch {
                // Malformed timestamp - keep the raw value already assigned above.
            }

            const runType = run.metadata?.run_type || 'compare';
            const runTypeLabel = runType === 'discover' ? 'Discover' : 'Compare';

            // Static shell only (no interpolated values) - every dynamic
            // value is assigned via textContent below, which can't be
            // parsed as markup regardless of content, so there's no
            // injection sink here at all (stronger than escaping into an
            // innerHTML template).
            div.innerHTML = `
                <div class="flex justify-between items-center">
                    <div class="flex items-center gap-3 flex-wrap">
                        <span class="px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase" data-field="type"></span>
                        <span class="hidden px-1.5 py-0.5 rounded-md bg-accent-muted border border-accent/30 font-mono text-[10px] text-accent uppercase" data-field="pinned-badge">Pinned</span>
                        <span class="font-body-sm font-bold text-primary group-hover:text-accent font-mono" data-field="id"></span>
                        <div class="flex gap-1" data-field="pids"></div>
                    </div>
                    <div class="flex items-center gap-3 flex-wrap">
                        <span class="text-[10px] font-medium capitalize" data-field="status"></span>
                        <span class="font-label-sm text-[10px] text-secondary" data-field="time"></span>
                        ${this.isSharedView ? '' : '<button class="pin-run-btn font-label-sm text-label-sm text-secondary hover:text-accent transition-colors underline decoration-dotted"></button>'}
                        ${this.isSharedView ? '' : '<button class="notes-toggle-btn font-label-sm text-label-sm text-secondary hover:text-accent transition-colors underline decoration-dotted">Notes &amp; tags</button>'}
                        <button class="share-run-btn font-label-sm text-label-sm text-secondary hover:text-accent transition-colors underline decoration-dotted">Share</button>
                        ${this.isSharedView ? '' : '<button class="delete-run-btn font-label-sm text-label-sm text-secondary hover:text-error transition-colors underline decoration-dotted">Delete</button>'}
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5" data-field="tags-display"></div>
                <div class="hidden flex-col gap-2 pt-1" data-field="notes-editor">
                    <textarea class="notes-input w-full bg-surface border border-border rounded-md px-2 py-1.5 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent" rows="2" placeholder="Add a note about this run..." aria-label="Note about this run"></textarea>
                    <input type="text" class="tags-input w-full bg-surface border border-border rounded-md px-2 py-1.5 font-body-sm text-body-sm text-primary focus:outline-none focus:border-accent font-mono" placeholder="Comma-separated tags, e.g. kinase, review" aria-label="Tags for this run" />
                    <div class="flex gap-2">
                        <button class="notes-save-btn btn-secondary px-3 py-1 rounded-md font-label-sm text-label-sm">Save</button>
                        <button class="notes-cancel-btn px-3 py-1 rounded-md font-label-sm text-label-sm text-secondary hover:text-primary">Cancel</button>
                    </div>
                </div>
            `;

            div.querySelector('[data-field="type"]').textContent = runTypeLabel;
            div.querySelector('[data-field="id"]').textContent = run.id;
            const pinnedBadge = div.querySelector('[data-field="pinned-badge"]');
            pinnedBadge?.classList.toggle('hidden', !run.pinned);
            const pinBtn = div.querySelector('.pin-run-btn');
            if (pinBtn) {
                pinBtn.textContent = run.pinned ? 'Unpin' : 'Pin';
                pinBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    void this._togglePin(run);
                });
            }
            const statusEl = div.querySelector('[data-field="status"]');
            const status = run.status || "success";
            statusEl.textContent = status;
            statusEl.classList.add(status === "success" ? "text-success" : "text-error");
            div.querySelector('[data-field="time"]').textContent = displayTime;

            const pidsContainer = div.querySelector('[data-field="pids"]');
            pids.forEach(pid => {
                const badge = document.createElement('span');
                badge.className = "px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary";
                badge.textContent = pid;
                pidsContainer.appendChild(badge);
            });

            this.renderTagsDisplay(div, run);

            div.addEventListener('click', () => {
                this.onReloadRun(run);
            });

            const notesToggleBtn = div.querySelector('.notes-toggle-btn');
            const notesEditor = div.querySelector('[data-field="notes-editor"]');
            const notesInput = div.querySelector('.notes-input');
            const tagsInput = div.querySelector('.tags-input');
            notesEditor?.addEventListener('click', (e) => e.stopPropagation());
            notesToggleBtn?.addEventListener('click', (e) => {
                e.stopPropagation();
                notesInput.value = run.metadata?.notes || '';
                tagsInput.value = (run.metadata?.tags || []).join(', ');
                notesEditor.classList.remove('hidden');
                notesEditor.classList.add('flex');
            });

            div.querySelector('.notes-cancel-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                notesEditor.classList.add('hidden');
                notesEditor.classList.remove('flex');
            });

            div.querySelector('.notes-save-btn')?.addEventListener('click', async (e) => {
                e.stopPropagation();
                const notes = notesInput.value.trim();
                const tags = tagsInput.value.split(',').map(t => t.trim()).filter(Boolean);
                try {
                    await updateRunNotes(run.id, { notes, tags });
                    run.metadata = { ...run.metadata, notes, tags };
                    this.renderTagsDisplay(div, run);
                    notesEditor.classList.add('hidden');
                    notesEditor.classList.remove('flex');
                    showToast('Notes saved.', 'success');
                } catch (err) {
                    console.error("Failed to save run notes:", err);
                    showToast(err.message || "Failed to save notes.", 'error');
                }
            });

            const shareBtn = div.querySelector('.share-run-btn');
            shareBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                try {
                    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
                    await navigator.clipboard.writeText(getShareLink(run.id));
                    const original = shareBtn.innerText;
                    shareBtn.innerText = 'Copied!';
                    setTimeout(() => { shareBtn.innerText = original; }, 1500);
                } catch {
                    showToast('Could not copy share link to clipboard.', 'error');
                }
            });

            const deleteBtn = div.querySelector('.delete-run-btn');
            deleteBtn?.addEventListener('click', async (e) => {
                e.stopPropagation();
                const confirmed = await showConfirmDialog({
                    title: 'Delete Run',
                    message: `Delete run ${run.id}? This cannot be undone.`,
                    confirmLabel: 'Delete',
                    danger: true,
                });
                if (!confirmed) return;

                try {
                    await deleteRun(run.id);
                    this.runsList = this.runsList.filter(r => r.id !== run.id);
                    this.total = Math.max(0, this.total - 1);
                    this._syncClearButtonState();
                    this.populateTrendSelect();
                    div.remove();
                    if (this.runsList.length === 0) {
                        container.innerHTML = this._emptyStateHTML();
                    } else {
                        this.renderLoadMoreControl();
                    }
                    showToast('Run deleted.', 'success');
                } catch (err) {
                    console.error("Failed to delete run:", err);
                    showToast(err.message || "Failed to delete run.", 'error');
                }
            });

            container.appendChild(div);
        });
    }

    async _togglePin(run) {
        const nextPinned = !run.pinned;
        try {
            await updateRunPinned(run.id, nextPinned);
            run.pinned = nextPinned;
            this.runsList.sort((a, b) => {
                const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
                if (pinDiff !== 0) return pinDiff;
                return String(b.timestamp || '').localeCompare(String(a.timestamp || ''));
            });
            this._applySearchFilter();
            showToast(nextPinned ? 'Run pinned to top.' : 'Run unpinned.', 'info');
        } catch (err) {
            console.error('Failed to toggle run pin:', err);
            showToast(err.message || 'Failed to update pin status.', 'error');
        }
    }

    // Renders the tag badges + note preview under one run's row - called
    // both on initial render and after a successful notes-editor save, so
    // the display reflects the just-saved values without a full reload.
    renderTagsDisplay(div, run) {
        const container = div.querySelector('[data-field="tags-display"]');
        container.innerHTML = "";

        const tags = run.metadata?.tags || [];
        tags.forEach(tag => {
            const badge = document.createElement('span');
            badge.className = "px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle text-secondary font-mono text-[10px]";
            badge.textContent = tag;
            container.appendChild(badge);
        });

        if (run.metadata?.notes) {
            const note = document.createElement('span');
            note.className = "font-body-sm text-[11px] text-secondary italic";
            note.textContent = run.metadata.notes;
            container.appendChild(note);
        }
    }

    renderLoadMoreControl() {
        const container = this.element.querySelector('#history-runs-list');
        const existing = this.element.querySelector('#history-load-more-btn');
        if (existing) existing.remove();

        if (this.runsList.length >= this.total) return;

        const btn = document.createElement('button');
        btn.id = 'history-load-more-btn';
        btn.className = "w-full py-3 text-secondary hover:text-primary font-label-md text-label-md transition-colors shrink-0";
        btn.innerText = `Load More (${this.runsList.length}/${this.total})`;
        btn.addEventListener('click', () => this.loadMore());
        container.appendChild(btn);
    }

    async loadMore() {
        try {
            const data = await fetchHistory(PAGE_SIZE, this.runsList.length);
            const newRuns = data.runs || [];
            this.total = data.total || this.total;
            this.runsList = this.runsList.concat(newRuns);
            this.renderRuns(newRuns);
            this.renderLoadMoreControl();
            this.populateTrendSelect();
        } catch (err) {
            console.error("Failed to load more history:", err);
        }
    }

    // Independent of the main runs list's click-to-reload row behavior -
    // a separate multi-select avoids overloading each row's click handler
    // with a second, conflicting meaning ("select for trend" vs "reload
    // this run").
    populateTrendSelect() {
        const select = this.element.querySelector('#trend-run-select');
        if (!select) return;
        const previouslySelected = new Set(
            [...select.selectedOptions].map(o => o.value)
        );
        select.innerHTML = "";
        this.runsList.forEach(run => {
            let pids;
            try {
                pids = typeof run.pdb_ids === 'string' ? JSON.parse(run.pdb_ids) : run.pdb_ids;
            } catch {
                pids = [run.pdb_ids];
            }
            const pidLabel = Array.isArray(pids) && pids.length > 0 ? pids.join(', ') : run.id;
            const opt = document.createElement('option');
            opt.value = run.id;
            opt.textContent = `${pidLabel} — ${run.timestamp} (${run.id})`;
            opt.selected = previouslySelected.has(run.id);
            select.appendChild(opt);
        });
    }

    async loadTrend() {
        const select = this.element.querySelector('#trend-run-select');
        const div = this.element.querySelector('#trend-plotly');
        const runIds = [...select.selectedOptions].map(o => o.value);

        if (runIds.length < 2) {
            div.className = "w-full min-h-[36px]";
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">Select at least 2 runs to compare a trend.</div>`;
            return;
        }

        div.className = "w-full min-h-[36px]";
        div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">Loading trend&hellip;</div>`;
        try {
            const data = await fetchRunsTrend(runIds);
            this.renderTrendChart(data.trend || []);
        } catch (err) {
            console.error("Failed to load run trend:", err);
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">Failed to load run trend.</div>`;
        }
    }

    renderTrendChart(trend) {
        const div = this.element.querySelector('#trend-plotly');
        if (!div) return;

        if (trend.length === 0) {
            div.className = "w-full min-h-[36px]";
            div.innerHTML = `<div class="flex items-center justify-center py-2 text-secondary font-body-sm">None of the selected runs have a usable RMSD matrix.</div>`;
            return;
        }

        div.className = "w-full h-[220px]";
        div.innerHTML = "";
        const x = trend.map(t => t.timestamp);
        const traces = [
            {
                x, y: trend.map(t => t.mean_rmsd), name: 'Mean RMSD',
                type: 'scatter', mode: 'lines+markers', line: { color: '#C9A063' },
            },
            {
                x, y: trend.map(t => t.max_rmsd), name: 'Max RMSD',
                type: 'scatter', mode: 'lines+markers', line: { color: '#8B5CF6' },
            },
        ];
        const layout = {
            height: 220,
            margin: { l: 40, r: 10, t: 10, b: 60 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" },
            legend: { orientation: 'h', y: -0.3 },
            xaxis: { tickangle: -30 },
        };
        if (typeof Plotly !== 'undefined') {
            Plotly.newPlot(div, traces, layout, { responsive: true, displayModeBar: false });
        }
    }
}
