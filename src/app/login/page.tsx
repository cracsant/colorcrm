import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { ColorCrmLogo } from "@/components/logo";
import { LoginForm } from "@/components/login-form";
import { getAuthConfig, sanitizeNextPath } from "@/lib/auth";
import { getServerAuthStatus } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const nextPath = sanitizeNextPath(rawNext);

  const auth = getAuthConfig();
  const status = await getServerAuthStatus();

  if (status === "disabled" || status === "authenticated") {
    redirect(nextPath);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-8">
      <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-2.5">
          <ColorCrmLogo />
          <div>
            <h1 className="text-base font-semibold tracking-tight">ColorCRM</h1>
            <p className="text-xs text-muted">Вход в рабочее пространство</p>
          </div>
        </div>

        {auth.mode === "misconfigured" ? (
          <div className="space-y-2 rounded-md border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            <p className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" /> Не задан CRM_PASSWORD
            </p>
            <p className="text-text/80">
              Задайте переменную <code className="rounded bg-surface-2 px-1">CRM_PASSWORD</code> в{" "}
              <code className="rounded bg-surface-2 px-1">docker-compose.yml</code> и перезапустите
              контейнер.
            </p>
          </div>
        ) : (
          <LoginForm
            requireUsername={auth.mode === "enabled" && auth.username !== null}
            nextPath={nextPath}
          />
        )}
      </div>
    </main>
  );
}
