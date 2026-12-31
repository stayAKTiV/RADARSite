"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/Logo";

const NAV = [
  { href: "/dashboard", label: "Dashboard", index: "01" },
  { href: "/projects", label: "Projects", index: "02" },
  { href: "/briefs", label: "Briefs", index: "03" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="hidden w-64 shrink-0 flex-col border-r-2 border-ink bg-paper md:flex">
        <Link href="/dashboard" className="group/logo flex h-16 items-center gap-3 border-b-2 border-ink px-6">
          <LogoMark imageSrc="/radar-moon-logo.png" />
          <span className="display text-lg">RADARCharts</span>
        </Link>
        <p className="border-b-2 border-ink px-6 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Client Portal
        </p>
        <nav className="flex flex-1 flex-col">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 border-b-2 border-ink px-6 py-4 font-mono text-xs font-bold uppercase tracking-widest transition-colors",
                  active ? "bg-flare text-flare-foreground" : "hover:bg-ink hover:text-paper"
                )}
              >
                <span className={active ? "text-flare-foreground" : "text-muted-foreground"}>
                  {item.index}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t-2 border-ink p-4">
          <Link
            href="/login"
            className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-flare"
          >
            → Sign out
          </Link>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="flex h-16 min-w-0 items-center justify-between gap-3 border-b-2 border-ink bg-paper px-4 md:px-6">
          <Link href="/dashboard" className="display shrink-0 text-base md:hidden">
            RADARCharts
          </Link>
          <nav className="flex min-w-0 flex-1 justify-end gap-2 overflow-x-auto md:hidden">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 font-mono text-[9px] font-bold uppercase tracking-[0.08em]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto hidden shrink-0 items-center gap-3 md:flex">
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
              RADAR Studio
            </span>
            <div className="flex size-9 items-center justify-center bg-ink font-mono text-xs font-bold text-paper">
              R
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 md:p-10">{children}</main>
      </div>
    </div>
  );
}
