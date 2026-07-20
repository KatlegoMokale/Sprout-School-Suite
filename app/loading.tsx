import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-8 px-1 pb-8" aria-label="Loading dashboard">
      <div className="rounded-[32px] border border-emerald-900/70 bg-gradient-to-br from-emerald-900 via-emerald-950 to-amber-950 p-7 sm:p-8">
        <Skeleton className="h-4 w-48 bg-emerald-950/70" />
        <Skeleton className="mt-5 h-12 max-w-lg bg-emerald-950/70" />
        <Skeleton className="mt-4 h-5 max-w-xl bg-emerald-950/70" />
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="rounded-[28px] border border-stone-200/80 bg-white/80 p-6 dark:border-slate-700 dark:bg-slate-900/80">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="mt-5 h-9 w-20" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[380px] rounded-[28px]" />
        <Skeleton className="h-[380px] rounded-[28px]" />
      </div>
    </div>
  );
}
