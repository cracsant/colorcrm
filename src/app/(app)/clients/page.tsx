import Link from "next/link";
import { Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { Money } from "@/components/money";
import { EmptyState } from "@/components/empty-state";
import { ClientDialog } from "@/components/forms/client-dialog";
import { listClients } from "@/lib/queries/clients";
import { CLIENT_KIND_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/dates";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const newOpen = params.new === "1";
  const rows = listClients(q);

  return (
    <div>
      <PageHeader
        title="Клиенты"
        description={`${rows.length} в выборке`}
        actions={<ClientDialog key={newOpen ? "new" : "closed"} defaultOpen={newOpen} />}
      />

      <form method="get" className="mb-4 flex gap-2">
        <Input name="q" defaultValue={q ?? ""} placeholder="Поиск по имени" className="w-64" />
        <Button type="submit" variant="secondary" size="sm">
          Найти
        </Button>
        {q ? (
          <Link href="/clients" className="self-center text-sm text-muted hover:text-text">
            Сбросить
          </Link>
        ) : null}
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Клиентов нет"
          description="Добавь первого клиента, чтобы привязывать к нему проекты."
          action={<ClientDialog triggerLabel="Добавить клиента" />}
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Клиент</Th>
              <Th>Тип</Th>
              <Th className="text-right">Проектов</Th>
              <Th className="text-right">Долг</Th>
              <Th>Последний платёж</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const debtEntries = Object.entries(row.debts);
              return (
                <Tr key={row.client.id}>
                  <Td>
                    <Link
                      href={`/clients/${row.client.id}`}
                      className="font-medium hover:text-accent"
                    >
                      {row.client.name}
                    </Link>
                    {row.client.contactName ? (
                      <p className="text-xs text-muted">{row.client.contactName}</p>
                    ) : null}
                  </Td>
                  <Td className="text-muted">
                    {CLIENT_KIND_LABEL[row.client.kind] ?? row.client.kind}
                  </Td>
                  <Td className="text-right tabular">{row.projectCount}</Td>
                  <Td className="text-right">
                    {debtEntries.length === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <div className="flex flex-col items-end gap-0.5">
                        {debtEntries.map(([currency, amount]) => (
                          <Money
                            key={currency}
                            minor={amount}
                            currency={currency}
                            className="font-medium text-danger"
                          />
                        ))}
                      </div>
                    )}
                  </Td>
                  <Td className="text-muted">
                    {row.lastPaymentAt ? formatDate(row.lastPaymentAt) : "—"}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
