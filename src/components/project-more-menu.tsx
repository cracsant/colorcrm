"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Copy, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ConfirmDetail } from "@/components/confirm-button";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { archiveProject, deleteProject, duplicateProject } from "@/lib/actions/projects";
import { useI18n } from "@/lib/i18n/client";

export function ProjectMoreMenu({
  projectId,
  projectTitle,
  archived,
  deleteDetails,
  redirectAfterDelete,
}: {
  projectId: string;
  projectTitle: string;
  archived: boolean;
  deleteDetails: ConfirmDetail[];
  redirectAfterDelete: string;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const p = dict.projectDetail;
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmKind, setConfirmKind] = useState<"archive" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function openConfirm(kind: "archive" | "delete") {
    setMenuOpen(false);
    setError(null);
    setConfirmKind(kind);
  }

  function onDuplicate() {
    setMenuOpen(false);
    const formData = new FormData();
    formData.set("id", projectId);

    startTransition(async () => {
      try {
        const result = await duplicateProject(formData);
        if (result.ok && result.data) {
          toast.success(p.duplicatedToast);
          router.push(`/projects/${result.data}`);
          router.refresh();
        } else if (!result.ok && isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else if (!result.ok) {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(p.duplicateError);
      }
    });
  }

  function runAction() {
    if (!confirmKind) return;
    const formData = new FormData();
    formData.set("id", projectId);
    setError(null);

    startTransition(async () => {
      try {
        const result =
          confirmKind === "archive"
            ? await archiveProject(formData)
            : await deleteProject(formData);
        if (result.ok) {
          const kind = confirmKind;
          setConfirmKind(null);
          toast.success(kind === "archive" ? p.archivedToast : p.deletedToast);
          if (kind === "delete") router.push(redirectAfterDelete);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setError(result.error);
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        const message = dict.errors.genericRetry;
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 px-0"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={p.moreActions}
          title={p.moreActions}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>

        {menuOpen ? (
          <div
            role="menu"
            className="absolute right-0 z-30 mt-2 w-48 animate-[dialog-in_120ms_ease-out] rounded-xl border border-border-strong bg-surface p-1.5 shadow-2xl"
          >
            <button
              type="button"
              role="menuitem"
              disabled={pending}
              onClick={onDuplicate}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-text transition-colors hover:bg-surface-2 disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5 text-muted" />
              {dict.common.duplicate}
            </button>
            {!archived ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => openConfirm("archive")}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-text transition-colors hover:bg-surface-2"
              >
                <Archive className="h-3.5 w-3.5 text-muted" />
                {dict.common.archive}
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={() => openConfirm("delete")}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-danger transition-colors hover:bg-danger/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {dict.common.delete}
            </button>
          </div>
        ) : null}
      </div>

      <Dialog
        open={confirmKind === "archive"}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmKind(null);
            setError(null);
          }
        }}
        title={p.archiveTitle(projectTitle)}
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">{p.archiveDescription}</p>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmKind(null)}
              autoFocus
              disabled={pending}
            >
              {dict.common.cancel}
            </Button>
            <Button type="button" onClick={runAction} disabled={pending}>
              {pending ? "…" : p.archiveConfirm}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={confirmKind === "delete"}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmKind(null);
            setError(null);
          }
        }}
        title={p.deleteTitle(projectTitle)}
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">{p.deleteDescription}</p>

          {deleteDetails.length > 0 ? (
            <ul className="space-y-1 rounded-xl border border-border bg-surface-2/80 px-3.5 py-2.5">
              {deleteDetails.map((item, index) => (
                <li
                  key={item.key ?? (typeof item.label === "string" ? item.label : index)}
                  className={item.muted ? "text-xs text-muted" : "text-xs text-text"}
                >
                  {item.label}
                </li>
              ))}
            </ul>
          ) : null}

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmKind(null)}
              autoFocus
              disabled={pending}
            >
              {dict.common.cancel}
            </Button>
            <Button type="button" variant="danger" onClick={runAction} disabled={pending}>
              {pending ? "…" : dict.common.delete}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
