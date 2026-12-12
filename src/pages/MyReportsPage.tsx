import type {
  EscrowOrder,
  PageId,
  ResearchReport,
  UserAccount,
} from "../types";

export function MyReportsPage({
  user,
  reports,
  recentReportIds,
  orders,
  onSelectReport,
  onNavigate,
}: {
  user: UserAccount | null;
  reports: ResearchReport[];
  recentReportIds: string[];
  orders: EscrowOrder[];
  onSelectReport: (id: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const myAuthored = user
    ? reports.filter((r) => r.authorId === user.id)
    : [];
  const unlockedFromOrders = reports.filter((r) =>
    orders.some(
      (o) =>
        o.reportSha256Hex === r.sha256Hex &&
        (o.state === "Delivered" || o.state === "Released"),
    ),
  );
  const recentlyViewed = recentReportIds
    .map((id) => reports.find((r) => r.id === id))
    .filter((r): r is ResearchReport => Boolean(r));

  const renderSection = (
    title: string,
    emptyText: string,
    items: ResearchReport[],
  ) => (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-sm text-slate-600 dark:text-slate-300">
          {emptyText}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {items.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {r.ticker} · {r.category} · {r.coveragePeriod} ·{" "}
                  {r.commitmentStatus === "Anchored" && r.cardanoTxHash
                    ? "Verified on Cardano"
                    : r.commitmentStatus}
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {r.title}
                </div>
                <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                  SHA-256: {r.sha256Hex}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectReport(r.id)}
                className="rounded-md border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
              >
                Open Report
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Reports Library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Access reports you have authored, research delivered through
            marketplace escrow, and reports you viewed recently.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate("assistant")}
            className="rounded-md border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            Ask AI Assistant
          </button>
          <button
            type="button"
            onClick={() => onNavigate("provider")}
            className="rounded-md bg-slate-900 dark:bg-teal-600 px-3.5 py-2 text-xs font-medium text-white"
          >
            Publish Report
          </button>
        </div>
      </div>

      {renderSection(
        "Reports You Authored",
        "You haven't authored any reports yet. Create one from a company's research page or the Provider Desk.",
        myAuthored,
      )}

      {renderSection(
        "Purchased & Delivered Reports",
        "Reports delivered through your marketplace escrow purchases will appear here.",
        unlockedFromOrders,
      )}

      {renderSection(
        "Recently Viewed",
        "Open any report in the platform to keep quick access here.",
        recentlyViewed,
      )}

      {renderSection(
        "All Public Platform Reports",
        "No reports found.",
        reports,
      )}
    </div>
  );
}
