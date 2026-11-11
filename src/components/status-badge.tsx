import { Badge } from "@/components/ui/badge";
import { PROJECT_STATUS_LABEL } from "@/lib/constants";

export { PROJECT_STATUS_LABEL };

const STATUS_VARIANT: Record<string, "default" | "accent" | "success" | "warning" | "danger"> = {
  DISCUSSION: "default",
  AWAITING_MATERIAL: "warning",
  IN_PROGRESS: "accent",
  REVIEW: "warning",
  REVISIONS: "warning",
  DELIVERY: "success",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "default"}>
      {PROJECT_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}
