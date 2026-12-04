"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Box, Brain, GraduationCap, LayoutDashboard, ListOrdered, Settings, Timer } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/timer", label: "Timer", icon: Timer },
  { href: "/learn", label: "Learn", icon: GraduationCap },
  { href: "/algorithms", label: "Algorithms", icon: ListOrdered },
  { href: "/cube-lab", label: "3D Lab", icon: Box },
  { href: "/training", label: "Training", icon: Brain },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="w-56 shrink-0 border-r border-line bg-card/60 px-3 py-6 flex flex-col gap-1">
      <div className="px-3 pb-6 text-xl font-semibold tracking-tight">
        c<sup className="text-lime">3</sup> Lab
      </div>
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              active ? "bg-card-2 text-lime" : "text-muted hover:text-ink hover:bg-card-2/60"
            }`}
          >
            <Icon size={16} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
