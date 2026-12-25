export type ProjectOptionGroup = "active" | "debt" | "other";

export type ProjectOption = {
  id: string;
  title: string;
  clientName?: string | null;
  status?: string;
  currency: string;
  archivedAt?: number | null;
  archiveReason?: string | null;
  group?: ProjectOptionGroup;
  earnedMinor?: number;
  debtMinor?: number;
  billingType?: string;
  hourlyRateMinor?: number | null;
};

export function filterProjectOptions(
  options: readonly ProjectOption[],
  mode: "all" | "payment" | "time" = "all",
  includeProjectId?: string,
): ProjectOption[] {
  if (mode === "payment") {
    return options.filter(
      (item) => item.group === "active" || item.group === "debt" || item.id === includeProjectId,
    );
  }
  if (mode === "time") {
    return options.filter(
      (item) =>
        item.group === "active" ||
        item.archiveReason === "COMPLETED" ||
        item.id === includeProjectId,
    );
  }
  return [...options];
}

export function appendProjectOptionIfMissing(
  options: readonly ProjectOption[],
  knownIds: ReadonlySet<string>,
  fallback: ProjectOption | undefined,
): ProjectOption[] {
  if (!fallback || knownIds.has(fallback.id)) return options as ProjectOption[];
  return [...options, fallback];
}
