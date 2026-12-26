"use client";

export function EditButton({
  onEdit,
  label = "Edit",
  variant = "default",
}: {
  onEdit: () => void;
  label?: string;
  variant?: "default" | "inverse";
}) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
        variant === "inverse"
          ? "text-white/75 hover:bg-white/10 hover:text-white"
          : "text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
      }`}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
      <span className="hidden sm:inline">Edit</span>
    </button>
  );
}
