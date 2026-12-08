"use client";

import { useI18n } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const OPTIONS: Array<{ code: Locale; short: string }> = [
  { code: "ru", short: "RU" },
  { code: "en", short: "EN" },
];

export function LanguageSwitcher({
  variant = "segmented",
  className,
}: {
  variant?: "segmented" | "compact";
  className?: string;
}) {
  const { locale, dict, setLocale, pendingLocale } = useI18n();
  const displayLocale = pendingLocale ?? locale;

  if (variant === "compact") {
    return (
      <div
        role="group"
        aria-label={dict.settings.languageLabel}
        className={cn(
          "inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-xs",
          className,
        )}
      >
        {OPTIONS.map((item) => {
          const active = displayLocale === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setLocale(item.code)}
              aria-pressed={active}
              disabled={pendingLocale !== null}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors disabled:opacity-80",
                active ? "bg-surface-3 text-text shadow-xs" : "text-muted hover:text-text",
              )}
            >
              {item.short}
            </button>
          );
        })}
      </div>
    );
  }

  const labels: Record<Locale, string> = {
    ru: dict.settings.languageRu,
    en: dict.settings.languageEn,
  };

  return (
    <div
      role="group"
      aria-label={dict.settings.languageLabel}
      className={cn("inline-flex rounded-xl border border-border bg-bg p-1", className)}
    >
      {OPTIONS.map((item) => {
        const active = displayLocale === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLocale(item.code)}
            aria-pressed={active}
            disabled={pendingLocale !== null}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-medium transition-all disabled:opacity-80",
              active
                ? "bg-surface-2 text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted hover:text-text",
            )}
          >
            {labels[item.code]}
          </button>
        );
      })}
    </div>
  );
}
