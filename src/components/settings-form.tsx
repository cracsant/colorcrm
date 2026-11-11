"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { saveSettings } from "@/lib/actions/settings";
import { TAX_REGIMES, TAX_REGIME_LABEL } from "@/lib/constants";
import { CURRENCIES } from "@/lib/money";

export function SettingsForm({ values }: { values: Record<string, string> }) {
  const { onSubmit, error, fieldErrors, pending } = useActionForm(saveSettings, {
    onSuccess: () => toast.success("Настройки сохранены"),
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <Field label="Базовая валюта" error={fieldErrors.baseCurrency}>
          <Select name="baseCurrency" defaultValue={values.baseCurrency ?? "RUB"}>
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Налоговый режим" error={fieldErrors.taxRegime}>
          <Select name="taxRegime" defaultValue={values.taxRegime ?? "SELF_EMPLOYED"}>
            {TAX_REGIMES.map((regime) => (
              <option key={regime} value={regime}>
                {TAX_REGIME_LABEL[regime]}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Ставка налога, %" error={fieldErrors.taxRate}>
          <Input
            name="taxRate"
            inputMode="decimal"
            placeholder="6"
            defaultValue={values.taxRate ?? ""}
          />
        </Field>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Сохраняю…" : "Сохранить настройки"}
      </Button>
    </form>
  );
}
