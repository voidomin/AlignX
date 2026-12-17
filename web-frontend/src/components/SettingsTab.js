import { fetchSettings, saveSettings, resetSettings } from '../api';

const MUSTANG_BACKENDS = [
    { value: 'auto', label: 'Auto-detect (Recommended)' },
    { value: 'native', label: 'Native' },
    { value: 'wsl', label: 'WSL (Windows Subsystem for Linux)' },
];
const VIEWER_STYLES = ['cartoon', 'stick', 'sphere', 'line'];
const COLORMAPS = [
    { value: 'viridis', label: 'Viridis (Default)' },
    { value: 'plasma', label: 'Plasma' },
    { value: 'inferno', label: 'Inferno' },
    { value: 'magma', label: 'Magma' },
    { value: 'cividis', label: 'Cividis' },
    { value: 'RdBu_r', label: 'Red-Blue (Divergent)' },
    { value: 'RdYlBu_r', label: 'Sunset / RdYlBu' },
    { value: 'Spectral_r', label: 'Spectral' },
];

export class SettingsTab {
    element = null;
    settings = null;
    isSharedView = false;
    _isSubmitting = false;

    constructor(props = {}) {
        this.onSettingsUpdated = props.onSettingsUpdated || null;
        this.isSharedView = Boolean(props.isSharedView);
    }

    render() {
        const div = document.createElement('div');
        div.className = "editorial-section";
        div.id = "tab-settings-container";

        div.innerHTML = `
            <header class="section-head">
                <div>
                    <span class="eyebrow">Fig. — System Configuration</span>
                    <h2 class="section-title">Settings</h2>
                </div>
                <div class="section-caption border-l-2 border-tertiary text-tertiary pl-3">Changes affect every user of this deployment, and take effect on the next alignment/download - not any run already in progress.</div>
            </header>

            <div class="section-body flex flex-col gap-8">
                <div id="settings-loading" class="text-center py-8 text-secondary font-body-sm flex flex-col items-center gap-3">
                    <span><span class="animate-spin material-symbols-outlined text-[18px] align-middle">sync</span> Loading settings...</span>
                </div>
                <div id="settings-form" class="hidden flex-col gap-8">
                    ${this.isSharedView ? '<div class="p-3 rounded-lg bg-surface-raised border border-border-subtle font-body-sm text-secondary">Shared session view — server configuration cannot be modified from a shared link.</div>' : ''}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-8">
                        <div class="flex flex-col gap-4">
                            <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Mustang execution</span>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Execution backend</span>
                                <select id="setting-mustang-backend" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary">
                                    ${MUSTANG_BACKENDS.map(b => `<option value="${b.value}">${b.label}</option>`).join('')}
                                </select>
                            </label>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Execution timeout (seconds)</span>
                                <input id="setting-mustang-timeout" type="number" min="60" max="3600" step="60" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary" />
                            </label>
                        </div>

                        <div class="flex flex-col gap-4">
                            <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Limits &amp; performance</span>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Max proteins per run</span>
                                <input id="setting-max-proteins" type="number" min="2" max="100" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary" />
                            </label>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Max PDB file size (MB)</span>
                                <input id="setting-max-file-size" type="number" min="10" max="2000" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm font-mono text-primary" />
                                <span class="font-body-sm text-[11px] text-muted">Cloud free-tier (512 MB RAM) recommended ceiling: &le; 25 MB (~200k atoms). Local Docker/Desktop handles 200+ MB mmCIF assemblies.</span>
                            </label>
                        </div>
                    </div>

                    <div class="flex flex-col gap-4 border-t border-border pt-6">
                        <span class="font-label-md text-label-md text-secondary uppercase tracking-wider">Visualization</span>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Heatmap colormap</span>
                                <select id="setting-heatmap-colormap" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary">
                                    ${COLORMAPS.map(c => `<option value="${c.value}">${c.label}</option>`).join('')}
                                </select>
                            </label>
                            <label class="flex flex-col gap-1">
                                <span class="font-label-sm text-label-sm text-secondary uppercase">Default 3D style</span>
                                <select id="setting-viewer-style" class="bg-surface-raised border border-border rounded-md px-3 py-2 font-body-sm text-primary">
                                    ${VIEWER_STYLES.map(s => `<option value="${s}">${s}</option>`).join('')}
                                </select>
                            </label>
                        </div>
                    </div>

                    <div id="settings-feedback" class="font-body-sm"></div>

                    <div class="flex gap-3 border-t border-border pt-6">
                        <button id="settings-save-btn" class="btn-primary py-2 px-4 rounded-md font-label-md text-label-md disabled:opacity-50 disabled:cursor-not-allowed" ${this.isSharedView ? 'disabled' : ''}>Save Changes</button>
                        <button id="settings-reset-btn" class="btn-secondary py-2 px-4 rounded-md font-label-md text-label-md disabled:opacity-50 disabled:cursor-not-allowed" ${this.isSharedView ? 'disabled' : ''}>Restore Defaults</button>
                    </div>
                </div>
            </div>
        `;

        this.element = div;
        this.setupEventListeners();
        this.loadSettings();
        return div;
    }

