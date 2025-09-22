import React from 'react';

export type ModalSize = 'sm' | 'md' | 'lg';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  backdropClose?: boolean;
  children: React.ReactNode;
  labelledBy?: string;
  describedBy?: string;
  size?: ModalSize;
}

export function Modal({ open, onClose, backdropClose = true, children, labelledBy, describedBy, size = 'md' }: ModalProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const lastActiveRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (open) {
      lastActiveRef.current = (document.activeElement as HTMLElement) || null;
      panelRef.current?.focus();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'Tab') {
          // very small trap: keep focus within panel
          const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
            'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (!focusables || focusables.length === 0) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const active = document.activeElement as HTMLElement;
          if (e.shiftKey && active === first) {
            last.focus();
            e.preventDefault();
          } else if (!e.shiftKey && active === last) {
            first.focus();
            e.preventDefault();
          }
        }
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    } else if (lastActiveRef.current) {
      lastActiveRef.current.focus();
    }
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div aria-hidden={!open}>
      <div className="modal-sage-backdrop" onClick={() => backdropClose && onClose()} />
      <div className="modal-sage-panel" aria-hidden={false}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          className={`modal-sage-content modal-sage-content-${size}`}
          ref={panelRef}
          tabIndex={-1}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export default Modal;
