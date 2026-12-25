"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock, FolderPlus, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "@/components/global-search";
import { HideMoneyToggle } from "@/components/hide-money-toggle";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { ColorCrmLogo } from "@/components/logo";
import { dispatchOpenDialog, type OpenDialogKind } from "@/lib/events";
import { useI18n } from "@/lib/i18n/client";
import type { SearchProjectItem } from "@/lib/queries/projects";

export function TopBar({
  initialHideMoney = false,
  canAddPayment = true,
  canAddTime = true,
  searchProjects = [],
}: {
  initialHideMoney?: boolean;
  canAddPayment?: boolean;
  canAddTime?: boolean;
  searchProjects?: SearchProjectItem[];
}) {
  const { dict } = useI18n();
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);

  const quickActions: Array<{
    kind: OpenDialogKind;
    label: string;
    fullLabel: string;
    shortcut: string;
    icon: typeof FolderPlus;
  }> = [
    {
      kind: "project",
      label: dict.topBar.projectShort,
      fullLabel: dict.topBar.projectFull,
      shortcut: "n",
      icon: FolderPlus,
    },
    {
      kind: "payment",
      label: dict.topBar.paymentShort,
      fullLabel: dict.topBar.paymentFull,
      shortcut: "p",
      icon: Wallet,
    },
    {
      kind: "time",
      label: dict.topBar.timeShort,
      fullLabel: dict.topBar.timeFull,
      shortcut: "h",
      icon: Clock,
    },
  ];

  useEffect(() => {
    if (!addMenuOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target as Node)) {
        setAddMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAddMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [addMenuOpen]);

  function isDisabled(kind: OpenDialogKind): boolean {
    return (kind === "payment" && !canAddPayment) || (kind === "time" && !canAddTime);
  }

  return (
    <header className="shrink-0 border-b border-border bg-chrome pt-[env(safe-area-inset-top)] md:border-b-0">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Link
            href="/"
            aria-label="ColorCRM"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface md:hidden"
          >
            <ColorCrmLogo className="h-4.5 w-4.5" />
          </Link>

          <Suspense fallback={<div className="h-8 w-full max-w-xs" />}>
            <GlobalSearch projects={searchProjects} />
          </Suspense>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <HideMoneyToggle initialHidden={initialHideMoney} />
          <div className="h-4 w-px bg-border" aria-hidden="true" />

          {/* На мобильном — одна кнопка «+» с выпадающим меню действий */}
          <div ref={addMenuRef} className="relative sm:hidden">
            <Button
              type="button"
              variant="default"
              size="sm"
              aria-label={dict.topBar.quickAdd}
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
                aria-label={dict.topBar.quickAddMenu}
                className="absolute right-0 top-full z-50 mt-2 w-52 animate-[dialog-in_120ms_ease-out] rounded-xl border border-border-strong bg-surface p-1.5 shadow-2xl"
              >
                {quickActions.map((item) => {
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
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-text transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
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
            {quickActions.map((item) => {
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
                      ? dict.topBar.needActiveProject
                      : `${item.fullLabel} (${item.shortcut})`
                  }
                  aria-label={item.fullLabel}
                  onClick={() => dispatchOpenDialog(item.kind)}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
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
