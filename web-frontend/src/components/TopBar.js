import { fetchMemoryStats, triggerClearMemory, fetchHealth } from '../api';
import { wireArrowKeyNavigation } from '../utils/tabKeyboardNav';
import { showDesktopModal } from './DesktopModal';
import { showGlossaryModal } from '../utils/rosettaStone';
import { showShortcutsModal } from './ShortcutsModal';
import { EXPERIENCE_MODES, getExperienceMode, setExperienceMode, onExperienceModeChange } from '../utils/experienceMode';

// Grouped into two sections so the nav communicates structure instead of
// 9 flat, equal-weight peers: Workspace (the one merged add-structures/
// analyze tab, replacing the old Overview+Discover split), Results (only
// meaningful once a structural alignment has actually run), Manage
// (history, settings, and the past-run diffing tool - this group used to
// be named "Workspace" too, before the merged tab took that name).
// "Compare" was renamed to "Diff Runs" here because it collided with a
// different meaning of "Compare" used elsewhere (the alignment workflow is
// informally called a "Compare run" in docs/guides/GETTING_STARTED.md) -
// this tab specifically diffs the current run against a past one. A flat
// array (group per entry) rather than nested {label, tabs: [...]} groups -
// the render loop below inserts a divider whenever `group` changes.
const TABS = [
    { key: 'workspace', label: 'Workspace', group: 'Workspace', stageLabel: '1. Setup' },
    { key: 'ligands', label: 'Ligands', group: 'Results', stageLabel: '2. Results' },
    { key: 'sequence', label: 'Sequence', group: 'Results' },
    { key: 'analytics', label: 'Analytics', group: 'Results' },
    { key: 'clusters', label: 'Clusters', group: 'Results' },
    { key: 'comparison', label: 'Diff Runs', group: 'Manage', stageLabel: '3. Manage' },
    { key: 'history', label: 'History', group: 'Manage' },
    { key: 'dashboard', label: 'Dashboard', group: 'Manage' },
    { key: 'settings', label: 'Settings', group: 'Manage' },
];

const RESULTS_TAB_KEYS = new Set(TABS.filter(t => t.group === 'Results').map(t => t.key));

export class TopBar {
    constructor(props) {
        this.onTabChange = props.onTabChange;
        this.onExportData = props.onExportData;
        this.onNewWorkspace = props.onNewWorkspace;
        this.activeTab = 'workspace';
        this.hasActiveRun = false;
        this.element = null;
        this.memoryInterval = null;
        this._unsubscribeMode = onExperienceModeChange(() => {
            this._updateExperiencePickerUI();
        });
    }

