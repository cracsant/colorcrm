export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | {
      ok: false;
      error: string;
      code?: "AUTH_EXPIRED";
      fieldErrors?: Record<string, string>;
    };