    setupEventListeners() {
        this.element.querySelector('#settings-save-btn').addEventListener('click', () => this.save());
        this.element.querySelector('#settings-reset-btn').addEventListener('click', () => this.reset());
    }

    async loadSettings() {
        const loadingEl = this.element?.querySelector('#settings-loading');
        if (loadingEl) {
            loadingEl.innerHTML = '<span><span class="animate-spin material-symbols-outlined text-[18px] align-middle">sync</span> Loading settings...</span>';
        }
        try {
            this.settings = await fetchSettings();
            this.populateForm();
            loadingEl?.classList.add('hidden');
            this.element.querySelector('#settings-form').classList.remove('hidden');
            this.element.querySelector('#settings-form').classList.add('flex');
        } catch (err) {
            console.error("Failed to load settings:", err);
            if (loadingEl) {
                loadingEl.innerHTML = '';
                const msg = document.createElement('span');
                msg.className = 'text-error';
                msg.textContent = 'Failed to load settings.';
                const retryBtn = document.createElement('button');
                retryBtn.type = 'button';
                retryBtn.id = 'settings-retry-btn';
                retryBtn.className = 'btn-secondary py-1 px-3 rounded-md font-label-sm text-label-sm';
                retryBtn.textContent = 'Retry';
                retryBtn.addEventListener('click', () => { void this.loadSettings(); });
                loadingEl.appendChild(msg);
                loadingEl.appendChild(retryBtn);
            }
        }
    }

    _syncControlStates() {
        if (!this.element) return;
        const disabled = this.isSharedView || this._isSubmitting;
        this.element.querySelectorAll('#settings-form input, #settings-form select, #settings-save-btn, #settings-reset-btn').forEach(el => {
            el.disabled = disabled;
        });
    }

    populateForm() {
        const s = this.settings;
        this.element.querySelector('#setting-mustang-backend').value = s.mustang_backend;
        this.element.querySelector('#setting-mustang-timeout').value = s.mustang_timeout;
        this.element.querySelector('#setting-max-proteins').value = s.max_proteins;
        this.element.querySelector('#setting-max-file-size').value = s.max_file_size_mb;
        this.element.querySelector('#setting-heatmap-colormap').value = s.heatmap_colormap;
        this.element.querySelector('#setting-viewer-style').value = s.viewer_default_style;
        this._syncControlStates();
    }

    _validateFormValues(values) {
        if (!Number.isInteger(values.mustang_timeout) || values.mustang_timeout < 60 || values.mustang_timeout > 3600) {
            return 'Execution timeout must be between 60 and 3600 seconds.';
        }
        if (!Number.isInteger(values.max_proteins) || values.max_proteins < 2 || values.max_proteins > 100) {
            return 'Max proteins per run must be between 2 and 100.';
        }
        if (!Number.isInteger(values.max_file_size_mb) || values.max_file_size_mb < 10 || values.max_file_size_mb > 2000) {
            return 'Max PDB file size must be between 10 and 2000 MB.';
        }
        return null;
    }

    readForm() {
        return {
            mustang_backend: this.element.querySelector('#setting-mustang-backend').value,
            mustang_timeout: Number.parseInt(this.element.querySelector('#setting-mustang-timeout').value, 10),
            max_proteins: Number.parseInt(this.element.querySelector('#setting-max-proteins').value, 10),
            max_file_size_mb: Number.parseInt(this.element.querySelector('#setting-max-file-size').value, 10),
            heatmap_colormap: this.element.querySelector('#setting-heatmap-colormap').value,
            viewer_default_style: this.element.querySelector('#setting-viewer-style').value,
        };
    }

    showFeedback(message, isError) {
        const el = this.element.querySelector('#settings-feedback');
        el.textContent = message;
        el.className = `font-body-sm ${isError ? 'text-error' : 'text-success'}`;
    }

    async save() {
        if (this.isSharedView || this._isSubmitting) return;
        const formValues = this.readForm();
        const validationError = this._validateFormValues(formValues);
        if (validationError) {
            this.showFeedback(validationError, true);
            return;
        }
        this._isSubmitting = true;
        this._syncControlStates();
        try {
            this.settings = await saveSettings(formValues);
            this.populateForm();
            if (this.onSettingsUpdated) this.onSettingsUpdated(this.settings);
            this.showFeedback('Settings saved successfully.', false);
        } catch (err) {
            console.error("Failed to save settings:", err);
            this.showFeedback(err.message || 'Failed to save settings.', true);
        } finally {
            this._isSubmitting = false;
            this._syncControlStates();
        }
    }

    async reset() {
        if (this.isSharedView || this._isSubmitting) return;
        this._isSubmitting = true;
        this._syncControlStates();
        try {
            this.settings = await resetSettings();
            this.populateForm();
            if (this.onSettingsUpdated) this.onSettingsUpdated(this.settings);
            this.showFeedback('Defaults restored.', false);
        } catch (err) {
            console.error("Failed to reset settings:", err);
            this.showFeedback(err.message || 'Failed to reset settings.', true);
        } finally {
            this._isSubmitting = false;
            this._syncControlStates();
        }
    }
}
