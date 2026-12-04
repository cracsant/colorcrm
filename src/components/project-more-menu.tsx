"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Copy, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ConfirmDetail } from "@/components/confirm-button";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { archiveProject, deleteProject, duplicateProject } from "@/lib/actions/projects";

/**
 * Компактное меню «•••» в шапке карточки проекта для второстепенных и
 * необратимых действий («В архив», «Удалить»), чтобы они не перегружали шапку.
 */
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmKind, setConfirmKind] = useState<"archive" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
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
          toast.success("Копия проекта создана");
          router.push(`/projects/${result.data}`);
          router.refresh();
        } else if (!result.ok && isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else if (!result.ok) {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось дублировать проект");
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
          toast.success(kind === "archive" ? "Проект в архиве" : "Проект удалён");
          if (kind === "delete") router.push(redirectAfterDelete);
          router.refresh();
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setError(result.error);
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        const message = "Произошла ошибка. Попробуйте ещё раз.";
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
          aria-label="Дополнительные действия"
          title="Ещё"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>

        {menuOpen ? (
          <div
            role="menu"
            className="absolute right-0 z-30 mt-1.5 w-48 rounded-md border border-border bg-surface p-1 shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              disabled={pending}
              onClick={onDuplicate}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-sm text-text transition-colors hover:bg-surface-2 disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5 text-muted" />
              Дублировать
            </button>
            {!archived ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => openConfirm("archive")}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-sm text-text transition-colors hover:bg-surface-2"
              >
                <Archive className="h-3.5 w-3.5 text-muted" />В архив
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={() => openConfirm("delete")}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-sm text-danger transition-colors hover:bg-danger/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Удалить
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
        title="Убрать проект в архив?"
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">
            Отменённый или отложенный проект уйдёт во вкладку «Архив» и не попадёт в дебиторку. Его
            можно будет вернуть в работу позже.
          </p>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmKind(null)}
              autoFocus
              disabled={pending}
            >
              Отмена
            </Button>
            <Button type="button" onClick={runAction} disabled={pending}>
              {pending ? "…" : "В архив"}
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
        title={`Удалить «${projectTitle}»?`}
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">
            Вместе с проектом исчезнет всё перечисленное. Отменить это будет нельзя.
          </p>

          {deleteDetails.length > 0 ? (
            <ul className="space-y-1 rounded-md bg-surface-2 px-3 py-2">
              {deleteDetails.map((item, index) => (
                <li
                  key={item.key ?? (typeof item.label === "string" ? item.label : index)}
                  className={item.muted ? "text-xs text-muted" : "text-xs"}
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
              Отмена
            </Button>
            <Button type="button" variant="danger" onClick={runAction} disabled={pending}>
              {pending ? "…" : "Удалить"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
