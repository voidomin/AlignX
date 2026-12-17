const TOAST_CONTAINER_ID = 'structscope-toast-container';

const TYPE_STYLES = {
    info: {
        border: 'border-border',
        icon: 'info',
        iconColor: 'text-accent',
    },
    success: {
        border: 'border-success/40',
        icon: 'check_circle',
        iconColor: 'text-success',
    },
    warning: {
        border: 'border-warning/40',
        icon: 'warning',
        iconColor: 'text-warning',
    },
    error: {
        border: 'border-error/40',
        icon: 'error',
        iconColor: 'text-error',
    },
};

function ensureToastContainer() {
    let container = document.getElementById(TOAST_CONTAINER_ID);
    if (!container) {
        container = document.createElement('div');
        container.id = TOAST_CONTAINER_ID;
        container.setAttribute('aria-live', 'polite');
        container.className = 'fixed bottom-4 left-4 right-4 sm:left-auto z-[120] flex flex-col gap-2 sm:max-w-sm pointer-events-none';
        document.body.appendChild(container);
    }
    return container;
}

/**
 * Displays a non-blocking toast message in place of native browser alert().
 */
export function showToast(message, type = 'info', durationMs = 4500) {
    if (!message || typeof document === 'undefined') return null;
    const container = ensureToastContainer();
    const cfg = TYPE_STYLES[type] || TYPE_STYLES.info;

    const toast = document.createElement('div');
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.className = `pointer-events-auto flex items-start gap-2.5 p-3 rounded-lg bg-surface border ${cfg.border} shadow-panel text-primary font-body-sm text-body-sm transition-opacity duration-200`;

    const iconSpan = document.createElement('span');
    iconSpan.className = `material-symbols-outlined text-[18px] ${cfg.iconColor} shrink-0 mt-0.5`;
    iconSpan.textContent = cfg.icon;

    const textSpan = document.createElement('span');
    textSpan.className = 'flex-1 leading-snug break-words';
    textSpan.textContent = String(message);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.className = 'text-secondary hover:text-primary shrink-0';
    const closeIcon = document.createElement('span');
    closeIcon.className = 'material-symbols-outlined text-[16px]';
    closeIcon.textContent = 'close';
    closeBtn.appendChild(closeIcon);

    const dismiss = () => {
        toast.remove();
    };
    closeBtn.addEventListener('click', dismiss);

    toast.appendChild(iconSpan);
    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    if (durationMs > 0) {
        setTimeout(dismiss, durationMs);
    }
    return toast;
}

/**
 * Promise-based accessible confirmation modal replacing native window.confirm().
 */
export function showConfirmDialog({
    title = 'Confirm Action',
    message = 'Are you sure you want to continue?',
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    danger = false,
} = {}) {
    if (typeof document === 'undefined') {
        return Promise.resolve(true);
    }

    return new Promise((resolve) => {
        const existing = document.getElementById('structscope-confirm-modal');
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.id = 'structscope-confirm-modal';
        overlay.className = 'fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm';

        const dialog = document.createElement('div');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.className = 'w-full max-w-md rounded-xl bg-surface border border-border shadow-2xl p-5 flex flex-col gap-4';

        const titleEl = document.createElement('h3');
        titleEl.className = 'font-headline-sm text-headline-sm font-bold text-primary';
        titleEl.textContent = title;

        const msgEl = document.createElement('p');
        msgEl.className = 'font-body-sm text-body-sm text-secondary leading-relaxed';
        msgEl.textContent = message;

        const actions = document.createElement('div');
        actions.className = 'flex justify-end gap-2.5 pt-2 border-t border-border-subtle';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.id = 'confirm-modal-cancel-btn';
        cancelBtn.className = 'btn-secondary px-3.5 py-1.5 rounded-md font-label-md text-label-md';
        cancelBtn.textContent = cancelLabel;

        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.id = 'confirm-modal-accept-btn';
        confirmBtn.className = danger
            ? 'px-3.5 py-1.5 rounded-md font-label-md text-label-md bg-error text-white hover:opacity-90 transition-opacity'
            : 'btn-primary px-3.5 py-1.5 rounded-md font-label-md text-label-md';
        confirmBtn.textContent = confirmLabel;

        const previousFocus = document.activeElement;
        const finish = (accepted) => {
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
            previousFocus?.focus?.();
            resolve(accepted);
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                finish(false);
            }
        };
        document.addEventListener('keydown', onKeyDown);

        cancelBtn.addEventListener('click', () => finish(false));
        confirmBtn.addEventListener('click', () => finish(true));
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) finish(false);
        });

        actions.appendChild(cancelBtn);
        actions.appendChild(confirmBtn);
        dialog.appendChild(titleEl);
        dialog.appendChild(msgEl);
        dialog.appendChild(actions);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        if (danger) {
            cancelBtn.focus();
        } else {
            confirmBtn.focus();
        }
    });
}
