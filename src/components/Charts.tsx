import type { PortfolioSnapshot, QuarterlyMetric } from "../types";

export function QuarterlyChart({ data }: { data: QuarterlyMetric[] }) {
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.revenueUsdM, d.ebitdaUsdM, d.freeCashFlowUsdM]),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-[#A7A7A7]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-900 dark:bg-[#F5F5F5]" />
          Revenue ($M)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-amber-700 dark:bg-[#D4AF37]" />
          Operating EBITDA ($M)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-teal-700 dark:bg-[#8C6A22]" />
          Free Cash Flow ($M)
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-5 sm:grid-cols-4">
        {data.map((q) => {
          const revH = Math.max(6, Math.round((q.revenueUsdM / maxVal) * 140));
          const ebH = Math.max(6, Math.round((q.ebitdaUsdM / maxVal) * 140));
          const fcfH = Math.max(
            6,
            Math.round((q.freeCashFlowUsdM / maxVal) * 140),
          );
          return (
            <div key={q.period} className="flex flex-col justify-end space-y-3">
              <div className="flex h-40 items-end justify-center gap-2 border-b border-slate-200 dark:border-[#8C6A22]/30 pb-2">
                <div
                  title={`Revenue: $${q.revenueUsdM.toLocaleString()}M`}
                  className="w-5 rounded-t-xs bg-slate-900 dark:bg-[#F5F5F5] transition-all"
                  style={{ height: `${revH}px` }}
                />
                <div
                  title={`EBITDA: $${q.ebitdaUsdM.toLocaleString()}M`}
                  className="w-5 rounded-t-xs bg-amber-700 dark:bg-[#D4AF37] transition-all"
                  style={{ height: `${ebH}px` }}
                />
                <div
                  title={`FCF: $${q.freeCashFlowUsdM.toLocaleString()}M`}
                  className="w-5 rounded-t-xs bg-teal-700 dark:bg-[#8C6A22] transition-all"
                  style={{ height: `${fcfH}px` }}
                />
              </div>
              <div className="space-y-0.5 text-center">
                <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  {q.period}
                </div>
                <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#A7A7A7]">
                  ${q.revenueUsdM.toLocaleString()}M
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PortfolioValueChart({
  snapshots,
}: {
  snapshots: PortfolioSnapshot[];
}) {
  if (snapshots.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-6 text-xs leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
        No recorded portfolio balance events yet. Your chart builds exclusively
        from real funding, buy, sell, and withdrawal events—we never invent
        synthetic historical returns.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...snapshots.map((s) => Math.max(s.totalPortfolioValueUsd, s.totalCostBasisUsd)),
  );
  const recent = snapshots.slice(-12);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#A7A7A7]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-900 dark:bg-[#D4AF37]" />
            Total Value ($)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-400 dark:bg-[#8C6A22]" />
            Holdings Cost Basis ($)
          </span>
        </div>
        <span>Showing {recent.length} recorded snapshots</span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2.5 rounded-xl border border-slate-200 dark:border-[#8C6A22]/35 bg-white dark:bg-[#111111] p-4 items-end">
        {recent.map((snap) => {
          const totalH = Math.max(
            8,
            Math.round((snap.totalPortfolioValueUsd / maxVal) * 116),
          );
          const costH = Math.max(
            4,
            Math.round((snap.totalCostBasisUsd / maxVal) * 116),
          );
          return (
            <div key={snap.id} className="flex flex-col items-center gap-1.5">
              <div className="flex h-32 items-end gap-1 border-b border-slate-200 dark:border-[#8C6A22]/25 pb-1.5 w-full justify-center">
                <div
                  title={`${snap.note} · Total: $${snap.totalPortfolioValueUsd.toFixed(2)}`}
                  className="w-2.5 rounded-t-xs bg-slate-900 dark:bg-[#D4AF37]"
                  style={{ height: `${totalH}px` }}
                />
                <div
                  title={`Cost Basis: $${snap.totalCostBasisUsd.toFixed(2)}`}
                  className="w-2 rounded-t-xs bg-slate-400 dark:bg-[#8C6A22]"
                  style={{ height: `${costH}px` }}
                />
              </div>
              <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-[#A7A7A7] truncate max-w-full">
                {new Date(snap.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const ALLOCATION_COLORS = [
  "bg-slate-900 dark:bg-[#D4AF37]",
  "bg-amber-600 dark:bg-[#E8CD82]",
  "bg-teal-700 dark:bg-[#8C6A22]",
  "bg-sky-700 dark:bg-emerald-500",
  "bg-slate-400 dark:bg-[#A7A7A7]",
];

export function AllocationBreakdown({
  items,
}: {
  items: { category: string; valueUsd: number; sharePct: number }[];
}) {
  if (items.length === 0) {
    return (
      <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
        Allocation breakdown appears once you fund cash or purchase assets.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#080808]">
        {items.map((item, idx) => (
          <div
            key={item.category}
            title={`${item.category}: ${item.sharePct.toFixed(1)}%`}
            className={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]}
            style={{ width: `${Math.max(2, item.sharePct)}%` }}
          />
        ))}
      </div>
      <div className="space-y-2">
        {items.map((item, idx) => (
          <div
            key={item.category}
            className="flex items-center justify-between text-xs"
          >
            <span className="inline-flex items-center gap-2 text-slate-700 dark:text-[#F5F5F5]">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-xs ${ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]}`}
              />
              {item.category}
            </span>
            <span className="font-mono tabular-nums text-slate-600 dark:text-[#A7A7A7]">
              ${item.valueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({item.sharePct.toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
