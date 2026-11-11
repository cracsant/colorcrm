import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { clients, payments } from "@/lib/db/schema";
import type { Client } from "@/lib/db/schema";
import { getProjectSummaries, type ProjectSummary } from "./projects";
import { groupBy } from "./helpers";

export type ClientSummary = {
  client: Client;
  projectCount: number;
  debts: Record<string, number>;
  lastPaymentAt: string | null;
};

function lastPaymentsByClient(): Map<string, string> {
  const summaries = getProjectSummaries();
  const clientByProject = new Map(
    summaries.map((summary) => [summary.project.id, summary.project.clientId]),
  );
  const paymentRows = db.select().from(payments).all();
  const lastByClient = new Map<string, string>();

  for (const payment of paymentRows) {
    const clientId = clientByProject.get(payment.projectId);
    if (!clientId) continue;
    const current = lastByClient.get(clientId);
    if (!current || payment.paidAt > current) lastByClient.set(clientId, payment.paidAt);
  }

  return lastByClient;
}

export function getClientsBasic(): Client[] {
  return db.select().from(clients).orderBy(asc(clients.name)).all();
}

export function listClients(search?: string): ClientSummary[] {
  const rows = db.select().from(clients).orderBy(asc(clients.name)).all();
  const summaries = getProjectSummaries();
  const byClient = groupBy(summaries, (summary) => summary.project.clientId);
  const lastPayments = lastPaymentsByClient();

  return rows
    .filter((client) => !search || client.name.toLowerCase().includes(search.toLowerCase()))
    .map((client) => {
      const clientProjects = byClient.get(client.id) ?? [];
      const debts: Record<string, number> = {};
      for (const summary of clientProjects) {
        if (summary.debtMinor > 0) {
          debts[summary.project.currency] =
            (debts[summary.project.currency] ?? 0) + summary.debtMinor;
        }
      }
      return {
        client,
        projectCount: clientProjects.length,
        debts,
        lastPaymentAt: lastPayments.get(client.id) ?? null,
      };
    });
}

export type ClientDetail = {
  client: Client;
  projects: ProjectSummary[];
  debts: Record<string, number>;
  lastPaymentAt: string | null;
};

export function getClientDetail(id: string): ClientDetail | null {
  const client = db.select().from(clients).where(eq(clients.id, id)).get();
  if (!client) return null;

  const projectSummaries = getProjectSummaries().filter(
    (summary) => summary.project.clientId === id,
  );
  const debts: Record<string, number> = {};
  for (const summary of projectSummaries) {
    if (summary.debtMinor > 0) {
      debts[summary.project.currency] = (debts[summary.project.currency] ?? 0) + summary.debtMinor;
    }
  }

  return {
    client,
    projects: projectSummaries,
    debts,
    lastPaymentAt: lastPaymentsByClient().get(id) ?? null,
  };
}
