import type { Company, PageId } from "../types";

export function SavedCompaniesPage({
  companies,
  watchlistTickers,
  onToggleWatchlist,
  onSelectCompany,
  onNavigate,
}: {
  companies: Company[];
  watchlistTickers: string[];
  onToggleWatchlist: (ticker: string) => void;
  onSelectCompany: (ticker: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const saved = companies.filter((c) => watchlistTickers.includes(c.ticker));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Saved Companies
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Follow public companies you are researching so you can open their
            financials, ownership structure, and reports in one click.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("discover")}
          className="rounded-md bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500 whitespace-nowrap"
        >
          Browse All Companies
        </button>
      </div>

      {saved.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You have not saved any companies yet.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("discover")}
            className="rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            Go to Analyse Companies
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {saved.map((c) => (
            <div
              key={c.ticker}
              className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.ticker} · {c.exchange} · {c.sector}
                    </div>
                    <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                      {c.name}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                      ${c.priceUsd.toFixed(2)}
                    </div>
                    <div
                      className={`font-mono text-xs tabular-nums ${
                        c.changePct24h >= 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-700 dark:text-red-400"
                      }`}
                    >
                      {c.changePct24h >= 0 ? "+" : ""}
                      {c.changePct24h.toFixed(2)}%
                    </div>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {c.whatItDoes}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-slate-500 dark:text-slate-400">
                  <div>Revenue: {c.financialSummary.revenue}</div>
                  <div>Free Cash Flow: {c.financialSummary.freeCashFlow}</div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(c.ticker)}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400"
                >
                  Remove from Saved
                </button>
                <button
                  type="button"
                  onClick={() => onSelectCompany(c.ticker)}
                  className="rounded-md bg-slate-900 dark:bg-teal-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500"
                >
                  Open Company Analysis
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
