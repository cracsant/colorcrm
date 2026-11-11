"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { createClient, updateClient } from "@/lib/actions/clients";
import { useActionForm } from "@/lib/actions/form";
import { CLIENT_KINDS, CLIENT_KIND_LABEL } from "@/lib/constants";
import type { Client } from "@/lib/db/schema";
import { CURRENCIES } from "@/lib/money";

export function ClientDialog({
  client,
  defaultOpen = false,
  triggerLabel,
}: {
  client?: Client;
  defaultOpen?: boolean;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const action = client ? updateClient : createClient;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      setOpen(false);
      toast.success(client ? "Клиент обновлён" : "Клиент создан");
    },
  });

  return (
    <>
      <Button
        variant={client ? "ghost" : "default"}
        size={client ? "sm" : "default"}
        onClick={() => setOpen(true)}
      >
        {client ? "Изменить" : (triggerLabel ?? "Добавить клиента")}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={client ? "Редактировать клиента" : "Новый клиент"}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {client ? <input type="hidden" name="id" value={client.id} /> : null}

          <Field label="Название" error={fieldErrors.name}>
            <Input name="name" defaultValue={client?.name ?? ""} autoFocus required />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Тип" error={fieldErrors.kind}>
              <Select name="kind" defaultValue={client?.kind ?? "STUDIO"}>
                {CLIENT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {CLIENT_KIND_LABEL[kind]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Валюта по умолчанию" error={fieldErrors.defaultCurrency}>
              <Select name="defaultCurrency" defaultValue={client?.defaultCurrency ?? "RUB"}>
                {CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Контактное лицо" error={fieldErrors.contactName}>
              <Input name="contactName" defaultValue={client?.contactName ?? ""} />
            </Field>
            <Field label="Telegram" error={fieldErrors.telegram}>
              <Input name="telegram" defaultValue={client?.telegram ?? ""} />
            </Field>
            <Field label="Почта" error={fieldErrors.email}>
              <Input name="email" type="email" defaultValue={client?.email ?? ""} />
            </Field>
            <Field label="Телефон" error={fieldErrors.phone}>
              <Input name="phone" defaultValue={client?.phone ?? ""} />
            </Field>
            <Field label="Юрлицо" error={fieldErrors.legalName}>
              <Input name="legalName" defaultValue={client?.legalName ?? ""} />
            </Field>
            <Field label="ИНН" error={fieldErrors.inn}>
              <Input name="inn" defaultValue={client?.inn ?? ""} />
            </Field>
          </div>

          <Field label="Заметка" error={fieldErrors.note}>
            <Textarea name="note" defaultValue={client?.note ?? ""} />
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
