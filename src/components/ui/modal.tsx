"use client";
import { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div data-modal-open className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6" onMouseDown={onClose}>
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-card p-4 sm:p-6" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-muted hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Button({ children, variant = "ghost", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "ghost" | "primary" | "danger" }) {
  const cls =
    variant === "primary"
      ? "bg-lime text-black hover:bg-lime-dim"
      : variant === "danger"
        ? "border border-danger/50 text-danger hover:bg-danger/10"
        : "border border-line text-silver hover:text-ink hover:border-silver/40";
  return (
    <button {...p} className={`rounded-lg px-3 py-1.5 text-sm transition-colors disabled:opacity-40 ${cls} ${p.className ?? ""}`}>
      {children}
    </button>
  );
}
