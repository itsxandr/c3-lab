"use client";
import { create } from "zustand";

interface UI {
  focus: boolean;
  toast: { text: string; action?: { label: string; run: () => void } } | null;
  setFocus: (f: boolean) => void;
  showToast: (t: UI["toast"]) => void;
}

export const useUI = create<UI>()((set) => ({
  focus: false,
  toast: null,
  setFocus: (focus) => set({ focus }),
  showToast: (toast) => set({ toast }),
}));
