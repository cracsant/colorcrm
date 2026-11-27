export type OpenDialogKind = "project" | "payment" | "time";

export const OPEN_DIALOG_EVENT = "colorcrm:open-dialog";

export function dispatchOpenDialog(kind: OpenDialogKind): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<OpenDialogKind>(OPEN_DIALOG_EVENT, { detail: kind }));
}
