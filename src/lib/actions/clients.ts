"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { clients } from "@/lib/db/schema";
import { clientSchema, fieldErrors, formToObject } from "@/lib/validation";
import type { ActionResult } from "./types";

export async function createClient(formData: FormData): Promise<ActionResult> {
  const parsed = clientSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const now = Date.now();
  db.insert(clients)
    .values({ id: randomUUID(), ...parsed.data, createdAt: now, updatedAt: now })
    .run();

  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true };
}

export async function updateClient(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Клиент не найден" };

  const parsed = clientSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  db.update(clients)
    .set({ ...parsed.data, updatedAt: Date.now() })
    .where(eq(clients.id, id))
    .run();

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/");
  return { ok: true };
}

export async function deleteClient(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Клиент не найден" };

  try {
    db.delete(clients).where(eq(clients.id, id)).run();
  } catch {
    return {
      ok: false,
      error: "Нельзя удалить клиента с проектами. Сначала удалите или архивируйте проекты.",
    };
  }

  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true };
}
