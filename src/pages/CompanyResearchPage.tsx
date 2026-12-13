import { QuarterlyChart } from "../components/Charts";
import type { Company, ResearchReport } from "../types";

export function CompanyResearchPage({
  company,
  reports,
  isSaved,
  onToggleWatchlist,
  onSelectReport,
  onOpenAssistant,
}: {
  company: Company;
  reports: ResearchReport[];
  isSaved: boolean;
  onToggleWatchlist: (ticker: string) => void;
  onSelectReport: (id: string) => void;
  onOpenAssistant: (ticker: string) => void;
}) {
  return (
    <div className="space-y-8">
      {/* Company Header & Source Attribution */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {company.exchange} · {company.sector} · Source: {company.dataSource} ·
            Period: {company.reportingPeriod} · As of {company.dataAsOfDate}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {company.name} ({company.ticker})
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {company.whatItDoes}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleWatchlist(company.ticker)}
            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {isSaved ? "Saved in Watchlist" : "Save Company"}
          </button>
          <button
            type="button"
            onClick={() => onOpenAssistant(company.ticker)}
            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Ask Research Assistant
          </button>
        </div>
      </div>

      {/* Plain-English Financial Snapshot */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: "Share Price",
            value: `$${company.priceUsd < 5 ? company.priceUsd.toFixed(4) : company.priceUsd.toFixed(2)}`,
          },
          { label: "Market Cap", value: `$${company.marketCapUsdB}B` },
          {
            label: "P/E Multiple",
            value: company.peRatio > 0 ? `${company.peRatio.toFixed(1)}x` : "—",
          },
          {
            label: "Gross Margin",
            value:
              company.grossMarginPct > 0
                ? `${company.grossMarginPct.toFixed(1)}%`
                : "—",
          },
          {
            label: "Return on Equity",
            value: company.roePct > 0 ? `${company.roePct.toFixed(1)}%` : "—",
          },
          {
            label: "Debt / Equity",
            value: `${company.debtToEquity.toFixed(2)}x`,
          },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {m.label}
            </div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Company Overview: Founder, Leadership & Financial Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Founder, History &amp; Leadership
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {company.foundedInfo}
          </p>
          <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Key Executives &amp; Leadership
            </div>
            <ul className="space-y-1.5 text-sm">
              {company.leadership.map((person) => (
                <li
                  key={person.name}
                  className="flex items-center justify-between gap-4"
                >
                  <span className="font-medium text-slate-900 dark:text-white">
                    {person.name}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 text-right">
                    {person.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Financial Summary ({company.reportingPeriod})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Revenue (Sales)
              </div>
              <div className="mt-1 font-medium text-slate-900 dark:text-white">
                {company.financialSummary.revenue}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Profit / Net Income
              </div>
              <div className="mt-1 font-medium text-slate-900 dark:text-white">
                {company.financialSummary.netIncome}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Total Debt
              </div>
              <div className="mt-1 font-medium text-slate-900 dark:text-white">
                {company.financialSummary.totalDebt}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Free Cash Flow
              </div>
              <div className="mt-1 font-medium text-slate-900 dark:text-white">
                {company.financialSummary.freeCashFlow}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Clearly Separated Share Structure & Ownership */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Share Count, Public Float &amp; Ownership Breakdown
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Total shares issued, shares available for public trading, daily
            trading volume, and major shareholders are listed separately below.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Shares Outstanding
            </div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {company.ownership.sharesOutstanding}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Public Float (Tradeable Shares)
            </div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {company.ownership.publicFloat}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Average Daily Trading Volume
            </div>
            <div className="mt-1 font-semibold text-slate-900 dark:text-white">
              {company.ownership.avgDailyVolume}
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Major Shareholders &amp; Ownership Concentration
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {company.ownership.majorShareholders.map((sh) => (
              <div
                key={sh.holder}
                className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-slate-900 dark:text-white">
                  {sh.holder}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 text-right">
                  {sh.stakeNote}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quarterly Financials Chart */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Quarterly Revenue, EBITDA &amp; Free Cash Flow
        </h2>
        <QuarterlyChart data={company.quarterly} />
      </section>

      {/* Competitors, Risks, Recent Developments, Public Filings */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Major Business Risks
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {company.riskFactors.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Main Competitors &amp; Recent Developments
          </h2>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Key competitors:{" "}
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {company.competitors.join(", ")}
            </span>
          </div>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {company.recentDevelopments.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Company Disclosures & Available Reports */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Company Disclosures &amp; Reference Sources
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {company.publicFilings.map((f) => (
              <div
                key={f.label}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">
                    {f.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {f.source}
                  </div>
                </div>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  {f.period}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Research Reports for {company.ticker}
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No reports published yet for {company.ticker}.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {r.title}
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                      {r.sha256Hex}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectReport(r.id)}
                    className="text-xs font-medium text-teal-700 dark:text-teal-400 underline shrink-0"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
