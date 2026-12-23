import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { todayISO } from "@/lib/dates";
import { getDictionary } from "@/lib/i18n";
import { LocaleProvider } from "@/lib/i18n/client";
import { getServerLocale } from "@/lib/i18n/server";
import "./globals.css";

export const dynamic = "force-dynamic";

const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  display: "swap",
  weight: "100 900",
  variable: "--font-inter",
  fallback: ["Segoe UI", "system-ui", "sans-serif"],
});

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  return {
    title: "ColorCRM",
    description: dict.meta.description,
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
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const hideMoney = cookieStore.get("crm_hide_money")?.value === "1";
  const locale = await getServerLocale();
  const todayIso = todayISO();

  return (
    <html lang={locale} className={inter.variable} data-hide-money={hideMoney ? "true" : "false"}>
      <body className="bg-chrome text-text antialiased">
        <LocaleProvider locale={locale} todayIso={todayIso}>
          {children}
          <Toaster
            theme="dark"
            position="bottom-right"
            mobileOffset={{ bottom: "calc(68px + env(safe-area-inset-bottom))" }}
            richColors
            toastOptions={{
              className: "!border-border-strong !bg-surface-2 !text-text !shadow-2xl",
            }}
          />
        </LocaleProvider>
      </body>
    </html>
  );
}
