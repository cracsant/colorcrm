"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm({
  requireUsername,
  nextPath,
}: {
  requireUsername: boolean;
  nextPath: string;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setError(null);
    setPending(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: requireUsername ? username : "",
          password,
        }),
      });

      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;

      if (res.ok && data?.ok) {
        window.location.assign(nextPath);
        return;
      }

      setError(data?.error ?? "Неверный логин или пароль");
      setPending(false);
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
      setPending(false);
    }
  }

  return (
    <form method="post" action="/api/auth/login" onSubmit={onSubmit} className="space-y-4">
      {requireUsername ? (
        <div className="space-y-1.5">
          <label htmlFor="username" className="block text-xs font-medium text-muted">
            Логин
          </label>
          <Input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={pending}
            className="h-10"
          />
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-xs font-medium text-muted">
          Пароль
        </label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            autoFocus={!requireUsername}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={pending}
            className="h-10 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            tabIndex={-1}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted transition-colors hover:text-text"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}

      <Button type="submit" disabled={pending} className="h-10 w-full">
        <Lock className="h-4 w-4" />
        {pending ? "Вхожу…" : "Войти"}
      </Button>
    </form>
  );
}
