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
      <aside className={cn("fixed inset-y-4 left-0 z-40 hidden flex-col overflow-hidden border border-slate-700/70 bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(20,83,45,0.96))] text-white shadow-[0_30px_80px_rgba(15,23,42,0.28)] backdrop-blur-xl transition-all duration-300 sm:flex", isExpanded ? "w-72 rounded-r-[2rem] px-3" : "w-20 rounded-r-[1.75rem] px-2")}>
        <div className="flex items-center justify-between px-2 py-5">
          <Link href="/" className="group flex h-12 items-center gap-3 rounded-full px-1">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-800/70 ring-1 ring-slate-700/80">
              <Image src="/assets/logoSSS.png" width={32} height={32} alt="SSS Logo" className="rounded-xl" />
            </div>
            {isExpanded && (
              <div className="space-y-0.5">
                <span className="block text-sm font-semibold tracking-wide text-white">Sprout School Suite</span>
                <span className="block text-xs text-emerald-100/70">Daycare operations</span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={onToggle}
            className="rounded-xl border border-slate-700/80 bg-slate-800/60 p-2 text-slate-300 transition hover:border-emerald-700/60 hover:bg-emerald-900/60 hover:text-white"
            aria-label="Toggle sidebar"
          >
            {isExpanded ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>

        {isExpanded && (
          <div className="mb-4 rounded-2xl border border-emerald-800/55 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-50/75">
            Enrolment, fees, staffing, and finance in one workspace.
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
                      <Link href={group.route} className={cn("mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border transition-colors", isActive ? "border-amber-700/50 bg-amber-400/15 text-amber-50 shadow-lg" : "border-slate-700/60 bg-slate-800/40 text-slate-300 hover:border-emerald-800/70 hover:bg-emerald-950/50 hover:text-white")}>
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
                  className={cn("flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition-colors", isActive ? "bg-emerald-900/70 text-white shadow-lg" : "text-slate-300 hover:bg-slate-800/55 hover:text-white")}
                >
                  <span className="flex items-center gap-3 text-sm font-medium">
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl border", isActive ? "border-amber-700/45 bg-amber-400/15" : "border-slate-700/70 bg-slate-800/45")}>
                      <Icon className="h-4 w-4" />
                    </span>
                    {group.label}
                  </span>
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {isOpen && (
                  <div className="mt-2 space-y-1 pb-2 pl-12 pr-2">
                    {group.shortcuts.map((shortcut) => {
                      const isShortcutActive = pathname === shortcut.route || pathname.startsWith(`${shortcut.route}/`);
                      return (
                        <Link
                          key={shortcut.route}
                          href={shortcut.route}
                          className={cn("block rounded-xl px-3 py-2 text-xs transition-colors", isShortcutActive ? "bg-amber-400/15 font-medium text-amber-50" : "text-emerald-50/65 hover:bg-slate-800/55 hover:text-white")}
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
