import { describe, expect, it } from "vitest";
import {
  MAX_DURATION_MINUTES,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_REVISION_ROUND,
  MAX_TITLE_LENGTH,
  MAX_UNITS_LABEL_LENGTH,
  MAX_UNITS_TOTAL,
  closeProjectSchema,
  extraSchema,
  getValidationSchemas,
  isValidIsoDate,
  paymentSchema,
  projectSchema,
  projectUnitsSchema,
  revisionSchema,
  timeEntrySchema,
  updateProjectNotesSchema,
  updateRevisionSchema,
} from "./index";
import { MAX_HOURS_PER_ENTRY } from "@/lib/money";

describe("isValidIsoDate", () => {
  it("accepts valid calendar dates including leap day", () => {
    expect(isValidIsoDate("2026-11-11")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
  });

  it("rejects impossible calendar dates and malformed strings", () => {
    expect(isValidIsoDate("2026-02-31")).toBe(false);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("2026-11-1")).toBe(false);
    expect(isValidIsoDate("not-a-date")).toBe(false);
  });
});

describe("projectSchema", () => {
  const base = {
    title: "Реклама",
    type: "AD",
    status: "DISCUSSION",
    currency: "RUB",
    entityType: "INDIVIDUAL",
    billingType: "FIXED",
    deadlineMode: "UNKNOWN",
    paymentMode: "UNKNOWN",
  };

  it("accepts minimal valid project", () => {
    const res = projectSchema.safeParse(base);
    expect(res.success).toBe(true);
  });

  it("requires deadline when deadlineMode is DATE", () => {
    const res = projectSchema.safeParse({ ...base, deadlineMode: "DATE", deadline: "" });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.some((issue) => issue.path.join(".") === "deadline")).toBe(true);
    }
  });

  it("requires paymentDueDate when paymentMode is DATE", () => {
    const res = projectSchema.safeParse({
      ...base,
      paymentMode: "DATE",
      paymentDueDate: "",
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.some((issue) => issue.path.join(".") === "paymentDueDate")).toBe(
        true,
      );
    }
  });

  it("rejects unitsTotal = 0 and accepts >= 1", () => {
    expect(projectSchema.safeParse({ ...base, unitsTotal: "0" }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, unitsTotal: "1" }).success).toBe(true);
  });

  it("rejects invalid calendar dates", () => {
    expect(
      projectSchema.safeParse({ ...base, deadlineMode: "DATE", deadline: "2026-02-31" }).success,
    ).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, paymentMode: "DATE", paymentDueDate: "2026-02-31" })
        .success,
    ).toBe(false);
  });

  it("enforces upper bounds on durationMinutes and unitsTotal", () => {
    expect(
      projectSchema.safeParse({ ...base, durationMinutes: String(MAX_DURATION_MINUTES + 1) })
        .success,
    ).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, unitsTotal: String(MAX_UNITS_TOTAL + 1) }).success,
    ).toBe(false);
    expect(
      projectUnitsSchema.safeParse({ projectId: "p1", unitsDone: String(MAX_UNITS_TOTAL + 1) })
        .success,
    ).toBe(false);
  });

  it("enforces field length limits", () => {
    expect(
      projectSchema.safeParse({ ...base, title: "a".repeat(MAX_TITLE_LENGTH + 1) }).success,
    ).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, clientName: "a".repeat(MAX_NAME_LENGTH + 1) }).success,
    ).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, unitsLabel: "a".repeat(MAX_UNITS_LABEL_LENGTH + 1) })
        .success,
    ).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, notes: "a".repeat(MAX_NOTE_LENGTH + 1) }).success,
    ).toBe(false);
  });
});

describe("paymentSchema", () => {
  const base = {
    projectId: "p1",
    amount: "50000",
    currency: "RUB",
    paidAt: "2026-11-11",
    method: "TRANSFER",
  };

  it("accepts valid payment with optional fxRate and note", () => {
    expect(paymentSchema.safeParse(base).success).toBe(true);
    expect(
      paymentSchema.safeParse({ ...base, currency: "USD", fxRate: "90", note: "Аванс" }).success,
    ).toBe(true);
  });

  it("rejects empty projectId or empty amount", () => {
    expect(paymentSchema.safeParse({ ...base, projectId: "" }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, amount: "   " }).success).toBe(false);
  });

  it("rejects invalid paidAt calendar date", () => {
    expect(paymentSchema.safeParse({ ...base, paidAt: "2026-02-31" }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, paidAt: "" }).success).toBe(false);
  });

  it("rejects unsupported currency/method and overly long note", () => {
    expect(paymentSchema.safeParse({ ...base, currency: "GBP" }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, method: "BARTER" }).success).toBe(false);
    expect(
      paymentSchema.safeParse({ ...base, note: "a".repeat(MAX_NOTE_LENGTH + 1) }).success,
    ).toBe(false);
  });
});

