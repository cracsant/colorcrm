import { Badge } from "@/components/ui/badge";

export const PROJECT_STATUS_LABEL: Record<string, string> = {
  LEAD: "Лид",
  QUOTED: "Смета",
  APPROVED: "Согласовано",
  IN_PROGRESS: "В работе",
  REVIEW: "На ревью",
  REVISIONS: "Правки",
  DELIVERED: "Сдан",
  PAID: "Оплачен",
  CLOSED: "Закрыт",
  ON_HOLD: "Пауза",
  CANCELLED: "Отменён",
};

const STATUS_VARIANT: Record<string, "default" | "accent" | "success" | "warning" | "danger"> = {
  LEAD: "default",
  QUOTED: "default",
  APPROVED: "accent",
  IN_PROGRESS: "accent",
  REVIEW: "warning",
  REVISIONS: "warning",
  DELIVERED: "success",
  PAID: "success",
  CLOSED: "default",
  ON_HOLD: "default",
  CANCELLED: "danger",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "default"}>
      {PROJECT_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}
