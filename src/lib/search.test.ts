import { describe, expect, it } from "vitest";
import {
  extractNoteSnippet,
  highlightMatches,
  matchesProjectQuery,
  rankSearchProjects,
  tokenizeQuery,
  type SearchableProject,
} from "./search";

describe("tokenizeQuery", () => {
  it("splits by whitespace, lowercases, and deduplicates tokens", () => {
    expect(tokenizeQuery("  Ветер   Кадр  ветер ")).toEqual(["ветер", "кадр"]);
    expect(tokenizeQuery("   ")).toEqual([]);
  });
});

describe("matchesProjectQuery", () => {
  const project = {
    title: "Реклама «Ветер»",
    clientName: "Студия «Кадр»",
    notes: "Использовать Kodak 2383 LUT и референс от режиссёра",
  };

  it("matches single and multi-word queries across title, client, and notes in any order", () => {
    expect(matchesProjectQuery(project, "")).toBe(true);
    expect(matchesProjectQuery(project, "ветер")).toBe(true);
    expect(matchesProjectQuery(project, "кадр ветер")).toBe(true);
    expect(matchesProjectQuery(project, "2383 кадр")).toBe(true);
    expect(matchesProjectQuery(project, "режиссёра реклама")).toBe(true);
  });

  it("rejects when any token is missing", () => {
    expect(matchesProjectQuery(project, "ветер несуществующий")).toBe(false);
    expect(matchesProjectQuery({ title: "Клип", clientName: null, notes: null }, "lut")).toBe(
      false,
    );
  });
});

describe("rankSearchProjects", () => {
  const projects: SearchableProject[] = [
    {
      id: "arch",
      title: "Ветер архивный",
      clientName: "Студия А",
      notes: null,
      status: "DISCUSSION",
      archivedAt: 100,
      archiveReason: "CANCELLED",
    },
    {
      id: "comp",
      title: "Ветер завершённый",
      clientName: "Студия Б",
      notes: null,
      status: "DELIVERY",
      archivedAt: 200,
      archiveReason: "COMPLETED",
    },
    {
      id: "note-match",
      title: "Другой фильм",
      clientName: "Бренд X",
      notes: "Референс как в проекте Ветер с тёплой палитрой",
      status: "IN_PROGRESS",
      archivedAt: null,
      archiveReason: null,
    },
    {
      id: "client-match",
      title: "Документалка",
      clientName: "Ветер Продакшн",
      notes: null,
      status: "IN_PROGRESS",
      archivedAt: null,
      archiveReason: null,
    },
    {
      id: "title-mid",
      title: "Реклама «Ветер»",
      clientName: "Студия «Кадр»",
      notes: null,
      status: "IN_PROGRESS",
      archivedAt: null,
      archiveReason: null,
    },
    {
      id: "title-prefix",
      title: "Ветер перемен",
      clientName: null,
      notes: null,
      status: "IN_PROGRESS",
      archivedAt: null,
      archiveReason: null,
    },
  ];

  it("ranks active above completed above archive, and prefix > title > client > notes", () => {
    const ranked = rankSearchProjects(projects, "ветер");
    expect(ranked.map((r) => r.item.id)).toEqual([
      "title-prefix",
      "title-mid",
      "client-match",
      "note-match",
      "comp",
      "arch",
    ]);

    const noteHit = ranked.find((r) => r.item.id === "note-match");
    expect(noteHit?.matchedInNotes).toBe(true);
    expect(noteHit?.noteSnippet).toContain("Ветер");

    const titleHit = ranked.find((r) => r.item.id === "title-prefix");
    expect(titleHit?.matchedInNotes).toBe(false);
    expect(titleHit?.noteSnippet).toBeNull();
  });

  it("returns empty array for empty or non-matching queries", () => {
    expect(rankSearchProjects(projects, "   ")).toEqual([]);
    expect(rankSearchProjects(projects, "неизвестно")).toEqual([]);
  });
});

describe("extractNoteSnippet", () => {
  it("extracts a bounded snippet around the matching token", () => {
    const longNote =
      "Очень длинное описание проекта с техническими требованиями по формату ProRes 4444 и специальным LUT Kodak 2383 для ночных сцен финала.";
    const snippet = extractNoteSnippet(longNote, ["kodak"], 50);
    expect(snippet).not.toBeNull();
    expect(snippet!).toContain("Kodak");
    expect(snippet!.length).toBeLessThanOrEqual(55);
  });
});

describe("highlightMatches", () => {
  it("highlights multiple tokens case-insensitively and safely escapes regex chars", () => {
    const parts = highlightMatches("Клип (2026) — Ветер", ["(2026)", "ветер"]);
    expect(parts).toEqual([
      { text: "Клип ", match: false },
      { text: "(2026)", match: true },
      { text: " — ", match: false },
      { text: "Ветер", match: true },
    ]);
  });
});
