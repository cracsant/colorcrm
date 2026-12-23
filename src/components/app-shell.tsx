"use client";

import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { GlobalActionDialogs } from "@/components/global-action-dialogs";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { TopBar } from "@/components/top-bar";
import type { ProjectOption } from "@/components/forms/payment-dialog";
import type { SearchProjectItem, SidebarIndicators } from "@/lib/queries/projects";

export function AppShell({
  children,
  authEnabled = false,
  initialHideMoney = false,
  indicators,
  clientSuggestions,
  allProjects,
  searchProjects,
  paymentProjects,
  timeProjects,
}: {
  children: React.ReactNode;
  authEnabled?: boolean;
  initialHideMoney?: boolean;
  indicators: SidebarIndicators;
  clientSuggestions: string[];
  allProjects: ProjectOption[];
  searchProjects: SearchProjectItem[];
  paymentProjects: ProjectOption[];
  timeProjects: ProjectOption[];
}) {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-chrome">
      <AppSidebar authEnabled={authEnabled} indicators={indicators} className="hidden md:flex" />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          initialHideMoney={initialHideMoney}
          canAddPayment={paymentProjects.length > 0}
          canAddTime={timeProjects.length > 0}
          searchProjects={searchProjects}
        />

        <main className="min-w-0 flex-1 overflow-y-auto overscroll-y-contain bg-bg px-4 py-4 sm:px-6 sm:py-6 md:rounded-tl-2xl md:border-l md:border-t md:border-border lg:px-8 lg:py-7">
          {children}
        </main>

        <MobileTabBar indicators={indicators} />
      </div>

      <Suspense fallback={null}>
        <GlobalActionDialogs
          clientSuggestions={clientSuggestions}
          allProjects={allProjects}
          paymentProjects={paymentProjects}
          timeProjects={timeProjects}
        />
      </Suspense>
    </div>
  );
}
