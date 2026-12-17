import { fetchClusters } from '../api';
import { escapeHtml } from '../escapeHtml';

export class ClustersTab {
    rmsdDf = null;
    pdbMetadata = {};
    threshold = 3.0;
    element = null;
    debounceTimer = null;
    onGoToWorkspace = null;

    constructor(props = {}) {
        this.onGoToWorkspace = props.onGoToWorkspace || (() => {});
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-clusters-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Structural Families</span>
                    <h2 class="section-title">Structural clusters</h2>
                </div>
                <div class="section-caption">Structures with RMSD lower than this cutoff are grouped into the same family.</div>
            </header>

            <div class="section-body flex flex-col gap-6">
                <div id="clusters-guidance-banner" class="p-3.5 rounded-lg bg-surface-raised border border-border-subtle flex flex-col gap-1.5 font-body-sm text-body-sm text-secondary leading-relaxed">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="font-label-sm text-label-sm uppercase tracking-wider text-primary">How Structural Clustering Works</span>
                        <span id="clusters-structure-count-badge" class="px-2 py-0.5 rounded bg-surface border border-border-subtle font-mono text-[10px] text-secondary">Cutoff: ${this.threshold.toFixed(2)} Å</span>
                    </div>
                    <p id="clusters-guidance-text">
                        Structures within the chosen RMSD distance cutoff are grouped into the same cluster. Use a tight cutoff (<strong class="font-mono text-primary">&lt; 2.0 Å</strong>) to separate open/closed conformations, or a broader cutoff (<strong class="font-mono text-primary">2.5–4.0 Å</strong>) to group related family members.
                    </p>
                </div>

                <div class="flex flex-col gap-2">
                    <div class="flex items-center justify-between">
                        <span class="font-label-sm text-label-sm text-secondary">RMSD threshold</span>
                        <span id="cluster-threshold-value" class="font-mono text-body-sm text-primary">${this.threshold.toFixed(2)} Å</span>
                    </div>
                    <input id="cluster-threshold-slider" type="range" min="0.1" max="10.0" step="0.1" value="${this.threshold.toFixed(1)}" aria-label="RMSD threshold"
                        class="w-full h-1.5 rounded-md appearance-none bg-surface-raised accent-accent cursor-pointer" />
                </div>

                <div id="clusters-list-container" class="flex flex-col">
                    <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                        <span class="material-symbols-outlined text-[24px] text-muted">bubble_chart</span>
                        <span>Run alignment to identify structural clusters.</span>
                        <button type="button" id="clusters-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                    </div>
                </div>
            </div>
        `;
        this.element = div;
        this.setupEventListeners();
        return div;
    }

    setupEventListeners() {
        this.element.addEventListener('click', (e) => {
            if (e.target && e.target.closest('#clusters-goto-workspace-btn')) {
                this.onGoToWorkspace();
            }
        });

        const slider = this.element.querySelector('#cluster-threshold-slider');
        slider.addEventListener('input', (e) => {
            this.threshold = Number.parseFloat(e.target.value);
            this.element.querySelector('#cluster-threshold-value').innerText = `${this.threshold.toFixed(2)} Å`;
            this.updateGuidanceBanner();

            clearTimeout(this.debounceTimer);
            this.debounceTimer = setTimeout(() => this.loadClusters(), 250);
        });
    }

    updateResults(rmsdDf, pdbMetadata) {
        this.rmsdDf = rmsdDf;
        this.pdbMetadata = pdbMetadata || {};
        this.updateGuidanceBanner();
        this.loadClusters();
    }

    updateGuidanceBanner() {
        if (!this.element) return;
        const badge = this.element.querySelector('#clusters-structure-count-badge');
        const text = this.element.querySelector('#clusters-guidance-text');
        const count = this.rmsdDf?.index?.length || 0;
        if (badge) {
            badge.textContent = count > 0 ? `${count} structures · Cutoff ${this.threshold.toFixed(2)} Å` : `Cutoff: ${this.threshold.toFixed(2)} Å`;
        }
        if (text) {
            if (count === 2) {
                text.innerHTML = `Comparing <strong class="font-mono text-primary">2 structures</strong> will either group them into 1 shared cluster (if RMSD &le; cutoff) or 2 separate clusters. <span class="text-muted">Tip: Add 3 or more structures in Workspace to discover multi-member conformational sub-families.</span>`;
            } else {
                text.innerHTML = `Structures within the chosen RMSD distance cutoff are grouped into the same cluster. Use a tight cutoff (<strong class="font-mono text-primary">&lt; 2.0 Å</strong>) to separate open/closed conformations, or a broader cutoff (<strong class="font-mono text-primary">2.5–4.0 Å</strong>) to group related family members.`;
            }
        }
    }

    async loadClusters() {
        if (!this.element) return;
        const container = this.element.querySelector('#clusters-list-container');

        if (!this.rmsdDf) {
            container.innerHTML = `
                <div class="flex flex-col items-center justify-center py-8 px-4 text-center bg-surface-raised/40 border border-border-subtle rounded-lg gap-2 text-secondary font-body-sm">
                    <span class="material-symbols-outlined text-[24px] text-muted">bubble_chart</span>
                    <span>Run alignment to identify structural clusters.</span>
                    <button type="button" id="clusters-goto-workspace-btn" class="btn-primary py-1 px-3 rounded-md font-label-sm text-label-sm mt-1">Go to Workspace</button>
                </div>
            `;
            return;
        }

        try {
            const data = await fetchClusters(this.rmsdDf, this.threshold);
            this.renderClusters(data.clusters);
        } catch (err) {
            console.error("Failed to compute structural clusters:", err);
            container.innerHTML = `
                <div class="text-center py-8 text-error font-body-sm">
                    Failed to compute structural clusters.
                </div>
            `;
        }
    }

    renderClusters(clusters) {
        const container = this.element.querySelector('#clusters-list-container');

        if (!clusters || clusters.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8 text-secondary font-body-sm">
                    No clusters identified with current settings.
                </div>
            `;
            return;
        }

        container.innerHTML = clusters.map(cluster => {
            const members = Array.isArray(cluster.members) ? cluster.members : [];
            const memberRows = members.map(pid => {
                const safePid = escapeHtml(pid);
                const title = escapeHtml(this.pdbMetadata[pid]?.title || "Unknown Title");
                return `
                    <div class="flex items-center justify-between py-2 border-b border-border-subtle last:border-b-0">
                        <span class="font-mono text-body-sm text-primary">${safePid}</span>
                        <span class="text-body-sm text-secondary truncate ml-2">${title}</span>
                    </div>
                `;
            }).join("");
            const avgRmsd = typeof cluster.avg_rmsd === 'number' ? cluster.avg_rmsd.toFixed(2) : '--';

            return `
                <div class="border-t border-border pt-4 pb-2">
                    <div class="flex items-center justify-between mb-2">
                        <span class="font-body-md text-body-md font-semibold text-primary">
                            Cluster ${escapeHtml(cluster.cluster_id)} <span class="text-secondary font-normal">(${members.length} members)</span>
                        </span>
                        <span class="font-label-sm text-label-sm text-secondary font-mono">
                            Avg RMSD: ${avgRmsd} Å
                        </span>
                    </div>
                    <div class="flex flex-col">
                        ${memberRows}
                    </div>
                </div>
            `;
        }).join("");
    }
}
