"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { GlobalActionDialogs } from "@/components/global-action-dialogs";
import { TopBar } from "@/components/top-bar";
import type { ProjectOption } from "@/components/forms/payment-dialog";
import type { SidebarIndicators } from "@/lib/queries/projects";

export function AppShell({
  children,
  authEnabled = false,
  initialHideMoney = false,
  indicators,
  clientSuggestions,
  allProjects,
  paymentProjects,
  timeProjects,
}: {
  children: React.ReactNode;
  authEnabled?: boolean;
  initialHideMoney?: boolean;
  indicators: SidebarIndicators;
  clientSuggestions: string[];
  allProjects: ProjectOption[];
  paymentProjects: ProjectOption[];
  timeProjects: ProjectOption[];
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector('[role="dialog"]')) {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  return (
    <div className="flex min-h-screen overflow-x-clip">
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <AppSidebar
        authEnabled={authEnabled}
        indicators={indicators}
        className={
          mobileMenuOpen ? "fixed inset-y-0 left-0 z-50 flex md:static md:z-auto" : "hidden md:flex"
        }
        onNavigate={() => setMobileMenuOpen(false)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          mobileMenuOpen={mobileMenuOpen}
          onToggleMenu={() => setMobileMenuOpen((prev) => !prev)}
          initialHideMoney={initialHideMoney}
          canAddPayment={paymentProjects.length > 0}
          canAddTime={timeProjects.length > 0}
        />
        <main className="min-w-0 flex-1 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-6">
          {children}
        </main>
      </div>

      <GlobalActionDialogs
        clientSuggestions={clientSuggestions}
        allProjects={allProjects}
        paymentProjects={paymentProjects}
        timeProjects={timeProjects}
      />
    </div>
  );
}
