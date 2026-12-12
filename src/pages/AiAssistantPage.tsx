import { useState } from "react";
import { apiRequest } from "../api";
import type {
  Company,
  InvestmentAsset,
  PageId,
  ResearchReport,
} from "../types";

type AnalysisResponse = {
  analysis: {
    title: string;
    rating: "Outperform" | "Neutral" | "Underperform";
    targetPriceUsd: number;
    executiveSummary: string;
    valuationThesis: string;
    reportedFacts?: string[];
    calculatedMetrics?: string[];
    analystInterpretation?: string[];
    hypotheticalScenarios?: string[];
    unknownOrUnverified?: string[];
    sourcesCited?: string[];
    riskFactors: string[];
    disclaimer?: string;
  };
  savedReport: ResearchReport | null;
};

const SUGGESTED_QUESTIONS = [
  "Is this company or fund financially healthy?",
  "How do its fees, yield, and cash flows look?",
  "What are the main risks I should understand?",
  "Who operates or controls it, and what is its structure?",
  "What are illustrative upside and downside scenarios?",
  "How does this fit into a diversified portfolio?",
];

export function AiAssistantPage({
  companies,
  assets,
  hasPortfolio,
  initialTicker,
  token,
  onReportCreated,
  onSelectReport,
  onNavigate,
}: {
  companies: Company[];
  assets: InvestmentAsset[];
  hasPortfolio: boolean;
  initialTicker: string;
  token: string | null;
  onReportCreated: (report: ResearchReport) => void;
  onSelectReport: (id: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [ticker, setTicker] = useState(
    initialTicker || companies[0]?.ticker || assets[0]?.ticker || "AAPL",
  );
  const [prompt, setPrompt] = useState(
    "Is this company or fund financially healthy?",
  );
  const [saveAsReport, setSaveAsReport] = useState(true);
  const [includePortfolio, setIncludePortfolio] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);

  const selectedCompany = companies.find((c) => c.ticker === ticker);
  const selectedAsset = assets.find((a) => a.ticker === ticker);

  // Build deduplicated selectable options combining companies and catalogue assets
  const optionTickers = Array.from(
    new Map<string, { ticker: string; label: string }>(
      [
        ...companies.map((c) => [
          c.ticker,
          { ticker: c.ticker, label: `${c.ticker} — ${c.name} (Company Research)` },
        ] as const),
        ...assets.map((a) => [
          a.ticker,
          { ticker: a.ticker, label: `${a.ticker} — ${a.name} (${a.assetType})` },
        ] as const),
      ],
    ).values(),
  );

  const runAnalysis = async (questionOverride?: string) => {
    const activePrompt = (questionOverride ?? prompt).trim();
    if (!activePrompt) return;
    if (!token) {
      onNavigate("auth");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalysisResponse>("/api/ai/analyze", {
        method: "POST",
        token,
        body: {
          ticker,
          prompt: activePrompt,
          saveAsReport,
          includePortfolio: hasPortfolio && includePortfolio,
        },
      });
      setResult(res);
      if (res.savedReport) {
        onReportCreated(res.savedReport);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI investment research request failed",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
          AI Investment Analyst
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
          Ask questions in plain English about stocks, ETFs, index funds, bonds,
          or your portfolio. InvestIQ clearly separates reported facts,
          calculated metrics, interpretation, illustrative scenarios, and
          unverified gaps.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runAnalysis();
        }}
        className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] p-6 space-y-5"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Company or Investment Asset
            </label>
            <select
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
            >
              {optionTickers.map((opt) => (
                <option key={opt.ticker} value={opt.ticker}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-end gap-5 pb-2">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-[#F5F5F5] cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsReport}
                onChange={(e) => setSaveAsReport(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 dark:border-[#8C6A22]"
              />
              Save as SHA-256 verifiable report
            </label>
            {hasPortfolio && (
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-[#E8CD82] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePortfolio}
                  onChange={(e) => setIncludePortfolio(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 dark:border-[#8C6A22]"
                />
                Include my portfolio summary
              </label>
            )}
          </div>
        </div>

        {(selectedCompany || selectedAsset) && (
          <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            Reference dataset:{" "}
            {selectedCompany?.dataSource ?? selectedAsset?.dataSource} · As of{" "}
            {selectedCompany?.dataAsOfDate ?? selectedAsset?.dataAsOfDate}
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-600 dark:text-[#A7A7A7]">
            Common Plain-English Questions
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setPrompt(q)}
                className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
                  prompt === q
                    ? "border-teal-600 dark:border-[#D4AF37] bg-teal-50 dark:bg-[#8C6A22]/25 text-teal-900 dark:text-[#E8CD82] font-medium"
                    : "border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] text-slate-700 dark:text-[#A7A7A7] hover:border-slate-300 dark:hover:border-[#8C6A22]"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
            Your Question
          </label>
          <textarea
            rows={3}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
        >
          {loading ? "Analysing Data…" : "Get Plain-English Analysis"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-[#8C6A22] bg-amber-50 dark:bg-[#8C6A22]/20 p-4 text-sm text-amber-900 dark:text-[#E8CD82]"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-[#8C6A22]/30 pb-4">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-[#E8CD82]">
                {ticker} · Reference View: {result.analysis.rating}
              </div>
              <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-[#F5F5F5]">
                {result.analysis.title}
              </h2>
            </div>
            {result.savedReport && (
              <button
                type="button"
                onClick={() => onSelectReport(result.savedReport!.id)}
                className="rounded-md bg-teal-700 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-teal-600 dark:hover:bg-[#E8CD82] whitespace-nowrap"
              >
                Open Saved Report
              </button>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Plain-English Summary
            </h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-[#F5F5F5]">
              {result.analysis.executiveSummary}
            </p>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              {result.analysis.valuationThesis}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {result.analysis.reportedFacts &&
              result.analysis.reportedFacts.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-[#E8CD82]">
                    1. Reported Facts
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-[#F5F5F5]">
                    {result.analysis.reportedFacts.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

            {result.analysis.calculatedMetrics &&
              result.analysis.calculatedMetrics.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-[#E8CD82]">
                    2. Calculated Metrics
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-[#F5F5F5]">
                    {result.analysis.calculatedMetrics.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

            {result.analysis.analystInterpretation &&
              result.analysis.analystInterpretation.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-[#E8CD82]">
                    3. Analyst Interpretation
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-[#F5F5F5]">
                    {result.analysis.analystInterpretation.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </div>
              )}

            {result.analysis.hypotheticalScenarios &&
              result.analysis.hypotheticalScenarios.length > 0 && (
                <div className="rounded-lg border border-amber-200 dark:border-[#8C6A22]/50 bg-amber-50/40 dark:bg-[#111111] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-[#D4AF37]">
                    4. Hypothetical Scenarios (Illustrative Only)
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-[#F5F5F5]">
                    {result.analysis.hypotheticalScenarios.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
          </div>

          {result.analysis.unknownOrUnverified &&
            result.analysis.unknownOrUnverified.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-4 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-[#A7A7A7]">
                  5. Unknown or Unverified Information
                </h3>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-[#A7A7A7]">
                  {result.analysis.unknownOrUnverified.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
            )}

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Key Risks to Watch
            </h3>
            <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-[#A7A7A7] space-y-1">
              {result.analysis.riskFactors.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>

          {result.analysis.sourcesCited &&
            result.analysis.sourcesCited.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                <span className="font-semibold text-slate-700 dark:text-[#E8CD82]">
                  Sources Cited:{" "}
                </span>
                {result.analysis.sourcesCited.join(" · ")}
              </div>
            )}

          {result.analysis.disclaimer && (
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-3 text-xs text-slate-600 dark:text-[#A7A7A7]">
              {result.analysis.disclaimer}
            </div>
          )}

          {result.savedReport && (
            <div className="border-t border-slate-200 dark:border-[#8C6A22]/30 pt-4 font-mono text-xs text-slate-600 dark:text-[#A7A7A7] break-all">
              SHA-256 Digest: {result.savedReport.sha256Hex}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
