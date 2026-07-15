"use client";

import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Home, Archive, Users, Landmark, Clipboard, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from "lucide-react";

type NavGroup = {
  label: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
  shortcuts: Array<{ label: string; route: string }>;
};

const navGroups: NavGroup[] = [
  {
    label: "Home",
    route: "/",
    icon: Home,
    shortcuts: [
      { label: "Dashboard", route: "/" },
      { label: "Profile", route: "/profile" },
      { label: "Settings", route: "/settings" },
    ],
  },
  {
    label: "School Fees",
    route: "/school-fees",
    icon: Archive,
    shortcuts: [
      { label: "Overview", route: "/school-fees" },
      { label: "Fees Table", route: "/school-fees/view" },
    ],
  },
  {
    label: "Students",
    route: "/students",
    icon: Users,
    shortcuts: [
      { label: "All Students", route: "/students" },
      { label: "Add Student", route: "/students/add-student" },
      { label: "Registration", route: "/students/registration" },
    ],
  },
  {
    label: "Finances",
    route: "/finances",
    icon: Landmark,
    shortcuts: [
      { label: "Finance Dashboard", route: "/finances" },
      { label: "School Fees", route: "/school-fees" },
    ],
  },
  {
    label: "Manage School",
    route: "/manage-school",
    icon: Clipboard,
    shortcuts: [
      { label: "Overview", route: "/manage-school" },
      { label: "Add Staff", route: "/manage-school/add-stuff" },
    ],
  },
];

type MainNavProps = {
  isExpanded: boolean;
  onToggle: () => void;
};

const MainNav = ({ isExpanded, onToggle }: MainNavProps) => {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Home: true,
    "School Fees": true,
    Students: true,
    Finances: false,
    "Manage School": true,
  });

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <section>
      <aside className={cn("fixed inset-y-4 left-0 z-40 hidden flex-col overflow-hidden border border-white/60 bg-[linear-gradient(180deg,rgba(15,23,42,0.96),rgba(20,83,45,0.94))] text-white shadow-[0_30px_80px_rgba(15,23,42,0.28)] backdrop-blur-xl transition-all duration-300 sm:flex", isExpanded ? "w-72 rounded-r-[2rem] px-3" : "w-20 rounded-r-[1.75rem] px-2")}>
        <div className="flex items-center justify-between px-2 py-5">
          <Link href="/" className="group flex h-12 items-center gap-3 rounded-full px-1">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/12 ring-1 ring-white/10">
              <Image src="/assets/logoSSS.png" width={32} height={32} alt="SSS Logo" className="rounded-xl" />
            </div>
            {isExpanded && (
              <div className="space-y-0.5">
                <span className="block text-sm font-semibold tracking-wide text-white">Sprout School Suite</span>
                <span className="block text-xs text-emerald-100/70">Operations demo workspace</span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={onToggle}
            className="rounded-xl border border-white/10 bg-white/10 p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
            aria-label="Toggle sidebar"
          >
            {isExpanded ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>

        {isExpanded && (
          <div className="mb-4 rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-xs text-emerald-50/80">
            Showcase-ready admin flows for enrolment, fees, staffing, and finance tracking.
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-1 pb-4">
          {navGroups.map((group) => {
            const Icon = group.icon;
            const isActive = pathname === group.route || pathname.startsWith(`${group.route}/`);
            const isOpen = openGroups[group.label] ?? false;

            if (!isExpanded) {
              return (
                <TooltipProvider key={group.label}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link href={group.route} className={cn("mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border transition-colors", isActive ? "border-amber-200/40 bg-amber-300/20 text-white shadow-lg" : "border-white/5 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white")}>
                        <Icon className="h-5 w-5" />
                        <span className="sr-only">{group.label}</span>
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right">{group.label}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            }

            return (
              <div key={group.label} className="mb-2 rounded-2xl border border-transparent">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  className={cn("flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition-colors", isActive ? "bg-white/14 text-white shadow-lg" : "text-white/80 hover:bg-white/10 hover:text-white")}
                >
                  <span className="flex items-center gap-3 text-sm font-medium">
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl border", isActive ? "border-amber-200/30 bg-amber-300/20" : "border-white/10 bg-white/5")}>
                      <Icon className="h-4 w-4" />
                    </span>
                    {group.label}
                  </span>
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {isOpen && (
                  <div className="mt-2 space-y-1 pl-12 pr-2 pb-2">
                    {group.shortcuts.map((shortcut) => {
                      const isShortcutActive = pathname === shortcut.route || pathname.startsWith(`${shortcut.route}/`);
                      return (
                        <Link
                          key={shortcut.route}
                          href={shortcut.route}
                          className={cn("block rounded-xl px-3 py-2 text-xs transition-colors", isShortcutActive ? "bg-amber-300/18 font-medium text-amber-50" : "text-emerald-50/70 hover:bg-white/8 hover:text-white")}
                        >
                          {shortcut.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* <nav className="border-t px-2 py-3">
          {isExpanded ? (
            <Link href="/settings" className={cn("flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-accent", activeRoot === "Settings" ? "bg-green-100" : "") }>
              <span className="flex items-center gap-2"><Settings className="h-4 w-4" />Settings</span>
            </Link>
          ) : (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link href="/settings" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-accent">
                    <Settings className="h-5 w-5" />
                    <span className="sr-only">Settings</span>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">Settings</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </nav> */}
      </aside>
    </section>
  );
};

export default MainNav;
