"use client";

import { Suspense } from "react";
import { Menu, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "@/components/global-search";
import { HideMoneyToggle } from "@/components/hide-money-toggle";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { dispatchOpenDialog, type OpenDialogKind } from "@/lib/events";

const QUICK_ACTIONS: Array<{
  kind: OpenDialogKind;
  label: string;
  fullLabel: string;
  shortcut: string;
}> = [
  {
    kind: "project",
    label: "Проект",
    fullLabel: "Новый проект",
    shortcut: "n",
  },
  {
    kind: "payment",
    label: "Платёж",
    fullLabel: "Новый платёж",
    shortcut: "p",
  },
  {
    kind: "time",
    label: "Часы",
    fullLabel: "Добавить часы",
    shortcut: "h",
  },
];

export function TopBar({
  mobileMenuOpen = false,
  onToggleMenu,
  canAddPayment = true,
  canAddTime = true,
}: {
  mobileMenuOpen?: boolean;
  onToggleMenu?: () => void;
  canAddPayment?: boolean;
  canAddTime?: boolean;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface/60 px-4 sm:gap-4 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 md:hidden"
          onClick={onToggleMenu}
          aria-label="Открыть меню"
          aria-expanded={mobileMenuOpen}
        >
          <Menu className="h-5 w-5" />
        </Button>

        <Suspense fallback={<div className="h-9 w-full max-w-xs" />}>
          <GlobalSearch />
        </Suspense>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <HideMoneyToggle />
        <div className="h-4 w-px bg-border" aria-hidden="true" />
        {QUICK_ACTIONS.map((item) => {
          const disabled =
            (item.kind === "payment" && !canAddPayment) || (item.kind === "time" && !canAddTime);
          return (
            <Button
              key={item.kind}
              type="button"
              variant={item.kind === "project" ? "default" : "secondary"}
              size="sm"
              disabled={disabled}
              title={
                disabled ? "Сначала добавь активный проект" : `${item.fullLabel} (${item.shortcut})`
              }
              aria-label={item.fullLabel}
              onClick={() => dispatchOpenDialog(item.kind)}
              className="px-2 sm:px-3"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{item.label}</span>
            </Button>
          );
        })}
      </div>

      <KeyboardShortcuts />
    </header>
  );
}
