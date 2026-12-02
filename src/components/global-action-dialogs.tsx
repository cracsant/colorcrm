"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { PaymentDialog, type ProjectOption } from "@/components/forms/payment-dialog";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { OPEN_DIALOG_EVENT, type OpenDialogKind } from "@/lib/events";

/**
 * Глобальные диалоги быстрого создания (+ Проект, + Платёж, + Часы).
 * Живут на уровне AppShell, поэтому кнопки в TopBar и хоткеи n / p / h
 * открываются поверх любого экрана без потери контекста.
 */
export function GlobalActionDialogs({
  clientSuggestions,
  paymentProjects,
  timeProjects,
}: {
  clientSuggestions: string[];
  paymentProjects: ProjectOption[];
  timeProjects: ProjectOption[];
}) {
  const pathname = usePathname();
  const [active, setActive] = useState<OpenDialogKind | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") !== "1") return;
    if (pathname === "/projects") setActive("project");
    else if (pathname === "/finance" && paymentProjects.length > 0) setActive("payment");
    else if (pathname === "/time" && timeProjects.length > 0) setActive("time");
  }, [pathname, paymentProjects.length, timeProjects.length]);

  useEffect(() => {
    function onOpenDialog(event: Event) {
      const custom = event as CustomEvent<OpenDialogKind>;
      const kind = custom.detail;
      if (kind === "payment" && paymentProjects.length === 0) return;
      if (kind === "time" && timeProjects.length === 0) return;
      setActive(kind);
    }

    window.addEventListener(OPEN_DIALOG_EVENT, onOpenDialog);
    return () => window.removeEventListener(OPEN_DIALOG_EVENT, onOpenDialog);
  }, [paymentProjects.length, timeProjects.length]);

  const projectMatch = /^\/projects\/([^/]+)$/.exec(pathname);
  const currentProjectId = projectMatch?.[1];

  const currentPaymentProject = currentProjectId
    ? paymentProjects.find((item) => item.id === currentProjectId)
    : undefined;
  const currentTimeProject = currentProjectId
    ? timeProjects.find((item) => item.id === currentProjectId)
    : undefined;

  return (
    <>
      <ProjectDialog
        clientSuggestions={clientSuggestions}
        open={active === "project"}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
        hideTrigger
      />

      <PaymentDialog
        projects={paymentProjects}
        defaultProjectId={currentPaymentProject?.id}
        defaultCurrency={currentPaymentProject?.currency}
        prefillAmount={
          currentPaymentProject?.debtMinor && currentPaymentProject.debtMinor > 0
            ? currentPaymentProject.debtMinor
            : undefined
        }
        open={active === "payment"}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
        hideTrigger
      />

      <TimeEntryDialog
        projects={timeProjects}
        projectId={currentTimeProject?.id}
        open={active === "time"}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
        hideTrigger
      />
    </>
  );
}
