export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-800 ${className}`}
    />
  );
}

export function StatCardsSkeleton({
  count = 4,
  columns = "md:grid-cols-4",
}: {
  count?: number;
  columns?: string;
}) {
  return (
    <div className={`grid grid-cols-2 ${columns} gap-4 mb-6`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-slate-900 border border-slate-800 rounded-xl p-4"
        >
          <Skeleton className="h-3 w-20 mb-3" />
          <Skeleton className="h-7 w-24" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
  hiddenColumns = [],
}: {
  rows?: number;
  columns?: number;
  hiddenColumns?: number[];
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-b border-slate-800 last:border-0">
          {Array.from({ length: columns }).map((_, c) => (
            <td
              key={c}
              className={`px-6 py-4 ${
                hiddenColumns.includes(c) ? "hidden md:table-cell" : ""
              }`}
            >
              <Skeleton
                className={
                  c === 0
                    ? "h-4 w-32"
                    : c === columns - 1
                      ? "h-4 w-16"
                      : "h-4 w-20"
                }
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function DashboardSkeleton() {
  return (
    <div>
      <Skeleton className="h-7 w-64 mb-2" />
      <Skeleton className="h-4 w-80 max-w-full mb-8" />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5"
          >
            <div className="flex items-center justify-between mb-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-28" />
          </div>
        ))}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <Skeleton className="h-4 w-40 mb-4" />
        <Skeleton className="h-56 w-full" />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <Skeleton className="h-4 w-36 mb-4" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2">
              <div className="flex items-center gap-3">
                <Skeleton className="h-7 w-7 rounded-lg" />
                <div>
                  <Skeleton className="h-4 w-40 mb-2" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
