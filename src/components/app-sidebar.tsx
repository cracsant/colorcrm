"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FolderKanban, LayoutDashboard, Settings, Wallet, X } from "lucide-react";
import { ColorCrmLogo } from "@/components/logo";
import { ShortcutsHelpDialog } from "@/components/shortcuts-help-dialog";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Сегодня", icon: LayoutDashboard },
  { href: "/projects", label: "Проекты", icon: FolderKanban },
  { href: "/finance", label: "Финансы", icon: Wallet },
  { href: "/time", label: "Часы", icon: CalendarDays },
];

export function AppSidebar({
  className,
  onNavigate,
  onCloseMobile,
}: {
  className?: string;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const settingsActive = pathname.startsWith("/settings");

  return (
    <aside className={cn("flex w-56 shrink-0 flex-col border-r border-border bg-surface", className)}>
      <div className="flex h-14 items-center justify-between gap-2 border-b border-border px-5">
        <div className="flex items-center gap-2">
          <ColorCrmLogo />
          <span className="text-sm font-semibold tracking-wide">ColorCRM</span>
        </div>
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
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                active ? "bg-surface-2 text-text" : "text-muted hover:bg-surface-2 hover:text-text",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-border p-3">
        <Link
          href="/settings"
          aria-current={settingsActive ? "page" : undefined}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
            settingsActive
              ? "bg-surface-2 text-text"
              : "text-muted hover:bg-surface-2 hover:text-text",
          )}
        >
          <Settings className="h-4 w-4" />
          Настройки
        </Link>
        <ShortcutsHelpDialog onBeforeOpen={onNavigate} />
      </div>
    </aside>
  );
}
