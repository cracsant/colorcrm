"use client";

import { Fragment, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { updateProjectNotes } from "@/lib/actions/projects";
import { cn } from "@/lib/utils";
import { MAX_NOTE_LENGTH } from "@/lib/validation";

const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

function renderNotesWithLinks(text: string): React.ReactNode[] {
  return text.split(URL_RE).map((part, index) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      const trailingMatch = /[.,;:!?)]+$/.exec(part);
      const cleanUrl = trailingMatch ? part.slice(0, -trailingMatch[0].length) : part;
      const trailing = trailingMatch ? trailingMatch[0] : "";
      return (
        <Fragment key={index}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="text-accent underline-offset-4 hover:underline"
          >
            {cleanUrl}
          </a>
          {trailing}
        </Fragment>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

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
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          const message = result.fieldErrors?.notes ?? result.error;
          setError(message);
          toast.error(message);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs text-muted">
                <span>Ctrl+Enter — сохранить</span>
                <span
                  className={cn(
                    "tabular",
                    notes.length >= MAX_NOTE_LENGTH - 200 ? "text-warning" : "text-muted",
                  )}
                >
                  {notes.length} / {MAX_NOTE_LENGTH}
                </span>
              </div>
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
        ) : initialNotes ? (
          <div
            onDoubleClick={startEdit}
            title="Двойной клик — редактировать"
            className="select-text whitespace-pre-wrap break-words rounded-md px-2 py-1.5 text-sm text-text/90"
          >
            {renderNotesWithLinks(initialNotes)}
          </div>
        ) : (
          <button
            type="button"
            onClick={startEdit}
            title="Нажми, чтобы добавить заметки"
            className="block w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <p className="text-sm text-muted">Заметок нет — нажми, чтобы добавить…</p>
          </button>
        )}
      </CardContent>
    </Card>
  );
}
