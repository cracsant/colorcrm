"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { updateProjectNotes } from "@/lib/actions/projects";
import { MAX_NOTE_LENGTH } from "@/lib/validation";

export function ProjectNotesCard({
  projectId,
  initialNotes,
}: {
  projectId: string;
  initialNotes: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!editing) {
      setNotes(initialNotes ?? "");
    }
  }, [initialNotes, editing]);

  function startEdit() {
    setNotes(initialNotes ?? "");
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setNotes(initialNotes ?? "");
    setError(null);
    setEditing(false);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await updateProjectNotes(projectId, notes);
        if (result.ok) {
          setEditing(false);
          toast.success("Заметки сохранены");
          router.refresh();
        } else {
          const message = result.fieldErrors?.notes ?? result.error;
          setError(message);
          toast.error(message);
        }
      } catch {
        const message = "Не удалось сохранить заметки";
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>Заметки</CardTitle>
        {!editing ? (
          <Button type="button" variant="ghost" size="sm" onClick={startEdit}>
            {initialNotes ? "Изменить" : "Добавить"}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {editing ? (
          <div className="space-y-3">
            <Textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              maxLength={MAX_NOTE_LENGTH}
              placeholder="Любые детали по проекту, ссылки, комментарии…"
              autoFocus
              disabled={pending}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault();
                  save();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  cancel();
                }
              }}
            />
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted">Ctrl+Enter — сохранить</span>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={pending}>
                  Отмена
                </Button>
                <Button type="button" size="sm" onClick={save} disabled={pending}>
                  {pending ? "Сохраняю…" : "Сохранить"}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={startEdit}
            title="Нажми, чтобы редактировать заметки"
            className="block w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {initialNotes ? (
              <p className="whitespace-pre-wrap break-words text-sm text-text/90">{initialNotes}</p>
            ) : (
              <p className="text-sm text-muted">Заметок нет — нажми, чтобы добавить…</p>
            )}
          </button>
        )}
      </CardContent>
    </Card>
  );
}
