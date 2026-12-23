"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { updateProjectNotes } from "@/lib/actions/projects";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { MAX_NOTE_LENGTH } from "@/lib/validation";

const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function renderNotesWithLinks(text: string): React.ReactNode[] {
  return text.split(URL_RE).map((part, index) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      const trailingMatch = /[.,;:!?)]+$/.exec(part);
      const cleanUrl = trailingMatch ? part.slice(0, -trailingMatch[0].length) : part;
      const trailing = trailingMatch ? trailingMatch[0] : "";
      if (!isValidHttpUrl(cleanUrl)) {
        return <Fragment key={index}>{part}</Fragment>;
      }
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
  const { locale, dict } = useI18n();
  const p = dict.projectDetail;
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [savedOverride, setSavedOverride] = useState<{
    base: string | null;
    value: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const displayedNotes =
    savedOverride && savedOverride.base === initialNotes ? savedOverride.value : initialNotes;

  function startEdit() {
    setNotes(displayedNotes ?? "");
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setNotes(displayedNotes ?? "");
    setError(null);
    setEditing(false);
  }

  function save() {
    setError(null);
    const normalized = notes.trim() || null;
    startTransition(async () => {
      try {
        const result = await updateProjectNotes(projectId, notes);
        if (result.ok) {
          setSavedOverride({ base: initialNotes, value: normalized });
          setEditing(false);
          toast.success(p.notesSaved);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          const message = result.fieldErrors?.notes ?? result.error;
          setError(message);
          toast.error(message);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        setError(p.notesError);
        toast.error(p.notesError);
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle>{p.notesTitle}</CardTitle>
        {!editing ? (
          displayedNotes ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 px-0"
              onClick={startEdit}
              aria-label={p.notesEditAria}
              title={p.notesEditAria}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={startEdit}>
              {dict.common.add}
            </Button>
          )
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
              placeholder={p.notesPlaceholder}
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
                <span>{p.notesCtrlEnterHint}</span>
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
                  {dict.common.cancel}
                </Button>
                <Button type="button" size="sm" onClick={save} disabled={pending}>
                  {pending ? dict.common.saving : dict.common.save}
                </Button>
              </div>
            </div>
          </div>
        ) : displayedNotes ? (
          <div
            onDoubleClick={startEdit}
            title={p.notesDoubleClickHint}
            className="select-text whitespace-pre-wrap break-words rounded-lg px-2 py-1.5 text-sm text-text/90"
          >
            {renderNotesWithLinks(displayedNotes)}
          </div>
        ) : (
          <button
            type="button"
            onClick={startEdit}
            className="block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <p className="text-sm text-muted">{p.notesEmpty}</p>
          </button>
        )}
      </CardContent>
    </Card>
  );
}
