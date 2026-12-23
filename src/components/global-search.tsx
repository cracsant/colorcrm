"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getShortProjectStatusLabel, STATUS_DOT_CLASS } from "@/lib/constants";
import { useI18n } from "@/lib/i18n/client";
import type { SearchProjectItem } from "@/lib/queries/projects";
import { highlightMatches, rankSearchProjects, tokenizeQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

const MAX_DROPDOWN_ITEMS = 6;
const PROJECTS_FILTER_DEBOUNCE_MS = 300;

function HighlightedText({ text, tokens }: { text: string; tokens: readonly string[] }) {
  const segments = highlightMatches(text, tokens);
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rounded-xs bg-accent/25 px-0.5 text-text">
            {segment.text}
          </mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}

type DraftState = {
  pathname: string;
  /** Значения ?q=, которые мы сами видели/отправили в этой сессии ввода. */
  ownedUrlQueries: string[];
  value: string;
};

type DropdownState = {
  /** Привязано только к pathname (не к searchParams!), чтобы обновление ?q= не закрывало дропдаун. */
  pathname: string;
  open: boolean;
  activeIndex: number;
};

export function GlobalSearch({ projects = [] }: { projects?: SearchProjectItem[] }) {
  const { locale, dict } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = pathname === "/projects" ? (searchParams.get("q") ?? "") : "";

  const [draft, setDraft] = useState<DraftState | null>(null);
  const [dropdownState, setDropdownState] = useState<DropdownState>({
    pathname,
    open: false,
    activeIndex: -1,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isDraftOwned =
    draft !== null &&
    draft.pathname === pathname &&
    (pathname !== "/projects" || draft.ownedUrlQueries.includes(urlQuery));

  const inputValue = isDraftOwned ? draft.value : urlQuery;
  const isOpen = dropdownState.pathname === pathname && dropdownState.open;
  const activeIndex = dropdownState.pathname === pathname ? dropdownState.activeIndex : -1;

  function setDropdownOpen(open: boolean) {
    setDropdownState((prev) => ({
      pathname,
      open,
      activeIndex: prev.pathname === pathname ? prev.activeIndex : -1,
    }));
  }

  function setActiveIndex(next: number | ((prev: number) => number)) {
    setDropdownState((prev) => {
      const current = prev.pathname === pathname ? prev.activeIndex : -1;
      const open = prev.pathname === pathname ? prev.open : false;
      return {
        pathname,
        open,
        activeIndex: typeof next === "function" ? next(current) : next,
      };
    });
  }

  function closeDropdown(releaseSyncedDraft = false) {
    setDropdownState({ pathname, open: false, activeIndex: -1 });
    if (releaseSyncedDraft) {
      setDraft((prev) => {
        if (!prev || prev.pathname !== pathname) return null;
        return prev.value.trim() === urlQuery ? null : prev;
      });
    }
  }

  // Глобальный хоткей `/` для фокуса на поиске.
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
        inputRef.current?.select();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Надёжное закрытие по тапу/клику снаружи (pointerdown работает и на iOS Safari) и по Escape.
  useEffect(() => {
    if (!isOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        closeDropdown(true);
      }
    }
    function onDocumentKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Esc" || event.code === "Escape") {
        closeDropdown(true);
        inputRef.current?.blur();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onDocumentKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onDocumentKeyDown, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pathname, urlQuery]);

  const trimmed = inputValue.trim();
  const tokens = useMemo(() => tokenizeQuery(trimmed), [trimmed]);
  const allMatches = useMemo(
    () => (trimmed ? rankSearchProjects(projects, trimmed) : []),
    [projects, trimmed],
  );
  const visibleMatches = useMemo(() => allMatches.slice(0, MAX_DROPDOWN_ITEMS), [allMatches]);

  const showDropdown = isOpen && trimmed.length > 0;
  const hasFooterAction = allMatches.length > 0;
  const totalNavigable = visibleMatches.length + (hasFooterAction ? 1 : 0);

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
    setDropdownState({ pathname, open: false, activeIndex: -1 });
    setDraft(null);
    inputRef.current?.blur();
    router.push(`/projects/${projectId}`);
  }

  // На странице «Проекты» мягко фильтруем канбан/таблицу на фоне,
  // не закрывая дропдаун и не сбрасывая ввод пользователя.
  useEffect(() => {
    if (pathname !== "/projects") return;
    if (trimmed === urlQuery) return;

    const timer = window.setTimeout(() => {
      setDraft((prev) => {
        if (!prev || prev.pathname !== pathname) return prev;
        if (prev.ownedUrlQueries.includes(trimmed)) return prev;
        return {
          ...prev,
          ownedUrlQueries: [...prev.ownedUrlQueries, trimmed],
        };
      });
      navigateWithQuery(trimmed, true);
    }, PROJECTS_FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmed, pathname, urlQuery]);

  function handleClear() {
    setDraft({ pathname, ownedUrlQueries: [urlQuery, ""], value: "" });
    setDropdownState({ pathname, open: false, activeIndex: -1 });
    if (pathname === "/projects" && searchParams.has("q")) {
      navigateWithQuery("", true);
    }
    inputRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" || event.key === "Esc" || event.code === "Escape") {
      event.preventDefault();
      closeDropdown(true);
      inputRef.current?.blur();
      return;
    }

    if (!showDropdown || totalNavigable === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalNavigable);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalNavigable - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      if (activeIndex < visibleMatches.length) {
        openProject(visibleMatches[activeIndex].item.id);
      } else {
        closeDropdown(true);
        navigateWithQuery(trimmed);
      }
    }
  }

  function statusMeta(item: SearchProjectItem): { dot: string; label: string } {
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
          closeDropdown(true);
        }
      }}
      className="relative min-w-0 w-full max-w-sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          closeDropdown(true);
          navigateWithQuery(trimmed);
        }}
      >
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        <Input
          ref={inputRef}
          value={inputValue}
          onFocus={() => {
            if (inputValue.trim().length > 0) setDropdownOpen(true);
          }}
          onChange={(event) => {
            const next = event.target.value;
            setDraft((prev) => {
              const prevQueries =
                prev && prev.pathname === pathname ? prev.ownedUrlQueries : [urlQuery];
              const ownedUrlQueries = prevQueries.includes(urlQuery)
                ? prevQueries
                : [...prevQueries, urlQuery];
              return { pathname, ownedUrlQueries, value: next };
            });
            setDropdownOpen(next.trim().length > 0);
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
        {inputValue.length > 0 ? (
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
          {visibleMatches.length > 0 ? (
            <ul className="divide-y divide-border/50 p-1">
              {visibleMatches.map((entry, index) => {
                const { item, noteSnippet } = entry;
                const meta = statusMeta(item);
                const selected = index === activeIndex;
                return (
                  <li key={item.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onPointerDown={(event) => {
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
                          <p className="truncate text-sm font-medium text-text">
                            <HighlightedText text={item.title} tokens={tokens} />
                          </p>
                          {item.clientName ? (
                            <p className="truncate text-xs text-muted">
                              <HighlightedText text={item.clientName} tokens={tokens} />
                            </p>
                          ) : null}
                          {noteSnippet ? (
                            <p className="mt-0.5 truncate text-[11px] text-muted/90">
                              <span className="text-muted/70">
                                {dict.topBar.searchMatchedInNotes}{" "}
                              </span>
                              <HighlightedText text={noteSnippet} tokens={tokens} />
                            </p>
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

          {hasFooterAction ? (
            <div className="border-t border-border/70 p-1">
              <button
                type="button"
                role="option"
                aria-selected={activeIndex === visibleMatches.length}
                onPointerDown={(event) => {
                  event.preventDefault();
                  closeDropdown(true);
                  navigateWithQuery(trimmed);
                }}
                onMouseEnter={() => setActiveIndex(visibleMatches.length)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted transition-colors hover:text-text",
                  activeIndex === visibleMatches.length
                    ? "bg-surface-2 text-text"
                    : "hover:bg-surface-2/60",
                )}
              >
                <span className="truncate">
                  {dict.topBar.searchAllResults(trimmed, allMatches.length)}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
