"use client";
import { Nav } from "@/components/nav";
import { SyncStarter } from "@/components/account/sync-starter";
import { Toast } from "@/components/ui/toast";
import { useUI } from "@/stores/ui";

export function Shell({ children }: { children: React.ReactNode }) {
  const focus = useUI((s) => s.focus);
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {!focus && <Nav />}
      {/* phone: tight padding and room for the bottom tab bar; tablet: medium; desktop: roomy */}
      <main className={`min-w-0 flex-1 ${focus ? "px-4 py-6 md:px-10 md:py-8" : "px-4 pb-24 pt-5 md:px-6 md:pb-8 md:pt-6 xl:px-8 xl:py-8"}`}>{children}</main>
      <SyncStarter />
      <Toast />
    </div>
  );
}
