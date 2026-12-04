import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ColorCrmLogo } from "@/components/logo";
import { LoginForm } from "@/components/login-form";
import { getAuthConfig, sanitizeNextPath } from "@/lib/auth";
import { getServerAuthStatus } from "@/lib/auth-server";
import { getServerDictionary } from "@/lib/i18n/server";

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

  const { dict } = await getServerDictionary();

  return (
    <main className="relative flex h-dvh w-full flex-col items-center justify-center overflow-y-auto overscroll-y-contain bg-chrome px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Лёгкое нейтрально-холодное студийное свечение сверху */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(91,140,255,0.08),transparent_70%)]"
      />

      <div className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 sm:right-6">
        <LanguageSwitcher variant="compact" />
      </div>

      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-border-strong bg-surface p-6 shadow-[0_24px_80px_-16px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <ColorCrmLogo className="h-6 w-6" seamColor="var(--color-surface-2)" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight">ColorCRM</h1>
            <p className="text-xs text-muted">{dict.login.subtitle}</p>
          </div>
        </div>

        {auth.mode === "misconfigured" ? (
          <div className="space-y-2 rounded-xl border border-danger/35 bg-danger/10 p-3.5 text-xs text-danger">
            <p className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {dict.login.misconfiguredTitle}
            </p>
            <p className="text-text/80">
              {dict.login.misconfiguredBodyPrefix}{" "}
              <code className="rounded bg-surface-2 px-1">CRM_PASSWORD</code>{" "}
              {dict.login.misconfiguredBodyMiddle}{" "}
              <code className="rounded bg-surface-2 px-1">docker-compose.yml</code>{" "}
              {dict.login.misconfiguredBodySuffix}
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
