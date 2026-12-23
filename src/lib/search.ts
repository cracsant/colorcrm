export type SearchableProject = {
  id: string;
  title: string;
  clientName?: string | null;
  notes?: string | null;
  status?: string;
  archivedAt?: number | null;
  archiveReason?: string | null;
};

export type RankedSearchMatch<T extends SearchableProject> = {
  item: T;
  matchedInNotes: boolean;
  noteSnippet: string | null;
};

/** Разбивает поисковый запрос на уникальные непустые слова в нижнем регистре. */
export function tokenizeQuery(raw: string): string[] {
  const parts = raw
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);
  return [...new Set(parts)];
}

/**
 * Единое правило совпадения для дропдауна `GlobalSearch` и серверного `listProjects`:
 * каждое слово запроса должно встречаться в названии, заказчике или заметках.
 */
export function matchesProjectQuery(
  project: { title: string; clientName?: string | null; notes?: string | null },
  query: string,
): boolean {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return true;

  const title = project.title.toLowerCase();
  const client = project.clientName?.toLowerCase() ?? "";
  const notes = project.notes?.toLowerCase() ?? "";

  return tokens.every(
    (token) => title.includes(token) || client.includes(token) || notes.includes(token),
  );
}

/** Короткий фрагмент заметки вокруг первого совпавшего слова. */
export function extractNoteSnippet(
  notes: string | null | undefined,
  tokens: readonly string[],
  maxLength = 72,
): string | null {
  if (!notes || tokens.length === 0) return null;
  const collapsed = notes.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;

  const lower = collapsed.toLowerCase();
  let matchIndex = -1;
  for (const token of tokens) {
    const idx = lower.indexOf(token);
    if (idx !== -1 && (matchIndex === -1 || idx < matchIndex)) {
      matchIndex = idx;
    }
  }
  if (matchIndex === -1) return null;

  if (collapsed.length <= maxLength) return collapsed;

  const contextBefore = 20;
  let start = Math.max(0, matchIndex - contextBefore);
  if (start > 0) {
    const spaceAfter = collapsed.indexOf(" ", start);
    if (spaceAfter !== -1 && spaceAfter < matchIndex) {
      start = spaceAfter + 1;
    }
  }

  let end = Math.min(collapsed.length, start + maxLength);
  if (end < collapsed.length) {
    const lastSpace = collapsed.lastIndexOf(" ", end);
    if (lastSpace > matchIndex) {
      end = lastSpace;
    }
  }

  const prefix = start > 0 ? "…" : "";
  const suffix = end < collapsed.length ? "…" : "";
  return `${prefix}${collapsed.slice(start, end).trim()}${suffix}`;
}

function projectGroupRank(project: SearchableProject): number {
  if (project.archivedAt == null) return 0;
  if (project.archiveReason === "COMPLETED") return 1;
  return 2;
}

function startsAnyWord(haystack: string, needle: string): boolean {
  if (haystack.startsWith(needle)) return true;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[\\s«»"'(\\-—/])${escaped}`).test(haystack);
}

/**
 * Ранжирует совпавшие проекты для мгновенного дропдауна:
 * 1) группа: Активные → Завершённые → Архив;
 * 2) точность: префикс названия → слова в названии → название + заказчик → заметки;
 * 3) алфавит для стабильного порядка.
 */
export function rankSearchProjects<T extends SearchableProject>(
  projects: readonly T[],
  query: string,
): RankedSearchMatch<T>[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];
  const normalizedQuery = tokens.join(" ");

  const scored: Array<{
    match: RankedSearchMatch<T>;
    groupRank: number;
    fieldRank: number;
  }> = [];

  for (const item of projects) {
    const title = item.title.toLowerCase();
    const client = item.clientName?.toLowerCase() ?? "";
    const notes = item.notes?.toLowerCase() ?? "";

    let allMatch = true;
    let allInTitle = true;
    let allInTitleOrClient = true;
    let anyWordStartInTitle = false;

    for (const token of tokens) {
      const inTitle = title.includes(token);
      const inClient = client.includes(token);
      const inNotes = notes.includes(token);

      if (!inTitle && !inClient && !inNotes) {
        allMatch = false;
        break;
      }
      if (!inTitle) allInTitle = false;
      else if (startsAnyWord(title, token)) anyWordStartInTitle = true;

      if (!inTitle && !inClient) allInTitleOrClient = false;
    }

    if (!allMatch) continue;

    let fieldRank: number;
    if (title.startsWith(normalizedQuery)) {
      fieldRank = 0;
    } else if (allInTitle && anyWordStartInTitle) {
      fieldRank = 1;
    } else if (allInTitle) {
      fieldRank = 2;
    } else if (allInTitleOrClient) {
      fieldRank = 3;
    } else {
      fieldRank = 4;
    }

    const matchedInNotes = !allInTitleOrClient;
    scored.push({
      match: {
        item,
        matchedInNotes,
        noteSnippet: matchedInNotes ? extractNoteSnippet(item.notes, tokens) : null,
      },
      groupRank: projectGroupRank(item),
      fieldRank,
    });
  }

  scored.sort((a, b) => {
    if (a.groupRank !== b.groupRank) return a.groupRank - b.groupRank;
    if (a.fieldRank !== b.fieldRank) return a.fieldRank - b.fieldRank;
    return a.match.item.title.localeCompare(b.match.item.title, "ru", { sensitivity: "base" });
  });

  return scored.map((entry) => entry.match);
}

/** Разбивает текст на обычные и подсвеченные сегменты без HTML-инъекций. */
export function highlightMatches(
  text: string,
  tokens: readonly string[],
): Array<{ text: string; match: boolean }> {
  if (!text || tokens.length === 0) return [{ text, match: false }];

  const escaped = [...tokens]
    .filter((token) => token.length > 0)
    .sort((a, b) => b.length - a.length)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (escaped.length === 0) return [{ text, match: false }];

  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  const segments: Array<{ text: string; match: boolean }> = [];
  let lastIndex = 0;

  for (const match of text.matchAll(re)) {
    const start = match.index ?? 0;
    const value = match[0];
    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start), match: false });
    }
    if (value.length > 0) {
      segments.push({ text: value, match: true });
    }
    lastIndex = start + value.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), match: false });
  }

  return segments.length > 0 ? segments : [{ text, match: false }];
}
