"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FolderKanban, LayoutDashboard, Settings, Wallet } from "lucide-react";
import { ColorCrmLogo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { ShortcutsHelpDialog } from "@/components/shortcuts-help-dialog";
import { useI18n } from "@/lib/i18n/client";
import type { SidebarIndicators } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

export function AppSidebar({
  authEnabled = false,
  indicators,
  className,
}: {
  authEnabled?: boolean;
  indicators?: SidebarIndicators;
  className?: string;
}) {
  const pathname = usePathname();
  const { dict } = useI18n();
  const settingsActive = pathname.startsWith("/settings");

  const items = [
    { href: "/", label: dict.nav.today, icon: LayoutDashboard },
    { href: "/projects", label: dict.nav.projects, icon: FolderKanban },
    { href: "/finance", label: dict.nav.finance, icon: Wallet },
    { href: "/time", label: dict.nav.time, icon: CalendarDays },
  ];

  return (
    <aside className={cn("flex w-60 shrink-0 flex-col bg-chrome", className)}>
      <div className="flex h-14 items-center gap-2.5 px-5">
        <Link href="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-90">
          <ColorCrmLogo className="h-5 w-5" />
          <span className="text-sm font-semibold tracking-tight text-text">ColorCRM</span>
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-2">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          const overdueCount = item.href === "/" ? (indicators?.overdueCount ?? 0) : 0;
          const burningCount = item.href === "/" ? (indicators?.burningCount ?? 0) : 0;
          const showUrgentDot = item.href === "/" && (overdueCount > 0 || burningCount > 0);
          const activeProjects = item.href === "/projects" ? (indicators?.activeProjects ?? 0) : 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  : "text-muted hover:bg-surface/80 hover:text-text",
              )}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1.5 left-0 top-1.5 w-0.5 rounded-full bg-accent"
                />
              ) : null}
              <span className="flex items-center gap-2.5">
                <Icon
                  className={cn(
                    "h-4 w-4 transition-colors",
                    active ? "text-accent" : "text-muted group-hover:text-text",
                  )}
                />
                {item.label}
              </span>
              {showUrgentDot ? (
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    overdueCount > 0 ? "bg-danger" : "bg-warning",
                  )}
                  title={
                    overdueCount > 0
                      ? dict.nav.overdueCount(overdueCount)
                      : dict.nav.burningCount(burningCount)
                  }
                  aria-label={
                    overdueCount > 0
                      ? dict.nav.overdueCount(overdueCount)
                      : dict.nav.burningCount(burningCount)
                  }
                />
              ) : activeProjects > 0 ? (
                <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] font-medium leading-none tabular text-muted">
                  {activeProjects}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-0.5 border-t border-border/60 p-3">
        <Link
          href="/settings"
          aria-current={settingsActive ? "page" : undefined}
          className={cn(
            "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
            settingsActive
              ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
              : "text-muted hover:bg-surface/80 hover:text-text",
          )}
        >
          {settingsActive ? (
            <span
              aria-hidden="true"
              className="absolute bottom-1.5 left-0 top-1.5 w-0.5 rounded-full bg-accent"
            />
          ) : null}
          <Settings
            className={cn(
              "h-4 w-4 transition-colors",
              settingsActive ? "text-accent" : "text-muted group-hover:text-text",
            )}
          />
          {dict.nav.settings}
        </Link>
        <ShortcutsHelpDialog />
        {authEnabled ? <LogoutButton variant="sidebar" /> : null}
      </div>
    </aside>
  );
}
