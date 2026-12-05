"use client";
import { useEffect } from "react";
import { useUI } from "@/stores/ui";

export function Toast() {
  const { toast, showToast } = useUI();
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => showToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast, showToast]);
  if (!toast) return null;
  return (
    <div role="status" className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 md:bottom-6 md:w-auto items-center gap-4 rounded-xl border border-line bg-card-2 px-4 py-3 text-sm shadow-xl">
      {toast.text}
      {toast.action && (
        <button
          className="font-medium text-lime"
          onClick={() => {
            toast.action!.run();
            showToast(null);
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
