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
    <>
      <MainNav isExpanded={isSidebarExpanded} onToggle={() => setIsSidebarExpanded((prev) => !prev)} />
      <div
        className={cn(
          "flex flex-col sm:gap-4 sm:py-4 transition-[padding-left] duration-200",
          isSidebarExpanded ? "sm:pl-14 lg:pl-72" : "sm:pl-14 lg:pl-16"
        )}
      >
        <HeaderNav />
        {children}
      </div>
    </>
  );
}
