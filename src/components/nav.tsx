"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Box, Brain, GraduationCap, LayoutDashboard, ListOrdered, MoreHorizontal, Settings, Timer, User, X } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/timer", label: "Timer", short: "Timer", icon: Timer },
  { href: "/learn", label: "Learn", short: "Learn", icon: GraduationCap },
  { href: "/algorithms", label: "Algorithms", short: "Algs", icon: ListOrdered },
  { href: "/cube-lab", label: "3D Lab", short: "3D Lab", icon: Box },
  { href: "/training", label: "Training", short: "Train", icon: Brain },
  { href: "/progress", label: "Progress", short: "Progress", icon: BarChart3 },
  { href: "/account", label: "Account", short: "Account", icon: User },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings },
];
// phone bottom bar: the four things used most while practising, the rest live under "More"
const PHONE_PRIMARY = ["/", "/timer", "/training", "/algorithms"];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));
const Logo = () => (
  <span className="font-semibold tracking-tight">
    c<sup className="text-lime">3</sup> Lab
  </span>
);

/** Desktop (xl and up): full sidebar with labels. */
function DesktopSidebar({ path }: { path: string }) {
  return (
    <nav className="hidden w-56 shrink-0 flex-col gap-1 border-r border-line bg-card/60 px-3 py-6 xl:flex" aria-label="Main">
      <div className="px-3 pb-6 text-xl">
        <Logo />
      </div>
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
            isActive(path, href) ? "bg-card-2 text-lime" : "text-muted hover:bg-card-2/60 hover:text-ink"
          }`}
        >
          <Icon size={16} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Tablet / iPad (md to xl): slim icon rail with big touch targets, stays out of the way of the content. */
function TabletRail({ path }: { path: string }) {
  return (
    <nav className="sticky top-0 hidden h-dvh w-20 shrink-0 flex-col items-stretch gap-1 overflow-y-auto border-r border-line bg-card/60 px-2 py-5 md:flex xl:hidden" aria-label="Main (tablet)">
      <div className="pb-4 text-center text-base">
        <Logo />
      </div>
      {ITEMS.map(({ href, short, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] leading-none transition-colors ${
            isActive(path, href) ? "bg-card-2 text-lime" : "text-muted hover:bg-card-2/60 hover:text-ink"
          }`}
        >
          <Icon size={20} />
          {short}
        </Link>
      ))}
    </nav>
  );
}

/** Phone (below md): slim top bar plus a thumb-reach bottom tab bar with a "More" sheet. */
function PhoneNav({ path }: { path: string }) {
  const [more, setMore] = useState(false);
  const current = ITEMS.find((i) => isActive(path, i.href));
  const primary = ITEMS.filter((i) => PHONE_PRIMARY.includes(i.href));
  const rest = ITEMS.filter((i) => !PHONE_PRIMARY.includes(i.href));
  const moreActive = rest.some((i) => isActive(path, i.href));
  return (
    <div className="md:hidden">
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-line bg-bg/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur">
        <Logo />
        <span className="text-sm text-muted">{current?.label ?? ""}</span>
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="Main (phone)">
        {primary.map(({ href, short, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={() => setMore(false)}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] ${isActive(path, href) ? "text-lime" : "text-muted"}`}
          >
            <Icon size={20} />
            {short}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          aria-label="More"
          className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] ${moreActive || more ? "text-lime" : "text-muted"}`}
        >
          {more ? <X size={20} /> : <MoreHorizontal size={20} />}
          More
        </button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-30 bg-black/60" onClick={() => setMore(false)}>
          <div className="absolute inset-x-0 bottom-14 rounded-t-2xl border-t border-line bg-card p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]" onClick={(e) => e.stopPropagation()}>
            <div className="grid grid-cols-3 gap-2">
              {rest.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMore(false)}
                  className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border border-line text-xs ${isActive(path, href) ? "bg-card-2 text-lime" : "text-ink"}`}
                >
                  <Icon size={22} />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Three separate layouts, switched by CSS breakpoints (no hydration mismatch): phone, tablet, desktop. */
export function Nav() {
  const path = usePathname();
  return (
    <>
      <DesktopSidebar path={path} />
      <TabletRail path={path} />
      <PhoneNav path={path} />
    </>
  );
}