    render() {
        const header = document.createElement('header');
        header.className = "sticky top-0 z-50 bg-surface border-b border-border shrink-0";
        header.innerHTML = `
            <div class="max-w-[1600px] mx-auto px-4 lg:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-4">
                <div class="flex items-center gap-2.5 shrink-0">
                    <svg class="w-6 h-6 shrink-0" viewBox="0 0 64 64" fill="none" aria-label="StructScope logo" role="img">
                        <rect width="64" height="64" rx="14" fill="#1E1813" stroke="#2C2620" stroke-width="2"/>
                        <line x1="32" y1="9" x2="32" y2="14" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <line x1="32" y1="50" x2="32" y2="55" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <line x1="9" y1="32" x2="14" y2="32" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <line x1="50" y1="32" x2="55" y2="32" stroke="#EDE7DC" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.5"/>
                        <circle cx="32" cy="32" r="9.5" fill="none" stroke="#EDE7DC" stroke-width="1.2" stroke-opacity="0.35" stroke-dasharray="2.5 2"/>
                        <path d="M 48 16 C 41 21, 37 27, 32 32 C 27 37, 23 43, 16 48" stroke="#F59E0B" stroke-width="4.5" stroke-linecap="round"/>
                        <path d="M 16 16 C 23 21, 27 27, 32 32 C 37 37, 41 43, 48 48" stroke="#E2846A" stroke-width="4.5" stroke-linecap="round"/>
                        <circle cx="16" cy="16" r="3.5" fill="#E2846A"/>
                        <circle cx="48" cy="48" r="3.5" fill="#E2846A"/>
                        <circle cx="48" cy="16" r="3.5" fill="#F59E0B"/>
                        <circle cx="16" cy="48" r="3.5" fill="#F59E0B"/>
                        <circle cx="32" cy="32" r="5" fill="#1E1813" stroke="#EDE7DC" stroke-width="2"/>
                        <circle cx="32" cy="32" r="2.5" fill="#E2846A"/>
                    </svg>
                    <span class="font-headline-md text-headline-md font-bold text-primary">StructScope</span>
                </div>

                <div id="topbar-tabs-wrapper" class="flex items-center w-full lg:w-auto lg:flex-1 min-w-0">
                    <button id="topbar-scroll-left" class="hidden shrink-0 w-8 h-8 items-center justify-center rounded-md bg-surface border border-border-subtle text-secondary hover:text-primary transition-colors mr-1" title="Scroll tabs left" aria-label="Scroll tabs left">
                        <span class="material-symbols-outlined text-[16px]">chevron_left</span>
                    </button>
                    <nav id="topbar-tabs" role="tablist" class="flex items-center gap-1 min-w-0 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        ${TABS.map((t, i) => `
                            ${i > 0 && t.group !== TABS[i - 1].group ? '<div class="w-px h-5 bg-border-subtle mx-1.5 shrink-0" aria-hidden="true"></div>' : ''}
                            ${t.group === 'Results' && t.key === 'ligands' ? '<span id="topbar-results-dot" class="hidden 2xl:hidden w-1.5 h-1.5 rounded-full bg-accent shrink-0 mr-0.5" title="Active alignment results ready" aria-hidden="true"></span>' : ''}
                            ${t.stageLabel ? `<span data-group-label="${t.group}" class="hidden 2xl:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted select-none whitespace-nowrap" aria-hidden="true">${t.stageLabel}</span>` : ''}
                            <button data-tab="${t.key}" role="tab" class="tab-trigger px-2.5 py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors" aria-selected="${t.key === 'workspace'}" tabindex="${t.key === 'workspace' ? '0' : '-1'}">${t.label}</button>
                        `).join('')}
                    </nav>
                    <button id="topbar-scroll-right" class="hidden shrink-0 w-8 h-8 items-center justify-center rounded-md bg-surface border border-border-subtle text-secondary hover:text-primary transition-colors ml-1" title="Scroll tabs right" aria-label="Scroll tabs right">
                        <span class="material-symbols-outlined text-[16px]">chevron_right</span>
                    </button>
                </div>

                <div class="flex items-center flex-wrap lg:flex-nowrap gap-1.5 shrink-0 font-mono text-label-sm">
                    <details id="topbar-experience-picker" class="relative group">
                        <summary class="btn-secondary px-2 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden" title="Switch Experience Lens (Ages 8+ Explorer, Student Lab, or PhD Researcher)">
                            <span id="topbar-experience-icon" class="material-symbols-outlined text-[15px] text-accent">school</span>
                            <span id="topbar-experience-label">Student</span>
                            <span class="material-symbols-outlined text-[14px] text-secondary transition-transform group-open:rotate-180">expand_more</span>
                        </summary>
                        <div class="absolute left-0 lg:left-auto lg:right-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] p-2 rounded-lg bg-surface border border-border shadow-xl z-50 flex flex-col gap-1 font-body-sm">
                            <span class="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-secondary">Experience Lens</span>
                            ${EXPERIENCE_MODES.map(m => `
                                <button type="button" data-exp-mode="${m.key}" class="topbar-exp-option text-left p-2 rounded-md hover:bg-surface-raised transition-colors flex flex-col gap-0.5">
                                    <span class="flex items-center justify-between font-label-md text-label-md text-primary font-semibold">
                                        <span class="inline-flex items-center gap-1.5">
                                            <span class="material-symbols-outlined text-[15px] text-accent">${m.icon}</span>
                                            ${m.label}
                                        </span>
                                        <span class="font-mono text-[10px] text-muted">${m.audience}</span>
                                    </span>
                                    <span class="text-[11px] text-secondary leading-snug">${m.summary}</span>
                                </button>
                            `).join('')}
                        </div>
                    </details>
                    <button id="topbar-glossary-btn" class="btn-secondary px-2 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-1" title="Open Student Lab Guide &amp; Rosetta Stone Metric Glossary" aria-label="Student Lab Guide and Metric Glossary">
                        <span class="material-symbols-outlined text-[15px] text-accent">school</span>
                        <span class="hidden 2xl:inline">Lab Guide</span>
                    </button>
                    <button id="topbar-shortcuts-btn" class="btn-secondary px-2 py-1.5 rounded-md font-label-sm text-label-sm inline-flex items-center gap-0.5" title="Keyboard Shortcuts (?)" aria-label="Keyboard Shortcuts">
                        <span class="material-symbols-outlined text-[15px] text-secondary">keyboard</span>
                        <span class="font-mono text-[11px] text-muted">?</span>
                    </button>
                    <button id="topbar-new-ws-btn" class="btn-secondary px-2.5 py-1.5 rounded-md font-label-sm text-label-sm">New Workspace</button>
                    <button id="topbar-export-btn" class="btn-secondary px-2.5 py-1.5 rounded-md font-label-sm text-label-sm">Export</button>
                    <details id="topbar-system-disclosure" class="relative group">
                        <summary class="flex items-center gap-1.5 px-2 py-1.5 rounded-md bg-surface-raised border border-border-subtle text-[11px] text-secondary hover:text-primary cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden" title="Engine health, memory diagnostics &amp; desktop edition">
                            <span id="topbar-health-dot" class="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true"></span>
                            <span class="hidden xl:inline">System</span>
                            <span class="material-symbols-outlined text-[14px] transition-transform group-open:rotate-180">expand_more</span>
                        </summary>
                        <div class="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] p-3 rounded-lg bg-surface border border-border shadow-xl z-50 flex flex-col gap-2.5 text-[11px]">
                            <div class="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                                <span id="topbar-health-status" class="text-secondary truncate">Alignment engine: Checking...</span>
                            </div>
                            <div class="flex items-center justify-between flex-wrap lg:flex-nowrap gap-2 pb-2 border-b border-border-subtle">
                                <span class="text-secondary">Server RAM: <strong id="topbar-ram-text" class="text-primary font-mono">--</strong></span>
                                <button id="topbar-free-ram-btn" class="text-accent hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-accent" title="Runs garbage collection on the shared server process">Free up memory</button>
                            </div>
                            <button id="topbar-download-desktop-btn" class="btn-secondary w-full px-2.5 py-1.5 rounded-md font-label-sm text-label-sm flex items-center justify-center gap-1.5" title="Download Desktop Edition for unlimited large files &amp; private local compute">
                                <span class="material-symbols-outlined text-[15px] text-accent">desktop_windows</span>
                                <span>Desktop App</span>
                            </button>
                        </div>
                    </details>
                </div>
            </div>
        `;

        this.element = header;
        this.updateTabStyles();
        this._updateExperiencePickerUI();
        this.setupEventListeners();
        this.setupTabScrollAffordance();
        this.startMemoryTracking();
        return header;
    }

