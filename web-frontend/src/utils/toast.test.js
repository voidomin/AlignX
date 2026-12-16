import { describe, it, expect, beforeEach, vi } from 'vitest';
import { showToast, showConfirmDialog } from './toast.js';

describe('toast & confirm dialog utilities', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        vi.useRealTimers();
    });

    it('renders a toast notification with role="alert" for error and dismisses on click', () => {
        const toast = showToast('Download failed for 9ZZZ', 'error', 0);
        expect(toast).not.toBeNull();
        expect(toast.getAttribute('role')).toBe('alert');
        expect(toast.textContent).toContain('Download failed for 9ZZZ');

        toast.querySelector('button').click();
        expect(document.getElementById('structscope-toast-container').children).toHaveLength(0);
    });

    it('auto-dismisses toast after durationMs', () => {
        vi.useFakeTimers();
        showToast('Saved settings', 'success', 1200);
        expect(document.getElementById('structscope-toast-container').children).toHaveLength(1);
        vi.advanceTimersByTime(1300);
        expect(document.getElementById('structscope-toast-container').children).toHaveLength(0);
    });

    it('showConfirmDialog resolves true on accept and false on cancel', async () => {
        const acceptPromise = showConfirmDialog({
            title: 'Reset Workspace',
            message: 'Clear all structures?',
            danger: true,
        });
        document.getElementById('confirm-modal-accept-btn').click();
        await expect(acceptPromise).resolves.toBe(true);

        const cancelPromise = showConfirmDialog({ title: 'Confirm' });
        document.getElementById('confirm-modal-cancel-btn').click();
        await expect(cancelPromise).resolves.toBe(false);
    });
});
