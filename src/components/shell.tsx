"use client";
import { Nav } from "@/components/nav";
import { Toast } from "@/components/ui/toast";
import { useUI } from "@/stores/ui";

export function Shell({ children }: { children: React.ReactNode }) {
  const focus = useUI((s) => s.focus);
  return (
    <>
      {!focus && <Nav />}
      <main className={`min-w-0 flex-1 ${focus ? "px-10 py-8" : "px-8 py-8"}`}>{children}</main>
      <Toast />
    </>
  );
}
