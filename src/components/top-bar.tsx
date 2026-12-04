"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Clock, FolderPlus, Menu, Plus, Wallet } from "lucide-react";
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
  icon: typeof FolderPlus;
}> = [
  {
    kind: "project",
    label: "Проект",
    fullLabel: "Новый проект",
    shortcut: "n",
    icon: FolderPlus,
  },
  {
    kind: "payment",
    label: "Платёж",
    fullLabel: "Новый платёж",
    shortcut: "p",
    icon: Wallet,
  },
  {
    kind: "time",
    label: "Часы",
    fullLabel: "Добавить часы",
    shortcut: "h",
    icon: Clock,
  },
];

export function TopBar({
  mobileMenuOpen = false,
  onToggleMenu,
  initialHideMoney = false,
  canAddPayment = true,
  canAddTime = true,
}: {
  mobileMenuOpen?: boolean;
  onToggleMenu?: () => void;
  initialHideMoney?: boolean;
  canAddPayment?: boolean;
  canAddTime?: boolean;
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!addMenuOpen) return;

    function onPointerDown(event: MouseEvent) {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target as Node)) {
        setAddMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAddMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [addMenuOpen]);

  function isDisabled(kind: OpenDialogKind): boolean {
    return (kind === "payment" && !canAddPayment) || (kind === "time" && !canAddTime);
  }

  return (
    <header className="shrink-0 border-b border-border bg-surface/60 pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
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
          <HideMoneyToggle initialHidden={initialHideMoney} />
          <div className="h-4 w-px bg-border" aria-hidden="true" />

          {/* На мобильном — одна понятная кнопка «+» с выпадающим меню действий */}
          <div ref={addMenuRef} className="relative sm:hidden">
            <Button
              type="button"
              variant="default"
              size="sm"
              aria-label="Добавить"
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              onClick={() => setAddMenuOpen((prev) => !prev)}
              className="px-2.5"
            >
              <Plus className="h-4 w-4 shrink-0" />
            </Button>

            {addMenuOpen ? (
              <div
                role="menu"
                aria-label="Быстрое добавление"
                className="absolute right-0 top-full z-50 mt-1.5 w-52 animate-[dialog-in_120ms_ease-out] rounded-lg border border-border bg-surface p-1 shadow-2xl"
              >
                {QUICK_ACTIONS.map((item) => {
                  const Icon = item.icon;
                  const disabled = isDisabled(item.kind);
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      role="menuitem"
                      disabled={disabled}
                      onClick={() => {
                        setAddMenuOpen(false);
                        dispatchOpenDialog(item.kind);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm text-text transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-accent" />
                      <span className="flex-1">{item.fullLabel}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* На десктопе — все три быстрые кнопки с подписями и хоткеями */}
          <div className="hidden items-center gap-2 sm:flex">
            {QUICK_ACTIONS.map((item) => {
              const disabled = isDisabled(item.kind);
              return (
                <Button
                  key={item.kind}
                  type="button"
                  variant={item.kind === "project" ? "default" : "secondary"}
                  size="sm"
                  disabled={disabled}
                  title={
                    disabled
                      ? "Сначала добавь активный проект"
                      : `${item.fullLabel} (${item.shortcut})`
                  }
                  aria-label={item.fullLabel}
                  onClick={() => dispatchOpenDialog(item.kind)}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      <KeyboardShortcuts />
    </header>
  );
}
