"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FolderKanban, LayoutDashboard, Settings, Wallet, X } from "lucide-react";
import { ColorCrmLogo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { ShortcutsHelpDialog } from "@/components/shortcuts-help-dialog";
import type { SidebarIndicators } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Сегодня", icon: LayoutDashboard },
  { href: "/projects", label: "Проекты", icon: FolderKanban },
  { href: "/finance", label: "Финансы", icon: Wallet },
  { href: "/time", label: "Часы", icon: CalendarDays },
];

export function AppSidebar({
  authEnabled = false,
  indicators,
  className,
  onNavigate,
  onCloseMobile,
}: {
  authEnabled?: boolean;
  indicators?: SidebarIndicators;
  className?: string;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const settingsActive = pathname.startsWith("/settings");

  return (
    <aside
      className={cn("flex w-56 shrink-0 flex-col border-r border-border bg-surface", className)}
    >
      <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border px-5 pt-[env(safe-area-inset-top)]">
        <Link href="/" onClick={onNavigate} className="flex items-center gap-2">
          <ColorCrmLogo />
          <span className="text-sm font-semibold tracking-wide">ColorCRM</span>
        </Link>
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Закрыть меню"
            className="rounded p-1 text-muted transition-colors hover:bg-surface-2 hover:text-text md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {ITEMS.map((item) => {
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
              onClick={onNavigate}
              className={cn(
                "relative flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-surface-2 font-medium text-text before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
                  : "text-muted hover:bg-surface-2/70 hover:text-text",
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className={cn("h-4 w-4", active && "text-accent")} />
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
                      ? `Просрочек: ${overdueCount}`
                      : `Ближайших дедлайнов: ${burningCount}`
                  }
                  aria-label={
                    overdueCount > 0
                      ? `Просрочек: ${overdueCount}`
                      : `Ближайших дедлайнов: ${burningCount}`
                  }
                />
              ) : activeProjects > 0 ? (
                <span className="text-xs tabular text-muted">{activeProjects}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link
          href="/settings"
          aria-current={settingsActive ? "page" : undefined}
          onClick={onNavigate}
          className={cn(
            "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
            settingsActive
              ? "bg-surface-2 font-medium text-text before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
              : "text-muted hover:bg-surface-2/70 hover:text-text",
          )}
        >
          <Settings className={cn("h-4 w-4", settingsActive && "text-accent")} />
          Настройки
        </Link>
        <ShortcutsHelpDialog onBeforeOpen={onNavigate} />
        {authEnabled ? <LogoutButton variant="sidebar" onBeforeLogout={onNavigate} /> : null}
      </div>
    </aside>
  );
}
