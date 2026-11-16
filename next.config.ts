import type { NextConfig } from "next";

/**
 * Политика безопасности контента.
 *
 * Приложение локальное: один пользователь, сервер на `127.0.0.1`, внешних
 * запросов нет. Поэтому политика намеренно строгая.
 *
 * `'unsafe-inline'` в `style-src` нужен Tailwind и инлайн-стилям React
 * (`style` на элементах). `'unsafe-eval'` не нужен и запрещён: Next в
 * production обходится без него.
 *
 * `frame-ancestors 'none'` и `X-Frame-Options: DENY` дублируют друг друга
 * намеренно: первое понимают современные браузеры, второе — старые.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Скрипты только свои. 'unsafe-inline' нужен для гидрации Next (inline-скрипты
  // с данными RSC), но только через nonce/hash невозможно без middleware.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  // Запросы только к себе: приложение не ходит в интернет.
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Запрет угадывать MIME-тип: браузер не должен исполнять .png как скрипт.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Запрет встраивать приложение в чужой iframe.
          { key: "X-Frame-Options", value: "DENY" },
          // Не передавать адрес приложения (с портом) во внешние ресурсы.
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
        ],
      },
    ];
  },
};

export default nextConfig;
