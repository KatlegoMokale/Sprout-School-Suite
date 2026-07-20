"use client";

import MainNav from "@/components/MainNav";
import HeaderNav from "@/components/page-header";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login";
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="app-background-orbs pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <div className="app-orb app-orb-left" />
        <div className="app-orb app-orb-right" />
        <div className="app-orb app-orb-bottom" />
      </div>
      <MainNav isExpanded={isSidebarExpanded} onToggle={() => setIsSidebarExpanded((prev) => !prev)} />
      <div
        className={cn(
          "flex min-h-screen flex-col sm:gap-5 sm:py-5 transition-[padding-left] duration-300",
          isSidebarExpanded ? "sm:pl-14 lg:pl-72" : "sm:pl-14 lg:pl-24"
        )}
      >
        <HeaderNav />
        <main className="px-3 pb-6 sm:px-5 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