    _updateExperiencePickerUI() {
        if (!this.element) return;
        const current = getExperienceMode();
        const activeMeta = EXPERIENCE_MODES.find(m => m.key === current) || EXPERIENCE_MODES[1];
        const iconEl = this.element.querySelector('#topbar-experience-icon');
        const labelEl = this.element.querySelector('#topbar-experience-label');
        if (iconEl) iconEl.textContent = activeMeta.icon;
        if (labelEl) labelEl.textContent = activeMeta.label;
        this.element.querySelectorAll('.topbar-exp-option').forEach(btn => {
            const isSel = btn.dataset.expMode === current;
            btn.classList.toggle('bg-surface-raised', isSel);
            btn.classList.toggle('border', isSel);
            btn.classList.toggle('border-accent/40', isSel);
        });
    }

    // The tab strip has always scrolled horizontally when it doesn't fit
    // (overflow-x-auto), but with no visible affordance - at 10 tabs a
    // real content width can clip the last few with nothing telling the
    // user there's more to see. These two buttons only appear when there's
    // actually somewhere to scroll (checked via scrollLeft/scrollWidth),
    // and the active tab auto-scrolls into view on every switch so
    // switching to an off-screen tab never leaves the active state hidden.
    setupTabScrollAffordance() {
        const nav = this.element.querySelector('#topbar-tabs');
        const leftBtn = this.element.querySelector('#topbar-scroll-left');
        const rightBtn = this.element.querySelector('#topbar-scroll-right');
        const SCROLL_STEP = 150;

        const updateArrows = () => {
            const canScrollLeft = nav.scrollLeft > 2;
            const canScrollRight = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2;
            leftBtn.classList.toggle('hidden', !canScrollLeft);
            leftBtn.classList.toggle('flex', canScrollLeft);
            rightBtn.classList.toggle('hidden', !canScrollRight);
            rightBtn.classList.toggle('flex', canScrollRight);
        };

        leftBtn.addEventListener('click', () => nav.scrollBy({ left: -SCROLL_STEP, behavior: 'smooth' }));
        rightBtn.addEventListener('click', () => nav.scrollBy({ left: SCROLL_STEP, behavior: 'smooth' }));
        nav.addEventListener('scroll', updateArrows);
        window.addEventListener('resize', updateArrows);
        if (typeof ResizeObserver !== 'undefined') {
            this._tabResizeObserver = new ResizeObserver(updateArrows);
            this._tabResizeObserver.observe(nav);
        }
        document.fonts?.ready?.then(updateArrows).catch(() => {});

        this._updateScrollArrows = updateArrows;
        requestAnimationFrame(updateArrows);
    }

