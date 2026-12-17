import { fetchStats, fetchHistory, fetchHealth, fetchMemoryStats } from '../api';
import { QUICK_START_EXAMPLES } from '../quickStartExamples';
import { STORY_TOURS } from '../storyTours';
import { getExperienceMode, onExperienceModeChange } from '../utils/experienceMode';
import { escapeHtml } from '../escapeHtml';

const RECENT_RUNS_LIMIT = 5;

export class DashboardTab {
    constructor(props) {
        this.onReloadRun = props.onReloadRun;
        this.onQuickStart = props.onQuickStart;
        this.onStartStoryTour = props.onStartStoryTour || null;
        this.onGoToWorkspace = props.onGoToWorkspace || (() => {});
        this.element = null;
        this._unsubscribeMode = onExperienceModeChange(() => {
            this._syncTelemetryDisclosure();
        });
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-dashboard-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — Mission Control</span>
                    <h2 class="section-title">Dashboard</h2>
                </div>
            </header>

            <div class="section-body flex flex-col gap-8">
                <div class="flex flex-col gap-3">
                    <span class="font-label-md text-label-md text-accent uppercase tracking-wider flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-[16px]">auto_stories</span>
                        Interactive 3D Story Tours
                    </span>
                    <div id="dashboard-story-tours" class="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full"></div>
                </div>

                <div class="flex flex-col gap-3 border-t border-border pt-6">
                    <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Quick start comparisons</span>
                    <div id="dashboard-quick-start" class="flex flex-wrap gap-2"></div>
                </div>

                <div id="dashboard-stats" class="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-border pt-6">
                    <div class="stat-row stat-primary">
                        <span class="stat-key">Total runs</span>
                        <span id="stat-total-runs" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Proteins analyzed</span>
                        <span id="stat-total-proteins" class="stat-value">--</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-key">Cache size</span>
                        <span id="stat-cache-size" class="stat-value">--</span>
                    </div>
                </div>

                <div class="flex flex-col gap-3 border-t border-border pt-6">
                    <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Recent activity</span>
                    <div id="dashboard-recent-runs" class="flex flex-col">
                        <div class="text-center py-8 text-secondary font-body-sm">
                            <span class="animate-spin material-symbols-outlined text-[18px]">sync</span>
                            Loading recent activity...
                        </div>
                    </div>
                </div>

                <details id="dashboard-telemetry-disclosure" class="group rounded-lg bg-surface-raised border border-border-subtle p-4">
                    <summary class="cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden flex items-center justify-between">
                        <span class="font-label-sm text-label-sm uppercase tracking-wider text-accent font-semibold flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[16px]">monitor_heart</span>
                            System &amp; Engine Telemetry
                        </span>
                        <span class="material-symbols-outlined text-[16px] text-secondary transition-transform group-open:rotate-180">expand_more</span>
                    </summary>
                    <div id="dashboard-system-diagnostics" class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-body-sm pt-3 mt-2 border-t border-border-subtle">
                        <div class="flex flex-col gap-0.5">
                            <span class="text-secondary text-[11px] uppercase font-mono">Alignment Engine</span>
                            <span id="dashboard-engine-status" class="font-mono text-primary font-semibold">Checking...</span>
                        </div>
                        <div class="flex flex-col gap-0.5">
                            <span class="text-secondary text-[11px] uppercase font-mono">Process Memory</span>
                            <span id="dashboard-memory-status" class="font-mono text-primary font-semibold">-- MB</span>
                        </div>
                        <div class="flex flex-col gap-0.5">
                            <span class="text-secondary text-[11px] uppercase font-mono">Hardware Acceleration</span>
                            <span id="dashboard-webgl-status" class="font-mono text-secondary font-semibold">Checking...</span>
                        </div>
                    </div>
                </details>
            </div>
        `;
        this.element = div;
        this.renderStoryTours();
        this.renderQuickStart();
        this._updateWebglStatus();
        this._syncTelemetryDisclosure();
        void this.loadDashboardData();
        return div;
    }

    _updateWebglStatus() {
        const el = this.element?.querySelector('#dashboard-webgl-status');
        if (!el) return;
        let hasWebGL;
        try {
            const canvas = document.createElement('canvas');
            hasWebGL = Boolean(
                canvas.getContext?.('webgl2') ||
                canvas.getContext?.('webgl') ||
                canvas.getContext?.('experimental-webgl')
            );
        } catch {
            hasWebGL = false;
        }
        el.textContent = hasWebGL ? 'WebGL Active' : 'Unavailable / Disabled';
        el.className = hasWebGL ? 'font-mono text-success font-semibold' : 'font-mono text-warning font-semibold';
    }

    _syncTelemetryDisclosure() {
        const disc = this.element?.querySelector('#dashboard-telemetry-disclosure');
        if (!disc) return;
        const mode = getExperienceMode();
        disc.open = mode === 'researcher';
        disc.classList.toggle('hidden', mode === 'explorer');
    }

    renderStoryTours() {
        const container = this.element?.querySelector('#dashboard-story-tours');
        if (!container) return;
        container.innerHTML = '';
        STORY_TOURS.forEach(tour => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = "story-tour-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1.5 shadow-sm";
            btn.innerHTML = `
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${escapeHtml(tour.icon)}</span>
                        ${escapeHtml(tour.title)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-muted text-accent">${escapeHtml(tour.tag)}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${escapeHtml(tour.summary)}</span>
                <span class="font-mono text-[11px] text-muted mt-0.5">PDB ${escapeHtml(tour.pdbId)} &middot; ${tour.chapters.length} Guided 3D Chapters</span>
            `;
            btn.addEventListener('click', () => {
                if (this.onStartStoryTour) {
                    this.onStartStoryTour(tour);
                } else {
                    this.onQuickStart([tour.pdbId]);
                }
            });
            container.appendChild(btn);
        });
    }

    renderQuickStart() {
        const container = this.element.querySelector('#dashboard-quick-start');
        container.innerHTML = "";
        container.className = "grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full";
        QUICK_START_EXAMPLES.forEach(ex => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = "quick-start-btn group text-left p-3.5 rounded-lg bg-surface border border-border-subtle hover:border-accent hover:bg-surface-raised transition-all duration-150 flex flex-col gap-1.5 shadow-sm";
            btn.innerHTML = `
                <div class="flex items-center justify-between w-full">
                    <span class="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-primary group-hover:text-accent transition-colors">
                        <span class="material-symbols-outlined text-[18px] text-accent">${escapeHtml(ex.icon || 'science')}</span>
                        ${escapeHtml(ex.label)}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono tracking-wide bg-surface-raised border border-border-subtle text-secondary">${escapeHtml(ex.tag || 'Demo')}</span>
                </div>
                <span class="font-body-sm text-body-sm text-secondary line-clamp-2">${escapeHtml(ex.description || '')}</span>
                <span class="font-mono text-[11px] text-muted mt-1 flex items-center gap-1">
                    <span class="material-symbols-outlined text-[13px]">dataset</span>
                    ${escapeHtml(ex.pdbIds.join(' + '))}
                </span>
            `;
            btn.addEventListener('click', () => this.onQuickStart(ex.pdbIds));
            container.appendChild(btn);
        });
    }

    async loadDashboardData() {
        if (!this.element) return;
        await Promise.all([
            this._loadEngineHealth(),
            this._loadMemoryCard(),
            this._loadStatsCards(),
            this._loadRecentActivity(),
        ]);
    }

    async _loadEngineHealth() {
        const engineEl = this.element?.querySelector('#dashboard-engine-status');
        if (!engineEl) return;
        try {
            const health = await fetchHealth();
            if (health.mustang_installed) {
                const via = health.mustang_backend === 'wsl' ? 'WSL' : 'Native';
                engineEl.textContent = `Mustang (${via})`;
                engineEl.className = 'font-mono text-success font-semibold';
            } else {
                engineEl.textContent = 'Mustang Unavailable';
                engineEl.className = 'font-mono text-warning font-semibold';
            }
        } catch {
            engineEl.textContent = 'Offline / Unreachable';
            engineEl.className = 'font-mono text-error font-semibold';
        }
    }

    async _loadMemoryCard() {
        const memEl = this.element?.querySelector('#dashboard-memory-status');
        if (!memEl) return;
        try {
            const mem = await fetchMemoryStats();
            if (mem.ram_mb) {
                memEl.textContent = `${mem.ram_mb.toFixed(1)} MB`;
            }
        } catch {
            // ignore
        }
    }

    async _loadStatsCards() {
        try {
            const stats = await fetchStats();
            this.element.querySelector('#stat-total-runs').textContent = stats.total_runs ?? 0;
            this.element.querySelector('#stat-total-proteins').textContent = stats.total_proteins_analyzed ?? 0;
            this.element.querySelector('#stat-cache-size').textContent = `${stats.cache_size_mb ?? 0} MB`;
        } catch (err) {
            console.error("Failed to load dashboard stats:", err);
        }
    }

    async _loadRecentActivity() {
        const recentContainer = this.element.querySelector('#dashboard-recent-runs');
        try {
            const data = await fetchHistory(RECENT_RUNS_LIMIT, 0);
            const runs = data.runs || [];

            if (runs.length === 0) {
                recentContainer.innerHTML = "";
                const empty = document.createElement('div');
                empty.className = "flex flex-col items-center gap-2 py-8 text-center text-secondary font-body-sm";
                const text = document.createElement('span');
                text.textContent = "No past alignment sessions yet - head to the Workspace tab to add structures and run one.";
                empty.appendChild(text);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = "font-label-sm text-label-sm text-accent hover:underline";
                btn.textContent = 'Go to Workspace';
                btn.addEventListener('click', () => this.onGoToWorkspace());
                empty.appendChild(btn);
                recentContainer.appendChild(empty);
                return;
            }

            recentContainer.innerHTML = "";
            runs.forEach(run => {
                let pids;
                try {
                    pids = typeof run.pdb_ids === 'string' ? JSON.parse(run.pdb_ids) : run.pdb_ids;
                } catch {
                    pids = [run.pdb_ids];
                }

                const runType = run.metadata?.run_type || 'compare';
                const runTypeLabel = runType === 'discover' ? 'Discover' : 'Compare';

                const row = document.createElement('div');
                row.className = "flex justify-between items-center py-3 border-b border-border-subtle hover:bg-surface-raised transition-colors cursor-pointer group px-2 -mx-2 rounded-md";
                // Static shell only (no interpolated values) - every actual
                // dynamic value is assigned via textContent below, which
                // can't be parsed as markup regardless of its content, so
                // there's no injection sink here at all (stronger than
                // escaping into an innerHTML template).
                row.innerHTML = `
                    <div class="flex items-center gap-4">
                        <span class="px-1.5 py-0.5 rounded-md bg-surface border border-border-subtle font-mono text-[10px] text-secondary uppercase" data-field="type"></span>
                        <span class="font-body-sm font-bold text-primary group-hover:text-accent font-mono" data-field="id"></span>
                        <div class="flex gap-1" data-field="pids"></div>
                    </div>
                    <span class="font-label-sm text-[10px] text-secondary" data-field="timestamp"></span>
                `;
                row.querySelector('[data-field="type"]').textContent = runTypeLabel;
                row.querySelector('[data-field="id"]').textContent = run.id;
                row.querySelector('[data-field="timestamp"]').textContent = run.timestamp;

                const pidsContainer = row.querySelector('[data-field="pids"]');
                pids.forEach(pid => {
                    const badge = document.createElement('span');
                    badge.className = "px-1.5 py-0.5 rounded-md bg-surface-raised border border-border-subtle font-mono text-[10px] text-secondary";
                    badge.textContent = pid;
                    pidsContainer.appendChild(badge);
                });

                row.addEventListener('click', () => this.onReloadRun(run));
                recentContainer.appendChild(row);
            });
        } catch (err) {
            console.error("Failed to load recent activity:", err);
            recentContainer.innerHTML = `
                <div class="text-center py-8 text-error font-body-sm">
                    Failed to retrieve recent activity.
                </div>
            `;
        }
    }
}
