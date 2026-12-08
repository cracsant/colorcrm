import { buildDashboardData, type DashboardBuckets } from "@/lib/dashboard-logic";
import { getProjectSummaries, type ProjectSummary } from "./projects";

type DashboardData = DashboardBuckets<ProjectSummary>;

export function getDashboard(): DashboardData {
  return buildDashboardData(getProjectSummaries());
}
