import { describe, expect, it } from "vitest";
import { isBackupName } from "./backup";

describe("isBackupName", () => {
  it("accepts legacy timestamp format without milliseconds", () => {
    expect(isBackupName("crm-2026-11-11T10-54-27.db")).toBe(true);
  });

  it("accepts new timestamp format with milliseconds", () => {
    expect(isBackupName("crm-2026-11-11_10-54-27-123.db")).toBe(true);
  });

  it("accepts safety backup names", () => {
    expect(isBackupName("crm-before-restore-2026-11-11_10-54-27-123.db")).toBe(true);
  });

  it("rejects path traversal and non-db extensions", () => {
    expect(isBackupName("../crm-2026-11-11.db")).toBe(false);
    expect(isBackupName("foo/bar.db")).toBe(false);
    expect(isBackupName("crm-2026-11-11.txt")).toBe(false);
  });
});
