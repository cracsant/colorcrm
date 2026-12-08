import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfig, isPublicPath, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { logMisconfiguredAuthOnce } from "@/lib/auth-server";
import { getDictionary, getLocaleFromCookieHeader, type Locale } from "@/lib/i18n";
import { getPendingRestore } from "@/lib/restore";

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image).*)"],
};

function buildMisconfiguredHtml(locale: Locale): string {
  const m = getDictionary(locale).misc;
  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${m.misconfiguredHtmlTitle}</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#09090b;color:#f4f4f6;font:14px/1.5 system-ui,-apple-system,sans-serif;padding:16px}
    .card{max-width:440px;width:100%;background:#131317;border:1px solid rgba(255,255,255,0.08);border-left:3px solid #f87171;border-radius:12px;padding:20px 22px}
    h1{margin:0 0 8px;font-size:16px}
    p{margin:0 0 10px;color:#8b8b96}
    code{background:#1b1b21;color:#f4f4f6;padding:2px 6px;border-radius:4px;font-size:12px}
  </style>
</head>
<body>
  <div class="card">
    <h1>${m.misconfiguredHeading}</h1>
    <p>${m.misconfiguredLine1Prefix}<code>CRM_REQUIRE_AUTH=true</code>${m.misconfiguredLine1Middle} <code>CRM_PASSWORD</code> ${m.misconfiguredLine1Suffix}</p>
    <p>${m.misconfiguredLine2Prefix} <code>CRM_PASSWORD</code> ${m.misconfiguredLine2Middle1} <code>CRM_PASSWORD_FILE</code> ${m.misconfiguredLine2Middle2} <code>CRM_USERNAME</code>${m.misconfiguredLine2Middle3} <code>docker-compose.yml</code> ${m.misconfiguredLine2Suffix}</p>
  </div>
</body>
</html>`;
}

const MIDDLEWARE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};

function applyMiddlewareHeaders(
  response: NextResponse,
  extra?: Record<string, string>,
): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  for (const [key, value] of Object.entries(MIDDLEWARE_SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      response.headers.set(key, value);
    }
  }
  return response;
}

function isProgrammaticRequest(request: NextRequest, pathname: string): boolean {
  return (
    pathname.startsWith("/api/") || request.headers.has("next-action") || request.method !== "GET"
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Healthcheck открыт всегда и не раскрывает пользовательских данных.
  if (pathname === "/api/health") {
    return NextResponse.next();
  }

  const locale = getLocaleFromCookieHeader(request.headers.get("cookie"));
  const dict = getDictionary(locale);

  // Пока идёт стартовое восстановление базы, не даём страницам открыть старый inode SQLite.
  const readyState = (globalThis as unknown as { __crmReady?: boolean }).__crmReady;
  if (readyState === false && getPendingRestore()) {
    return applyMiddlewareHeaders(
      NextResponse.json({ ok: false, error: dict.errors.restoreApplyingWait }, { status: 503 }),
      { "Retry-After": "1" },
    );
  }

  const auth = getAuthConfig();
  if (auth.mode === "disabled") {
    return NextResponse.next();
  }

  if (auth.mode === "misconfigured") {
    logMisconfiguredAuthOnce();
    if (isProgrammaticRequest(request, pathname)) {
      return applyMiddlewareHeaders(
        NextResponse.json({ ok: false, error: dict.errors.serverMisconfigured }, { status: 503 }),
      );
    }
    return applyMiddlewareHeaders(
      new NextResponse(buildMisconfiguredHtml(locale), {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
      {
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      },
    );
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (verifySessionToken(token, auth)) {
    return NextResponse.next();
  }

  if (isProgrammaticRequest(request, pathname)) {
    return applyMiddlewareHeaders(
      NextResponse.json({ ok: false, error: dict.errors.authRequired }, { status: 401 }),
    );
  }

  // Next.js 15 требует абсолютный URL в middleware, а затем сам релятивизирует его
  // относительно origin запроса (initUrl) в `Location: /login?...`, не доверяя X-Forwarded-Host.
  const target = `${pathname}${request.nextUrl.search}`;
  const loginLocation =
    target && target !== "/" ? `/login?next=${encodeURIComponent(target)}` : "/login";
  return applyMiddlewareHeaders(NextResponse.redirect(new URL(loginLocation, request.url), 307));
}