    setupEventListeners() {
        this.element.querySelectorAll('.tab-trigger').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                this.switchTab(tab);
                this.onTabChange(tab);
            });
        });

        wireArrowKeyNavigation(this.element.querySelector('#topbar-tabs'), '.tab-trigger', (btn) => {
            const tab = btn.dataset.tab;
            this.switchTab(tab);
            this.onTabChange(tab);
        });

        this.element.querySelector('#topbar-export-btn').addEventListener('click', () => this.onExportData());
        this.element.querySelector('#topbar-new-ws-btn').addEventListener('click', () => this.onNewWorkspace());
        this.element.querySelector('#topbar-glossary-btn')?.addEventListener('click', () => showGlossaryModal());
        this.element.querySelector('#topbar-shortcuts-btn')?.addEventListener('click', () => showShortcutsModal());
        this.element.querySelectorAll('.topbar-exp-option').forEach(btn => {
            btn.addEventListener('click', () => {
                setExperienceMode(btn.dataset.expMode);
                const picker = this.element.querySelector('#topbar-experience-picker');
                if (picker) picker.open = false;
            });
        });
        const desktopBtn = this.element.querySelector('#topbar-download-desktop-btn');
        if (desktopBtn) {
            desktopBtn.addEventListener('click', () => showDesktopModal());
        }

        const freeBtn = this.element.querySelector('#topbar-free-ram-btn');
        freeBtn.addEventListener('click', async () => {
            freeBtn.innerText = "Clearing...";
            freeBtn.disabled = true;
            try {
                const data = await triggerClearMemory();
                this.updateMemoryDisplay(data.ram_mb);
            } catch (err) {
                console.error("Free memory failed:", err);
            } finally {
                freeBtn.innerText = "Free up memory";
                freeBtn.disabled = false;
            }
        });

        this._wireDropdownDismiss();
    }

    _wireDropdownDismiss() {
        const pickers = Array.from(this.element.querySelectorAll('details'));
        pickers.forEach((picker) => {
            picker.addEventListener('toggle', () => {
                if (!picker.open) return;
                pickers.forEach((other) => {
                    if (other !== picker) other.open = false;
                });
            });
        });
        this._onDocClickClose = (e) => {
            if (!this.element) return;
            pickers.forEach((picker) => {
                if (picker.open && !picker.contains(e.target)) picker.open = false;
            });
        };
        this._onDocKeyClose = (e) => {
            if (e.key !== 'Escape' || !this.element) return;
            pickers.forEach((picker) => { picker.open = false; });
        };
        document.addEventListener('click', this._onDocClickClose);
        document.addEventListener('keydown', this._onDocKeyClose);
    }

    switchTab(tab) {
        this.activeTab = tab;
        this.updateTabStyles();
    }

    setRunActive(isActive) {
        this.hasActiveRun = Boolean(isActive);
        if (this.element) {
            this.updateTabStyles();
        }
    }

    updateTabStyles() {
        this.element.querySelectorAll('.tab-trigger').forEach(btn => {
            const isActive = btn.dataset.tab === this.activeTab;
            const isResultsPending = !this.hasActiveRun && RESULTS_TAB_KEYS.has(btn.dataset.tab);
            const stateClass = isActive
                ? 'bg-accent-muted text-accent'
                : `text-secondary hover:text-primary${isResultsPending ? ' opacity-75' : ''}`;
            btn.className = `tab-trigger px-2.5 py-1.5 rounded-md font-label-md text-label-md whitespace-nowrap transition-colors ${stateClass}`;
            btn.setAttribute('aria-selected', String(isActive));
            btn.tabIndex = isActive ? 0 : -1;
            if (isResultsPending && !isActive) {
                btn.title = 'Run an alignment in Workspace first to populate results';
            } else {
                btn.removeAttribute('title');
            }
            if (isActive) {
                btn.scrollIntoView?.({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
            }
        });

        const resultsLabel = this.element.querySelector('[data-group-label="Results"]');
        if (resultsLabel) {
            resultsLabel.innerHTML = this.hasActiveRun
                ? '2. Results <span class="w-1.5 h-1.5 rounded-full bg-accent inline-block" aria-hidden="true"></span>'
                : '2. Results';
        }
        const resultsDot = this.element.querySelector('#topbar-results-dot');
        if (resultsDot) {
            resultsDot.classList.toggle('hidden', !this.hasActiveRun);
            resultsDot.classList.toggle('2xl:hidden', true);
        }

        // Scrolling into view may change what's scrollable in either
        // direction - refresh the arrow affordance once the scroll settles.
        if (this._updateScrollArrows) {
            requestAnimationFrame(this._updateScrollArrows);
        }
    }

    startMemoryTracking() {
        const update = async () => {
            try {
                const data = await fetchMemoryStats();
                this.updateMemoryDisplay(data.ram_mb);
            } catch (err) {
                console.warn("Top bar memory update failed:", err);
            }

            try {
                const health = await fetchHealth();
                const healthEl = this.element.querySelector('#topbar-health-status');
                const healthDot = this.element.querySelector('#topbar-health-dot');
                if (healthEl && health) {
                    if (health.mustang_installed) {
                        const msg = health.mustang_message || '';
                        const mode = msg.toLowerCase().includes("wsl") ? "WSL" : "Native";
                        healthEl.innerText = "Alignment engine: Ready";
                        healthEl.title = `Runs via Mustang, in ${mode} mode`;
                        healthEl.className = "text-success truncate max-w-[180px]";
                        if (healthDot) healthDot.className = "w-1.5 h-1.5 rounded-full bg-success shrink-0";
                    } else {
                        healthEl.innerText = "Alignment engine: Offline";
                        healthEl.title = "Mustang could not be found on the server";
                        healthEl.className = "text-error truncate max-w-[180px]";
                        if (healthDot) healthDot.className = "w-1.5 h-1.5 rounded-full bg-error shrink-0";
                    }
                }
            } catch (err) {
                console.warn("Top bar health update failed:", err);
                const healthEl = this.element.querySelector('#topbar-health-status');
                const healthDot = this.element.querySelector('#topbar-health-dot');
                if (healthEl) {
                    healthEl.innerText = "Alignment engine: Disconnected";
                    healthEl.title = "Could not reach the backend server";
                    healthEl.className = "text-error truncate max-w-[180px]";
                }
                if (healthDot) healthDot.className = "w-1.5 h-1.5 rounded-full bg-error shrink-0";
            }
        };

        // Delay the first poll rather than firing immediately on page load,
        // so it doesn't compete with the initial chain-metadata fetch for
        // the default structures over the browser's limited per-host
        // connection pool. Poll less aggressively thereafter (20s, was 10s)
        // to reduce ongoing background request volume.
        this.initialPollTimeout = setTimeout(() => { void update(); }, 3000);
        this.memoryInterval = setInterval(() => { void update(); }, 20000);
    }

    updateMemoryDisplay(ramMb) {
        const text = this.element.querySelector('#topbar-ram-text');
        if (text) {
            text.innerText = `${ramMb} MB`;
        }
    }

    destroy() {
        if (this._updateScrollArrows) {
            window.removeEventListener('resize', this._updateScrollArrows);
        }
        this._tabResizeObserver?.disconnect();
        if (this._onDocClickClose) {
            document.removeEventListener('click', this._onDocClickClose);
        }
        if (this._onDocKeyClose) {
            document.removeEventListener('keydown', this._onDocKeyClose);
        }
        this._unsubscribeMode?.();
        clearTimeout(this.initialPollTimeout);
        clearInterval(this.memoryInterval);
    }
}
