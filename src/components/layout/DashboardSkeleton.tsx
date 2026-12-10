interface DashboardSkeletonProps {
  label: string;
}

/**
 * Renders the structural app frame while layout-level session verification streams.
 */
export default function DashboardSkeleton({ label }: DashboardSkeletonProps) {
  return (
    <div
      className="min-h-dvh bg-slate-50"
      role="status"
      aria-label={label}
    >
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-70 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex h-17.5 items-center gap-3 border-b border-slate-200 px-5">
          <div className="h-11 w-11 animate-pulse rounded-xl bg-slate-200" />
          <div className="h-5 w-36 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="space-y-3 px-4 py-6">
          <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
          <div className="mt-4 h-3 w-24 animate-pulse rounded bg-slate-100" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
        </div>
      </div>

      <div className="min-h-dvh lg:ml-70">
        <div className="flex h-[70px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="space-y-2">
            <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
            <div className="hidden h-3 w-44 animate-pulse rounded bg-slate-100 sm:block" />
          </div>
          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
        </div>

        <main className="p-5 sm:p-6 lg:p-8">
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            </div>
          </div>
          <span className="sr-only">{label}</span>
        </main>
      </div>
    </div>
  );
}
