"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Home, Sprout, PanelLeft, Archive, Users, Landmark, Clipboard, User, Search, LogOut, Bell, Sparkles } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type Me = { fullName: string; email: string; role: string; profileImage?: string };

const HeaderNav = () => {
  const [me, setMe] = useState<Me | null>(null);
  const router = useRouter();
  const todayLabel = new Intl.DateTimeFormat("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setMe(data.user);
        }
      })
      .catch(() => undefined);
  }, []);

  const initials = useMemo(() => {
    if (!me?.fullName) return "U";
    const parts = me.fullName.split(" ").filter(Boolean);
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [me?.fullName]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 px-1 pt-1 sm:px-0">
      <div className="glassmorphism flex min-h-[76px] items-center gap-4 rounded-[28px] px-4 py-3 sm:px-6">
      <Sheet>
        <SheetTrigger asChild>
          <Button size="icon" variant="outline" className="sm:hidden">
            <PanelLeft className="h-5 w-5" />
            <span className="sr-only">Toggle Menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="sm:max-w-xs bg-[linear-gradient(180deg,#0f172a,#14532d)] text-white">
          <nav className="grid gap-1 text-lg font-medium">
            <Link href="#" className="group flex h-12 w-12 shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 text-lg font-semibold text-primary-foreground md:text-base">
              <Sprout className="h-5 w-5 transition-all group-hover:scale-110" />
              <span className="sr-only">Sprouts School Suite</span>
            </Link>
            <Link href="/" className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-white/10"><Home className="h-5 w-5" />Home</Link>
            <Link href="/school-fees" className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-white/10"><Archive className="h-5 w-5" />School Fees</Link>
            <Link href="/students" className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-white/10"><Users className="h-5 w-5" />Students</Link>
            <Link href="/finances" className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-white/10"><Landmark className="h-5 w-5" />Finances</Link>
            <Link href="/manage-school" className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-white/10"><Clipboard className="h-5 w-5" />Manage School</Link>
            <Link href="/settings" className="flex items-center gap-4 rounded-xl px-3 py-2.5 hover:bg-white/10"><User className="h-5 w-5" />Settings</Link>
          </nav>
        </SheetContent>
      </Sheet>

      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-700/70">
          <Sparkles className="h-3.5 w-3.5" />
          Demo command center
        </div>
        <h1 className="pt-1 text-2xl font-bold text-stone-900 sm:text-[2rem]">Sprout School Suite</h1>
        <p className="text-sm text-stone-500">{todayLabel}</p>
      </div>
      <div className="relative ml-auto hidden flex-1 md:grow md:basis-[320px] lg:max-w-md">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input type="search" placeholder="Search students, classes, payments..." className="w-full pl-9" />
      </div>

      {me && (
        <div className="hidden md:flex items-center gap-3 rounded-2xl border border-white/60 bg-white/70 px-3 py-2">
          <Avatar className="h-10 w-10 border border-emerald-200">
            <AvatarImage src={me.profileImage || ""} alt={me.fullName} />
            <AvatarFallback className="bg-emerald-100 text-emerald-900">{initials}</AvatarFallback>
          </Avatar>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-stone-800">{me.fullName}</p>
            <p className="text-xs uppercase tracking-[0.18em] text-stone-500">{me.role}</p>
          </div>
        </div>
      )}
      <Button variant="outline" size="icon" className="hidden sm:inline-flex">
        <Bell className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={logout}>
        <LogOut className="h-5 w-5" />
      </Button>
      </div>
    </header>
  );
};

export default HeaderNav;
