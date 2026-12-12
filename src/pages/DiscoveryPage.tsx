import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Company } from "../types";

export function DiscoveryPage({
  companies,
  watchlistTickers,
  onToggleWatchlist,
  onSelectCompany,
}: {
  companies: Company[];
  watchlistTickers: string[];
  onToggleWatchlist: (ticker: string) => void;
  onSelectCompany: (ticker: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("All");

  const sectors = useMemo(
    () => ["All", ...Array.from(new Set(companies.map((c) => c.sector)))],
    [companies],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
      if (sector !== "All" && c.sector !== sector) return false;
      if (!q) return true;
      return (
        c.ticker.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q) ||
        c.whatItDoes.toLowerCase().includes(q)
      );
    });
  }, [companies, query, sector]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Analyse Companies
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Search public companies to understand what they do, who leads them,
          how ownership is split, and how their revenue, profit, debt, and cash
          flow have changed.
        </p>
      </div>

      {/* Quick Pick Bar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">
          Quick look:
        </span>
        {companies.slice(0, 6).map((c) => (
          <button
            key={c.ticker}
            type="button"
            onClick={() => onSelectCompany(c.ticker)}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 dark:hover:border-teal-400"
          >
            {c.name} ({c.ticker})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company name, ticker, or sector…"
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-white focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-200/70 dark:bg-slate-800 p-1">
          {sectors.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSector(s)}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                sector === s
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Sector</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-right">Market Value</th>
              <th className="px-4 py-3 text-right">Shares Out.</th>
              <th className="px-4 py-3 text-right">P/E</th>
              <th className="px-4 py-3 text-right">As Of</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((c) => {
              const watched = watchlistTickers.includes(c.ticker);
              return (
                <tr
                  key={c.ticker}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {c.name}
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {c.ticker} · {c.exchange}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {c.sector}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                    ${c.priceUsd.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    ${c.marketCapUsdB.toLocaleString()}B
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-slate-600 dark:text-slate-300">
                    {c.ownership.sharesOutstanding}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {c.peRatio > 0 ? `${c.peRatio.toFixed(1)}x` : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {c.dataAsOfDate}
                  </td>
                  <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(c.ticker)}
                      className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      {watched ? "Saved" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectCompany(c.ticker)}
                      className="text-xs font-semibold text-teal-700 dark:text-teal-400 underline"
                    >
                      Open Analysis
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No companies match your search criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
