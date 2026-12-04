import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

export const dynamic = "force-dynamic";

/**
 * Inter подключён локально: файл лежит в `src/app/fonts`, внешних запросов нет.
 * Это требование проекта — приложение работает без интернета.
 *
 * Variable-версия: один файл на все веса вместо четырёх отдельных.
 * `display: "swap"` — текст виден сразу системным шрифтом, Inter подменяет его
 * после загрузки; при локальном файле это доли секунды.
 */
const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  display: "swap",
  weight: "100 900",
  variable: "--font-inter",
  fallback: ["Segoe UI", "system-ui", "sans-serif"],
});

export const viewport: Viewport = {
  themeColor: "#0e0e10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "ColorCRM",
  description: "Личная CRM для колориста",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ColorCRM",
  },
  icons: {
    icon: [
      { url: "/icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-48.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico", type: "image/x-icon", sizes: "any" },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const hideMoney = cookieStore.get("crm_hide_money")?.value === "1";

  return (
    <html lang="ru" className={inter.variable} data-hide-money={hideMoney ? "true" : "false"}>
      <body className="min-h-screen bg-bg text-text antialiased">
        {children}
        <Toaster theme="dark" position="bottom-right" richColors />
      </body>
    </html>
  );
}