describe("extraSchema", () => {
  const base = {
    projectId: "p1",
    title: "Доп. минуты",
    amount: "15000",
    date: "2026-11-11",
  };

  it("accepts valid extra", () => {
    expect(extraSchema.safeParse(base).success).toBe(true);
  });

  it("rejects empty title, empty amount, and invalid date", () => {
    expect(extraSchema.safeParse({ ...base, title: "   " }).success).toBe(false);
    expect(extraSchema.safeParse({ ...base, amount: "" }).success).toBe(false);
    expect(extraSchema.safeParse({ ...base, date: "2026-02-31" }).success).toBe(false);
  });

  it("enforces title and note length limits", () => {
    expect(
      extraSchema.safeParse({ ...base, title: "a".repeat(MAX_TITLE_LENGTH + 1) }).success,
    ).toBe(false);
    expect(extraSchema.safeParse({ ...base, note: "a".repeat(MAX_NOTE_LENGTH + 1) }).success).toBe(
      false,
    );
  });
});

describe("timeEntrySchema", () => {
  const base = {
    projectId: "p1",
    date: "2026-11-11",
    hours: "2.5",
  };

  it("accepts valid hours within bounds including comma decimals", () => {
    expect(timeEntrySchema.safeParse(base).success).toBe(true);
    expect(timeEntrySchema.safeParse({ ...base, hours: "0,25" }).success).toBe(true);
    expect(timeEntrySchema.safeParse({ ...base, hours: String(MAX_HOURS_PER_ENTRY) }).success).toBe(
      true,
    );
  });

  it("rejects zero, negative, and excessive hours", () => {
    expect(timeEntrySchema.safeParse({ ...base, hours: "0" }).success).toBe(false);
    expect(timeEntrySchema.safeParse({ ...base, hours: "-1" }).success).toBe(false);
    expect(
      timeEntrySchema.safeParse({ ...base, hours: String(MAX_HOURS_PER_ENTRY + 1) }).success,
    ).toBe(false);
  });

  it("rejects invalid date and overly long note", () => {
    expect(timeEntrySchema.safeParse({ ...base, date: "2026-02-31" }).success).toBe(false);
    expect(
      timeEntrySchema.safeParse({ ...base, note: "a".repeat(MAX_NOTE_LENGTH + 1) }).success,
    ).toBe(false);
  });
});

describe("revisionSchema", () => {
  const base = {
    projectId: "p1",
    roundNumber: "1",
    isPaid: "0",
  };

  it("accepts valid revision", () => {
    expect(revisionSchema.safeParse(base).success).toBe(true);
    expect(revisionSchema.safeParse({ ...base, isPaid: "1", note: "По тону" }).success).toBe(true);
  });

  it("rejects roundNumber <= 0, non-integer roundNumber, and invalid isPaid", () => {
    expect(revisionSchema.safeParse({ ...base, roundNumber: "0" }).success).toBe(false);
    expect(revisionSchema.safeParse({ ...base, roundNumber: "-2" }).success).toBe(false);
    expect(revisionSchema.safeParse({ ...base, roundNumber: "1.5" }).success).toBe(false);
    expect(
      revisionSchema.safeParse({ ...base, roundNumber: String(MAX_REVISION_ROUND + 1) }).success,
    ).toBe(false);
    expect(revisionSchema.safeParse({ ...base, isPaid: "true" }).success).toBe(false);
  });

  it("rejects overly long note", () => {
    expect(
      revisionSchema.safeParse({ ...base, note: "a".repeat(MAX_NOTE_LENGTH + 1) }).success,
    ).toBe(false);
  });
});

describe("new Stage 1A schemas", () => {
  it("validates closeProjectSchema", () => {
    expect(
      closeProjectSchema.safeParse({
        id: "p1",
        recordPayment: true,
        method: "CRYPTO",
        paidAt: "2026-11-11",
      }).success,
    ).toBe(true);
    expect(
      closeProjectSchema.safeParse({ id: "p1", recordPayment: true, paidAt: "2026-02-31" }).success,
    ).toBe(false);
    expect(closeProjectSchema.safeParse({ id: "" }).success).toBe(false);
  });

  it("validates updateProjectNotesSchema", () => {
    expect(updateProjectNotesSchema.safeParse({ id: "p1", notes: "Заметка" }).success).toBe(true);
    expect(updateProjectNotesSchema.safeParse({ id: "p1", notes: "a".repeat(2001) }).success).toBe(
      false,
    );
  });

  it("validates updateRevisionSchema", () => {
    expect(
      updateRevisionSchema.safeParse({
        id: "r1",
        projectId: "p1",
        roundNumber: "2",
        isPaid: "1",
        note: "Доп",
      }).success,
    ).toBe(true);
  });

  it("localizes Zod validation messages for English locale", () => {
    const enSchemas = getValidationSchemas("en");
    const invalidProject = enSchemas.projectSchema.safeParse({
      title: "",
      type: "AD",
      status: "DISCUSSION",
      billingType: "FIXED",
      currency: "USD",
      entityType: "INDIVIDUAL",
      deadlineMode: "FLOATING",
      paymentMode: "FLOATING",
    });
    expect(invalidProject.success).toBe(false);
    if (!invalidProject.success) {
      const msg = invalidProject.error.issues[0]?.message ?? "";
      expect(msg).not.toMatch(/[А-Яа-яЁё]/);
      expect(msg.length).toBeGreaterThan(0);
    }
  });
});
