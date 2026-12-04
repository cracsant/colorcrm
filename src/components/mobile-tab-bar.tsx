"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FolderKanban, LayoutDashboard, Settings, Wallet } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import type { SidebarIndicators } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

export function MobileTabBar({ indicators }: { indicators?: SidebarIndicators }) {
  const pathname = usePathname();
  const { dict } = useI18n();

  const tabs = [
    { href: "/", label: dict.nav.today, icon: LayoutDashboard },
    { href: "/projects", label: dict.nav.projects, icon: FolderKanban },
    { href: "/finance", label: dict.nav.finance, icon: Wallet },
    { href: "/time", label: dict.nav.time, icon: CalendarDays },
    { href: "/settings", label: dict.nav.settings, icon: Settings },
  ];

  const overdueCount = indicators?.overdueCount ?? 0;
  const burningCount = indicators?.burningCount ?? 0;
  const activeProjects = indicators?.activeProjects ?? 0;

  return (
    <nav
      aria-label={dict.nav.mobileNavigation}
      className="shrink-0 border-t border-border bg-chrome pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid h-[54px] grid-cols-5 items-stretch">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          const Icon = tab.icon;
          const showUrgentDot = tab.href === "/" && (overdueCount > 0 || burningCount > 0);
          const showCount = tab.href === "/projects" && activeProjects > 0;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 transition-colors",
                active ? "text-accent" : "text-muted active:text-text",
              )}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                />
              ) : null}
              <span className="relative inline-flex items-center justify-center">
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.1 : 1.75} />
                {showUrgentDot ? (
                  <span
                    className={cn(
                      "absolute -right-1 -top-0.5 h-2 w-2 rounded-full ring-2 ring-chrome",
                      overdueCount > 0 ? "bg-danger" : "bg-warning",
                    )}
                    aria-label={
                      overdueCount > 0
                        ? dict.nav.overdueCount(overdueCount)
                        : dict.nav.burningCount(burningCount)
                    }
                  />
                ) : null}
                {showCount ? (
                  <span className="absolute -right-3 -top-1 rounded-full bg-surface-3 px-1 text-[9px] font-semibold leading-3.5 tabular text-text ring-1 ring-chrome">
                    {activeProjects > 99 ? "99+" : activeProjects}
                  </span>
                ) : null}
              </span>
              <span className="max-w-full truncate text-[10px] font-medium leading-tight">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
