"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "colorcrm:hide-money";
const COOKIE_NAME = "crm_hide_money";

function writeHideMoneyState(next: boolean): void {
  document.documentElement.dataset.hideMoney = next ? "true" : "false";
  try {
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // Игнорируем ошибку записи в localStorage.
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_NAME}=${next ? "1" : "0"}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function HideMoneyToggle({ initialHidden = false }: { initialHidden?: boolean }) {
  const { dict } = useI18n();
  const [hidden, setHidden] = useState(initialHidden);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "1" || stored === "0") {
        const flag = stored === "1";
        setHidden(flag);
        writeHideMoneyState(flag);
      } else {
        document.documentElement.dataset.hideMoney = initialHidden ? "true" : "false";
      }
    } catch {
      // Игнорируем ошибку доступа к localStorage.
    }
  }, [initialHidden]);

  const toggle = useCallback(() => {
    setHidden((prev) => {
      const next = !prev;
      writeHideMoneyState(next);
      return next;
    });
  }, []);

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

      if (typing) return;

      if (
        event.code === "KeyM" &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        event.preventDefault();
        toggle();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={toggle}
      aria-pressed={hidden}
      aria-label={hidden ? dict.topBar.showMoney : dict.topBar.hideMoney}
      title={`${hidden ? dict.topBar.showMoney : dict.topBar.hideMoney} (Shift+M)`}
      className={cn(
        "w-8 border px-0",
        hidden
          ? "border-accent/50 bg-accent/15 text-accent hover:bg-accent/20 hover:text-accent"
          : "border-transparent",
      )}
    >
      {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </Button>
  );
}
