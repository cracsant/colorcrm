"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import type { ProjectOption } from "@/components/forms/payment-dialog";
import { Input } from "@/components/ui/input";
import { getShortProjectStatusLabel, STATUS_DOT_CLASS } from "@/lib/constants";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const MAX_DROPDOWN_ITEMS = 6;

export function GlobalSearch({ projects = [] }: { projects?: ProjectOption[] }) {
  const { locale, dict } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const urlQuery = pathname === "/projects" ? (searchParams.get("q") ?? "") : "";
  const [draft, setDraft] = useState<{ routeKey: string; value: string } | null>(null);
  const [dropdownState, setDropdownState] = useState<{
    routeKey: string;
    open: boolean;
    activeIndex: number;
  }>({ routeKey, open: false, activeIndex: -1 });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const value = draft && draft.routeKey === routeKey ? draft.value : urlQuery;
  const dropdownOpen = dropdownState.routeKey === routeKey && dropdownState.open;
  const activeIndex = dropdownState.routeKey === routeKey ? dropdownState.activeIndex : -1;

  function setValue(next: string) {
    setDraft({ routeKey, value: next });
  }

  function setDropdownOpen(open: boolean) {
    setDropdownState((prev) => ({
      routeKey,
      open,
      activeIndex: prev.routeKey === routeKey ? prev.activeIndex : -1,
    }));
  }

  function setActiveIndex(next: number | ((prev: number) => number)) {
    setDropdownState((prev) => {
      const current = prev.routeKey === routeKey ? prev.activeIndex : -1;
      const open = prev.routeKey === routeKey ? prev.open : false;
      return {
        routeKey,
        open,
        activeIndex: typeof next === "function" ? next(current) : next,
      };
    });
  }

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

      if (
        event.code === "Slash" &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !typing
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!dropdownOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownState((prev) => ({ ...prev, open: false, activeIndex: -1 }));
      }
    }
    function onDocumentKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Esc" || event.code === "Escape") {
        setDropdownState((prev) => ({ ...prev, open: false, activeIndex: -1 }));
        inputRef.current?.blur();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onDocumentKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onDocumentKeyDown, true);
    };
  }, [dropdownOpen]);

  const trimmed = value.trim();

  const matches = useMemo(() => {
    if (!trimmed) return [];
    const needle = trimmed.toLowerCase();
    const matched: ProjectOption[] = [];
    for (const item of projects) {
      if (
        item.title.toLowerCase().includes(needle) ||
        (item.clientName?.toLowerCase().includes(needle) ?? false)
      ) {
        matched.push(item);
        if (matched.length >= MAX_DROPDOWN_ITEMS) break;
      }
    }
    return matched;
  }, [projects, trimmed]);

  const showDropdown = dropdownOpen && trimmed.length > 0;
  // Последний пункт (индекс === matches.length) — переход на полные результаты в «Проектах».
  const totalNavigable = matches.length + 1;

  function navigateWithQuery(query: string, replace = false) {
    if (pathname === "/projects") {
      const params = new URLSearchParams(searchParams.toString());
      if (query) {
        params.set("q", query);
      } else {
        params.delete("q");
      }
      const qs = params.toString();
      const target = qs ? `/projects?${qs}` : "/projects";
      if (replace) router.replace(target);
      else router.push(target);
      return;
    }

    if (query) {
      router.push(`/projects?q=${encodeURIComponent(query)}`);
    }
  }

  function openProject(projectId: string) {
    setDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    router.push(`/projects/${projectId}`);
  }

  useEffect(() => {
    if (pathname !== "/projects") return;
    const currentQuery = (searchParams.get("q") ?? "").trim();
    const nextQuery = value.trim();
    if (nextQuery === currentQuery) return;

    const timer = window.setTimeout(() => {
      navigateWithQuery(nextQuery, true);
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, pathname]);

  function handleClear() {
    setValue("");
    setDropdownOpen(false);
    setActiveIndex(-1);
    if (pathname === "/projects" && searchParams.has("q")) {
      navigateWithQuery("", true);
    }
    inputRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" || event.key === "Esc" || event.code === "Escape") {
      event.preventDefault();
      setDropdownOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
      return;
    }

    if (!showDropdown) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalNavigable);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalNavigable - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      if (activeIndex < matches.length) {
        openProject(matches[activeIndex].id);
      } else {
        setDropdownOpen(false);
        setActiveIndex(-1);
        navigateWithQuery(trimmed);
      }
    }
  }

  function statusMeta(item: ProjectOption): { dot: string; label: string } {
    if (item.archivedAt != null) {
      if (item.archiveReason === "COMPLETED") {
        return { dot: "bg-success/70", label: dict.projectDetail.badgeCompleted };
      }
      return { dot: "bg-muted/50", label: dict.projectDetail.badgeArchived };
    }
    const st = item.status ?? "DISCUSSION";
    return {
      dot: STATUS_DOT_CLASS[st] ?? "bg-muted",
      label: getShortProjectStatusLabel(st, locale),
    };
  }

  return (
    <div
      ref={containerRef}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
          setDropdownOpen(false);
          setActiveIndex(-1);
        }
      }}
      className="relative min-w-0 w-full max-w-sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setDropdownOpen(false);
          setActiveIndex(-1);
          navigateWithQuery(trimmed);
        }}
      >
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        <Input
          ref={inputRef}
          value={value}
          onFocus={() => {
            if (value.trim().length > 0) setDropdownOpen(true);
          }}
          onChange={(event) => {
            setValue(event.target.value);
            setDropdownOpen(event.target.value.trim().length > 0);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={dict.topBar.searchPlaceholder}
          className="h-8 pl-8 pr-8 text-xs sm:pr-9 sm:text-sm"
          aria-label={dict.topBar.searchAria}
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          role="combobox"
          aria-controls="global-search-results"
        />
        {value.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={dict.topBar.clearSearch}
            title={dict.topBar.clearSearch}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-text"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted sm:inline-block"
          >
            /
          </kbd>
        )}
      </form>

      {showDropdown ? (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-border-strong bg-surface shadow-2xl"
        >
          {matches.length > 0 ? (
            <ul className="divide-y divide-border/50 p-1">
              {matches.map((item, index) => {
                const meta = statusMeta(item);
                const selected = index === activeIndex;
                return (
                  <li key={item.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        openProject(item.id);
                      }}
                      onMouseEnter={() => setActiveIndex(index)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                        selected ? "bg-surface-2 text-text" : "hover:bg-surface-2/70",
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", meta.dot)}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-text">{item.title}</p>
                          {item.clientName ? (
                            <p className="truncate text-xs text-muted">{item.clientName}</p>
                          ) : null}
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">{meta.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-2.5 text-xs text-muted">{dict.topBar.searchNoResults}</p>
          )}

          <div className="border-t border-border/70 p-1">
            <button
              type="button"
              role="option"
              aria-selected={activeIndex === matches.length}
              onMouseDown={(event) => {
                event.preventDefault();
                setDropdownOpen(false);
                setActiveIndex(-1);
                navigateWithQuery(trimmed);
              }}
              onMouseEnter={() => setActiveIndex(matches.length)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted transition-colors hover:text-text",
                activeIndex === matches.length ? "bg-surface-2 text-text" : "hover:bg-surface-2/60",
              )}
            >
              <span className="truncate">{dict.topBar.searchAllResults(trimmed)}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
