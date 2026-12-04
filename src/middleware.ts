import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfig, isPublicPath, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { logMisconfiguredAuthOnce } from "@/lib/auth-server";
import { getPendingRestore } from "@/lib/restore";

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image).*)"],
};

const MISCONFIGURED_HTML = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ColorCRM — требуется настройка</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0e0e10;color:#ededef;font:14px/1.5 system-ui,-apple-system,sans-serif;padding:16px}
    .card{max-width:440px;width:100%;background:#17171a;border:1px solid #2c2c32;border-left:3px solid #ef4444;border-radius:10px;padding:20px 22px}
    h1{margin:0 0 8px;font-size:16px}
    p{margin:0 0 10px;color:#9b9ba6}
    code{background:#212126;color:#ededef;padding:2px 6px;border-radius:4px;font-size:12px}
  </style>
</head>
<body>
  <div class="card">
    <h1>Доступ заблокирован: не задан пароль</h1>
    <p>Включён режим обязательной авторизации (<code>CRM_REQUIRE_AUTH=true</code>), но переменная <code>CRM_PASSWORD</code> пуста.</p>
    <p>Задайте <code>CRM_PASSWORD</code> (и при желании <code>CRM_USERNAME</code>) в <code>docker-compose.yml</code> и перезапустите контейнер.</p>
  </div>
</body>
</html>`;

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

  // Пока идёт стартовое восстановление базы, не даём страницам открыть старый inode SQLite.
  const readyState = (globalThis as unknown as { __crmReady?: boolean }).__crmReady;
  if (readyState === false && getPendingRestore()) {
    return NextResponse.json(
      { ok: false, error: "Применяется резервная копия, повторите через секунду" },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "1" } },
    );
  }

  const auth = getAuthConfig();
  if (auth.mode === "disabled") {
    return NextResponse.next();
  }

  if (auth.mode === "misconfigured") {
    logMisconfiguredAuthOnce();
    if (isProgrammaticRequest(request, pathname)) {
      return NextResponse.json(
        { ok: false, error: "Сервер не настроен: задайте CRM_PASSWORD" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return new NextResponse(MISCONFIGURED_HTML, {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (verifySessionToken(token, auth)) {
    return NextResponse.next();
  }

  if (isProgrammaticRequest(request, pathname)) {
    return NextResponse.json(
      { ok: false, error: "Требуется авторизация" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Next.js 15 требует абсолютный URL в middleware, а затем сам релятивизирует его
  // относительно origin запроса (initUrl) в `Location: /login?...`, не доверяя X-Forwarded-Host.
  const target = `${pathname}${request.nextUrl.search}`;
  const loginLocation =
    target && target !== "/" ? `/login?next=${encodeURIComponent(target)}` : "/login";
  const response = NextResponse.redirect(new URL(loginLocation, request.url), 307);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
