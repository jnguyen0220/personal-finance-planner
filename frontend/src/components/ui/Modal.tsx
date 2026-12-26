"use client";

import { useEffect, useId } from "react";

// Shared modal scaffold for add/edit flows.
export function Modal({
  title,
  description,
  onClose,
  onSubmit,
  error,
  saving,
  submitLabel = "Save changes",
  size = "default",
  children,
}: {
  title: React.ReactNode;
  description?: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  error?: string | null;
  saving?: boolean;
  submitLabel?: string;
  size?: "default" | "wide";
  children: React.ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  return (
    <div className="modal-overlay" onClick={saving ? undefined : onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onClick={(e) => e.stopPropagation()}
        onSubmit={onSubmit}
        className={`modal-panel flex max-h-[90vh] w-full flex-col overflow-hidden ${
          size === "wide" ? "max-w-2xl" : "max-w-lg"
        }`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-6 py-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold tracking-tight">{title}</h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-[var(--muted)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="rounded-lg p-2 text-[var(--muted)] transition hover:bg-[var(--background)] hover:text-[var(--foreground)] disabled:opacity-50"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}
          {children}
        </div>
        <footer className="flex justify-end gap-3 border-t border-[var(--border)] px-6 py-4">
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? "Saving…" : submitLabel}
          </button>
        </footer>
      </form>
    </div>
  );
}
