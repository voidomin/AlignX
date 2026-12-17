import { fetchComparisonRuns, fetchComparison } from '../api';
import { escapeHtml } from '../escapeHtml';

export class ComparisonTab {
    currentRunId = null;
    pastRuns = [];
    targetRunId = null;
    element = null;
    onGoToWorkspace = null;
    isSharedView = false;
    _updateToken = 0;
    _isComparing = false;

    constructor(props = {}) {
        this.onGoToWorkspace = props.onGoToWorkspace || (() => {});
        this.isSharedView = Boolean(props.isSharedView);
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-comparison-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Batch Comparison</span>
                    <h2 class="section-title">Compare against a past run</h2>
                </div>
                <div class="section-caption">See how structural relationships shifted between this run and a prior one.</div>
            </header>

            <div class="section-body flex flex-col gap-8">
                <div id="comparison-controls" class="flex flex-col gap-2">
                    <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                        <span class="material-symbols-outlined text-[24px] text-muted">compare_arrows</span>
                        <span>Run an alignment to enable comparison.</span>
                        <button type="button" id="comparison-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                    </div>
                </div>

                <div id="comparison-results-container" class="flex flex-col gap-8"></div>
            </div>
        `;
        this.element = div;
        this.element.addEventListener('click', (e) => {
            if (e.target?.closest('#comparison-goto-workspace-btn')) {
                this.onGoToWorkspace();
            }
        });
        return div;
    }

    async updateResults(runId) {
        const token = ++this._updateToken;
        this.currentRunId = runId;
        this.targetRunId = null;
        if (this.element) {
            this.element.querySelector('#comparison-results-container').innerHTML = "";
        }

        if (!runId) {
            this.renderControls();
            return;
        }

        if (this.element) {
            const controls = this.element.querySelector('#comparison-controls');
            if (controls) {
                controls.innerHTML = `
                    <div class="text-center py-6 text-secondary font-body-sm">
                        <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                        Loading past runs…
                    </div>
                `;
            }
        }

        try {
            const data = await fetchComparisonRuns(runId);
            if (token !== this._updateToken) return;
            this.pastRuns = data.runs || [];
        } catch (err) {
            if (token !== this._updateToken) return;
            console.error("Failed to load comparison run list:", err);
            this.pastRuns = [];
        }
        this.renderControls();
    }

    renderControls() {
        if (!this.element) return;
        const controls = this.element.querySelector('#comparison-controls');

        if (!this.currentRunId) {
            controls.innerHTML = `
                <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                    <span class="material-symbols-outlined text-[24px] text-muted">compare_arrows</span>
                    <span>Run an alignment to enable comparison.</span>
                    <button type="button" id="comparison-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                </div>
            `;
            return;
        }

        if (this.pastRuns.length === 0) {
            controls.innerHTML = `
                <div class="text-center py-4 text-secondary font-body-sm">
                    No other past runs found for comparison.
                </div>
            `;
            return;
        }

        controls.innerHTML = `
            <select id="comparison-target-select" aria-label="Past run to compare against" class="w-full bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary font-mono"></select>
            <button id="btn-run-comparison" class="btn-primary w-full py-2 px-3 rounded-md font-label-md text-label-md">
                Run Comparative Analysis
            </button>
        `;

        const select = controls.querySelector('#comparison-target-select');
        this.pastRuns.forEach(r => {
            const proteinsLabel = Array.isArray(r.proteins) && r.proteins.length > 0
                ? r.proteins.join(', ')
                : `${r.proteins?.length || 0} structures`;
            const opt = document.createElement('option');
            opt.value = r.id;
            opt.textContent = `${proteinsLabel} — ${r.timestamp} (${r.id.slice(0, 12)})`;
            select.appendChild(opt);
        });

        this.targetRunId = this.pastRuns[0].id;
        controls.querySelector('#comparison-target-select').addEventListener('change', (e) => {
            this.targetRunId = e.target.value;
        });
        controls.querySelector('#btn-run-comparison').addEventListener('click', () => this.runComparison());
    }

    async runComparison() {
        if (!this.currentRunId || !this.targetRunId || this._isComparing) return;
        const btn = this.element?.querySelector('#btn-run-comparison');
        const resultsContainer = this.element.querySelector('#comparison-results-container');
        this._isComparing = true;
        if (btn) btn.disabled = true;
        resultsContainer.innerHTML = `
            <div class="text-center py-8 text-secondary font-body-sm">
                <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                Calculating differences...
            </div>
        `;

        try {
            const data = await fetchComparison(this.currentRunId, this.targetRunId);
            this.renderComparisonResults(data);
        } catch (err) {
            console.error("Batch comparison failed:", err);
            resultsContainer.innerHTML = `
                <div class="text-center py-8 text-error font-body-sm">
                    ${escapeHtml(err.message || "No overlapping proteins found between these runs.")}
                </div>
            `;
        } finally {
            this._isComparing = false;
            if (btn) btn.disabled = false;
        }
    }

    renderComparisonResults(data) {
        const resultsContainer = this.element.querySelector('#comparison-results-container');

        resultsContainer.innerHTML = `
            <div>
                <div class="flex items-baseline justify-between mb-3">
                    <span class="font-body-md text-body-md font-semibold text-primary">RMSD difference matrix (ΔRMSD)</span>
                    <span class="font-body-sm text-body-sm text-secondary">Positive = current run diverges more than the target.</span>
                </div>
                <div id="comparison-diff-heatmap" class="w-full h-[280px]"></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div class="stat-row stat-primary">
                    <span class="stat-key">Mean RMSD shift</span>
                    <span class="stat-value ${data.mean_rmsd_shift >= 0 ? 'text-error' : 'text-success'}">${data.mean_rmsd_shift >= 0 ? '+' : ''}${data.mean_rmsd_shift.toFixed(3)} Å</span>
                </div>
                <div class="stat-row">
                    <span class="stat-key">Current mean</span>
                    <span class="stat-value">${data.current_mean_rmsd.toFixed(3)} Å</span>
                </div>
                <div class="stat-row">
                    <span class="stat-key">Target mean</span>
                    <span class="stat-value">${data.target_mean_rmsd.toFixed(3)} Å</span>
                </div>
            </div>
        `;

        const heatmapDiv = resultsContainer.querySelector('#comparison-diff-heatmap');
        const diff = data.diff;
        if (typeof Plotly !== 'undefined') {
            const trace = {
                z: diff.data,
                x: diff.columns,
                y: diff.index,
                type: 'heatmap',
                colorscale: 'RdBu',
                reversescale: true,
                zmid: 0,
            };
            const layout = {
                height: 280,
                margin: { l: 60, r: 20, t: 10, b: 40 },
                paper_bgcolor: 'rgba(0,0,0,0)',
                plot_bgcolor: 'rgba(0,0,0,0)',
                font: { family: "Inter, sans-serif", size: 10, color: "#A79E8E" }
            };
            Plotly.newPlot(heatmapDiv, [trace], layout, { responsive: true, displayModeBar: false });
        }

        if (diff.data.every(row => row.every(v => v === 0))) {
            const notice = document.createElement('div');
            notice.className = "text-center py-2 text-success font-body-sm";
            notice.innerText = "Perfect Consensus: overlapping proteins are structurally identical in both runs.";
            resultsContainer.appendChild(notice);
        }
    }
}
