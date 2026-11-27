"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

const ACTION_SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ["/"], label: "Поиск" },
  { keys: ["n"], label: "Новый проект" },
  { keys: ["p"], label: "Новый платёж" },
  { keys: ["h"], label: "Новые часы" },
  { keys: ["Shift", "M"], label: "Скрыть / показать суммы" },
  { keys: ["?"], label: "Справка по клавишам" },
];

const NAV_SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ["g", "t"], label: "Сегодня" },
  { keys: ["g", "p"], label: "Проекты" },
  { keys: ["g", "f"], label: "Финансы" },
  { keys: ["g", "h"], label: "Часы" },
  { keys: ["g", "s"], label: "Настройки" },
];

function ShortcutList({
  title,
  items,
}: {
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{title}</p>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-4 text-sm">
            <span className="text-text">{item.label}</span>
            <span className="flex shrink-0 items-center gap-1">
              {item.keys.map((key) => (
                <kbd
                  key={key}
                  className="inline-flex min-w-6 items-center justify-center rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-text"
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
  const [open, setOpen] = useState(false);
  const onBeforeOpenRef = useRef(onBeforeOpen);
  onBeforeOpenRef.current = onBeforeOpen;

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
        className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-text"
      >
        <span className="flex items-center gap-3">
          <Keyboard className="h-4 w-4" />
          Клавиши
        </span>
        <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted">
          ?
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen} title="Горячие клавиши" className="max-w-lg">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <ShortcutList title="Действия" items={ACTION_SHORTCUTS} />
            <ShortcutList title="Навигация" items={NAV_SHORTCUTS} />
          </div>
          <p className="border-t border-border pt-3 text-xs text-muted">
            Работают в английской и русской раскладке.
          </p>
        </div>
      </Dialog>
    </>
  );
}
