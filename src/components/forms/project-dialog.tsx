"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createProject, updateProject } from "@/lib/actions/projects";
import { PROJECT_STATUSES, PROJECT_TYPES, PROJECT_TYPE_LABEL } from "@/lib/constants";
import type { Client, Project } from "@/lib/db/schema";
import { PROJECT_STATUS_LABEL } from "@/components/status-badge";
import { CURRENCIES } from "@/lib/money";

export function ProjectDialog({
  clients,
  project,
  defaultClientId,
  defaultOpen = false,
  triggerLabel,
}: {
  clients: Client[];
  project?: Project;
  defaultClientId?: string;
  defaultOpen?: boolean;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const action = project ? updateProject : createProject;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      setOpen(false);
      toast.success(project ? "Проект обновлён" : "Проект создан");
    },
  });

  return (
    <>
      <Button
        variant={project ? "ghost" : "default"}
        size={project ? "sm" : "default"}
        onClick={() => setOpen(true)}
      >
        {project ? "Изменить" : (triggerLabel ?? "Добавить проект")}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={project ? "Редактировать проект" : "Новый проект"}
        className="max-w-2xl"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {project ? <input type="hidden" name="id" value={project.id} /> : null}

          <div className="grid grid-cols-2 gap-4">
            <Field label="Клиент" error={fieldErrors.clientId}>
              <Select
                name="clientId"
                defaultValue={project?.clientId ?? defaultClientId ?? ""}
                required
              >
                <option value="">Выберите клиента</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Название" error={fieldErrors.title}>
              <Input name="title" defaultValue={project?.title ?? ""} required />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Тип" error={fieldErrors.type}>
              <Select name="type" defaultValue={project?.type ?? "AD"}>
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {PROJECT_TYPE_LABEL[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Статус" error={fieldErrors.status}>
              <Select name="status" defaultValue={project?.status ?? "LEAD"}>
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PROJECT_STATUS_LABEL[status]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Валюта" error={fieldErrors.currency}>
              <Select name="currency" defaultValue={project?.currency ?? "RUB"}>
                {CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Дедлайн" error={fieldErrors.deadline}>
              <Input name="deadline" type="date" defaultValue={project?.deadline ?? ""} />
            </Field>
            <Field label="Оплата до" error={fieldErrors.paymentDueDate} hint="Если пусто — дедлайн">
              <Input
                name="paymentDueDate"
                type="date"
                defaultValue={project?.paymentDueDate ?? ""}
              />
            </Field>
            <Field label="Хронометраж, мин" error={fieldErrors.durationMinutes}>
              <Input
                name="durationMinutes"
                type="number"
                min={0}
                defaultValue={project?.durationMinutes ?? ""}
              />
            </Field>
          </div>

          <Field label="Заметки" error={fieldErrors.notes}>
            <Textarea name="notes" defaultValue={project?.notes ?? ""} />
          </Field>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Сохраняю…" : "Сохранить"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
