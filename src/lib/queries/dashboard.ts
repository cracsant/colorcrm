import { buildDashboardData, type DashboardBuckets, type DebtTotal } from "@/lib/dashboard-logic";
import { getProjectSummaries, type ProjectSummary } from "./projects";

export type { DebtTotal };
export type DashboardData = DashboardBuckets<ProjectSummary>;

export function getDashboard(): DashboardData {
  return buildDashboardData(getProjectSummaries());
}
