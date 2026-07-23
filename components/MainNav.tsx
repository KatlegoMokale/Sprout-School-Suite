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
      <aside className={cn("fixed inset-y-4 left-0 z-40 hidden flex-col overflow-hidden border border-slate-800/80 bg-slate-950 text-white shadow-[0_22px_54px_rgba(15,23,42,0.22)] transition-all duration-300 sm:flex", isExpanded ? "w-72 rounded-r-lg px-3" : "w-20 rounded-r-lg px-2")}>
        <div className="flex items-center justify-between border-b border-slate-800 px-2 py-4">
          <Link href="/" className="group flex h-12 items-center gap-3 rounded-md px-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-900 ring-1 ring-slate-700/80">
              <Image src="/assets/logoSSS.png" width={32} height={32} alt="SSS Logo" className="rounded-xl" />
            </div>
            {isExpanded && (
              <div className="space-y-0.5">
                <span className="block text-sm font-semibold text-white">Sprout School Suite</span>
                <span className="block text-xs text-slate-400">Live daycare data</span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={onToggle}
            className="rounded-md border border-slate-700 bg-slate-900 p-2 text-slate-300 transition hover:border-teal-600 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            aria-label="Toggle sidebar"
          >
            {isExpanded ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>

        {isExpanded && (
          <div className="mx-1 my-4 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300">
            Enrolment, fees, staffing, and finance.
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
                      <Link href={group.route} className={cn("mb-2 flex h-12 w-12 items-center justify-center rounded-md border transition-colors", isActive ? "border-teal-500/70 bg-teal-500/15 text-teal-50" : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:bg-slate-800 hover:text-white")}>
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
              <div key={group.label} className="mb-2 rounded-md border border-transparent">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  className={cn("flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400", isActive ? "bg-teal-600/20 text-white ring-1 ring-teal-500/40" : "text-slate-300 hover:bg-slate-900 hover:text-white")}
                >
                  <span className="flex items-center gap-3 text-sm font-medium">
                    <span className={cn("flex h-8 w-8 items-center justify-center rounded-md border", isActive ? "border-teal-500/45 bg-teal-500/15" : "border-slate-800 bg-slate-900")}>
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
                          className={cn("block rounded-md px-3 py-2 text-xs transition-colors", isShortcutActive ? "bg-teal-500/15 font-medium text-teal-50" : "text-slate-400 hover:bg-slate-900 hover:text-white")}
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
