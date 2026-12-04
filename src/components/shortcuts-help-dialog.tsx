"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n/client";

function ShortcutList({
  title,
  items,
}: {
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{title}</p>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-4 text-sm">
            <span className="text-text">{item.label}</span>
            <span className="flex shrink-0 items-center gap-1">
              {item.keys.map((key) => (
                <kbd
                  key={key}
                  className="inline-flex min-w-6 items-center justify-center rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-text"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ShortcutsHelpDialog({ onBeforeOpen }: { onBeforeOpen?: () => void }) {
  const { dict } = useI18n();
  const [open, setOpen] = useState(false);
  const onBeforeOpenRef = useRef(onBeforeOpen);
  onBeforeOpenRef.current = onBeforeOpen;

  const actionShortcuts: Array<{ keys: string[]; label: string }> = [
    { keys: ["/"], label: dict.dialogs.shortcuts.actionSearch },
    { keys: ["n"], label: dict.dialogs.shortcuts.actionNewProject },
    { keys: ["p"], label: dict.dialogs.shortcuts.actionNewPayment },
    { keys: ["h"], label: dict.dialogs.shortcuts.actionNewTime },
    { keys: ["Shift", "M"], label: dict.dialogs.shortcuts.actionHideMoney },
    { keys: ["?"], label: dict.dialogs.shortcuts.actionHelp },
  ];

  const navShortcuts: Array<{ keys: string[]; label: string }> = [
    { keys: ["g", "t"], label: dict.nav.today },
    { keys: ["g", "p"], label: dict.nav.projects },
    { keys: ["g", "f"], label: dict.nav.finance },
    { keys: ["g", "h"], label: dict.nav.time },
    { keys: ["g", "s"], label: dict.nav.settings },
  ];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (document.querySelector('[role="dialog"]')) return;

      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "?" || (event.code === "Slash" && event.shiftKey)) {
        event.preventDefault();
        onBeforeOpenRef.current?.();
        setOpen(true);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onBeforeOpen?.();
          setOpen(true);
        }}
        className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface/80 hover:text-text"
      >
        <span className="flex items-center gap-2.5">
          <Keyboard className="h-4 w-4" />
          {dict.nav.shortcuts}
        </span>
        <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted">
          ?
        </kbd>
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={dict.dialogs.shortcuts.title}
        className="max-w-lg"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <ShortcutList title={dict.dialogs.shortcuts.actionsTitle} items={actionShortcuts} />
            <ShortcutList title={dict.dialogs.shortcuts.navTitle} items={navShortcuts} />
          </div>
          <p className="border-t border-border pt-3 text-xs text-muted">
            {dict.dialogs.shortcuts.layoutHint}
          </p>
        </div>
      </Dialog>
    </>
  );
}
