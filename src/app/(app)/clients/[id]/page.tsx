import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusBadge } from "@/components/status-badge";
import { ClientDialog } from "@/components/forms/client-dialog";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { getClientDetail } from "@/lib/queries/clients";
import { getClientsBasic } from "@/lib/queries/clients";
import { deleteClient } from "@/lib/actions/clients";
import { CLIENT_KIND_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/dates";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = getClientDetail(id);
  if (!detail) notFound();

  const { client, projects, debts, lastPaymentAt } = detail;
  const clients = getClientsBasic();
  const debtEntries = Object.entries(debts);

  return (
    <div className="space-y-4">
      <Link
        href="/clients"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> Клиенты
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{client.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {CLIENT_KIND_LABEL[client.kind] ?? client.kind}
            {client.contactName ? ` · ${client.contactName}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ClientDialog client={client} />
          <ProjectDialog clients={clients} defaultClientId={client.id} triggerLabel="+ Проект" />
          <ConfirmButton
            action={deleteClient}
            fields={{ id: client.id }}
            label="Удалить"
            confirmText="Удалить клиента? Это возможно, только если у него нет проектов."
            variant="danger"
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Контакты</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Почта</dt>
                <dd>{client.email || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Телефон</dt>
                <dd>{client.phone || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Telegram</dt>
                <dd>{client.telegram || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Юрлицо</dt>
                <dd>{client.legalName || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">ИНН</dt>
                <dd>{client.inn || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Валюта по умолчанию</dt>
                <dd>{client.defaultCurrency}</dd>
              </div>
            </dl>
            {client.note ? (
              <p className="mt-3 whitespace-pre-wrap border-t border-border pt-3 text-sm text-muted">
                {client.note}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Долг</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {debtEntries.length === 0 ? (
              <p className="text-sm text-muted">Долгов нет.</p>
            ) : (
              debtEntries.map(([currency, amount]) => (
                <div key={currency} className="flex items-baseline justify-between">
                  <Money
                    minor={amount}
                    currency={currency}
                    className="text-lg font-semibold text-danger"
                  />
                  <span className="text-xs text-muted">{currency}</span>
                </div>
              ))
            )}
            <p className="border-t border-border pt-2 text-xs text-muted">
              Последний платёж: {lastPaymentAt ? formatDate(lastPaymentAt) : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Проекты</CardTitle>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="text-sm text-muted">Проектов пока нет.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Проект</Th>
                  <Th>Статус</Th>
                  <Th>Дедлайн</Th>
                  <Th className="text-right">Сумма</Th>
                  <Th className="text-right">Долг</Th>
                </tr>
              </thead>
              <tbody>
                {projects.map((row) => (
                  <Tr key={row.project.id}>
                    <Td>
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="font-medium hover:text-accent"
                      >
                        {row.project.title}
                      </Link>
                    </Td>
                    <Td>
                      <StatusBadge status={row.project.status} />
                    </Td>
                    <Td>
                      <DueDate iso={row.project.deadline} />
                    </Td>
                    <Td className="text-right">
                      <Money minor={row.contractMinor} currency={row.project.currency} />
                    </Td>
                    <Td className="text-right">
                      {row.debtMinor > 0 ? (
                        <Money
                          minor={row.debtMinor}
                          currency={row.project.currency}
                          className="font-medium text-danger"
                        />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
