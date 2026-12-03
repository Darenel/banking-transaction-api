import type { ReactNode } from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  initialFocus?: 'confirm' | 'cancel';
  error?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, children, confirmLabel, busy = false, initialFocus = 'confirm', error, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal title={title} onClose={onCancel} dismissable={!busy}>
      <div className="stack">
        {children}
        {error}
        <div className="actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy} data-autofocus={initialFocus === 'cancel' || undefined}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={onConfirm} disabled={busy} data-autofocus={initialFocus === 'confirm' || undefined}>
            {busy ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
