import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck, ShieldQuestion, ExternalLink, FileCheck2 } from "lucide-react";
import { apiRequest } from "../api";
import type { PageId, ScamVerificationReport, VerificationStatusText } from "../types";

function getStatusBadgeStyle(status: VerificationStatusText) {
  switch (status) {
    case "Verified against available official records.":
      return {
        wrapper:
          "border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200",
        dot: "bg-emerald-500",
        Icon: ShieldCheck,
      };
    case "Appears legitimate, but further checks are needed.":
      return {
        wrapper:
          "border-[#D4AF37]/60 dark:border-[#8C6A22] bg-amber-50 dark:bg-[#8C6A22]/20 text-amber-950 dark:text-[#E8CD82]",
        dot: "bg-[#D4AF37]",
        Icon: ShieldQuestion,
      };
    case "Suspicious — important warning signs found.":
      return {
        wrapper:
          "border-red-300 dark:border-red-800/80 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200",
        dot: "bg-red-500",
        Icon: ShieldAlert,
      };
    default:
      return {
        wrapper:
          "border-slate-300 dark:border-[#8C6A22]/35 bg-slate-100 dark:bg-[#111111] text-slate-800 dark:text-[#F5F5F5]",
        dot: "bg-slate-400",
        Icon: ShieldQuestion,
      };
  }
}

export function VerifyInvestmentPage({
  token,
  onNavigate,
}: {
  token: string | null;
  onNavigate: (page: PageId) => void;
}) {
  const [url, setUrl] = useState("");
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ScamVerificationReport | null>(null);
  const [history, setHistory] = useState<ScamVerificationReport[]>([]);

  useEffect(() => {
    if (!token) {
      setHistory([]);
      return;
    }
    apiRequest<{ checks: ScamVerificationReport[] }>(
      "/api/verify-investment/history",
      { token },
    )
      .then((res) => setHistory(res.checks))
      .catch(() => {
        // Ignore history fetch errors cleanly
      });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ report: ScamVerificationReport }>(
        "/api/verify-investment",
        {
          method: "POST",
          token: token ?? undefined,
          body: {
            url: url.trim(),
            context: context.trim() || undefined,
          },
        },
      );
      setReport(res.report);
      if (token) {
        setHistory((prev) => [res.report, ...prev.filter((c) => c.id !== res.report.id)].slice(0, 15));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify submitted website.",
      );
    } finally {
      setLoading(false);
    }
  };

  const badge = report ? getStatusBadgeStyle(report.status) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Verify Investment Link &amp; Check for Warning Signs
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7] max-w-2xl">
            Paste an unknown investment website, broker URL, or promotion link.
            InvestIQ safely inspects public website details, checks domain
            consistency and regulatory claims, and highlights red flags without
            clicking risky links on your device.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("verify")}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-white dark:bg-[#171717] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#111111]"
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Research Report SHA-256 Verifier
        </button>
      </div>

      {/* Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4"
      >
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
            Website or Investment Link URL (https:// or http://)
          </label>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example-investment-offer.com"
            className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3.5 py-2.5 text-sm text-slate-900 dark:text-[#F5F5F5] placeholder:text-slate-400 dark:placeholder:text-[#A7A7A7]/60 focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
            Optional Context (Where you found it, claimed returns, or company name)
          </label>
          <textarea
            rows={2}
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="e.g. Sent on social media claiming guaranteed 18% monthly returns affiliated with Vanguard..."
            className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3.5 py-2 text-sm text-slate-900 dark:text-[#F5F5F5] placeholder:text-slate-400 dark:placeholder:text-[#A7A7A7]/60 focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            Private/local network addresses are blocked automatically. Checks
            evaluate verifiable evidence honestly and do not replace regulator
            lookups.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
          >
            {loading ? "Inspecting Link…" : "Verify Investment Link"}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {/* Structured Verification Report */}
      {report && badge && (
        <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-[#8C6A22]/30 pb-5">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                Verification Report · Checked{" "}
                {new Date(report.checkedAt).toLocaleString()}
              </div>
              <div className="flex items-center gap-2 font-mono text-sm font-semibold text-slate-900 dark:text-[#F5F5F5] break-all">
                <span>{report.submittedUrl}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#D4AF37]" />
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold ${badge.wrapper}`}
            >
              <badge.Icon className="h-4 w-4 shrink-0" />
              <span>{report.status}</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#E8CD82]">
              Overall Assessment
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-[#F5F5F5]">
              {report.assessmentSummary}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                Claimed Company / Offer
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                {report.claimedCompany}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                Identified Operator
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                {report.identifiedOperator}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                Regulatory Status
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                {report.regulatoryStatus}
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-[#E8CD82]">
                Available Evidence
              </h2>
              {report.availableEvidence.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  No positive official verification records found.
                </p>
              ) : (
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-[#F5F5F5]">
                  {report.availableEvidence.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-red-800 dark:text-red-300">
                Suspicious Indicators
              </h2>
              {report.suspiciousIndicators.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-[#A7A7A7]">
                  No high-severity scam patterns detected in the scanned page.
                </p>
              ) : (
                <ul className="list-disc pl-4 space-y-1 text-xs text-red-900 dark:text-red-200">
                  {report.suspiciousIndicators.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {report.inconsistencies.length > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-[#8C6A22]/45 bg-amber-50/50 dark:bg-[#111111] p-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-[#E8CD82]">
                Inconsistencies &amp; Gaps
              </h2>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800 dark:text-[#F5F5F5]">
                {report.inconsistencies.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t border-slate-200 dark:border-[#8C6A22]/25 pt-4 text-xs text-slate-500 dark:text-[#A7A7A7]">
            <span className="font-semibold text-slate-700 dark:text-[#F5F5F5]">
              Sources Checked:{" "}
            </span>
            {report.sourcesChecked.join(" · ")}
          </div>
        </section>
      )}

      {/* Recent Checks */}
      {token && history.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Your Recent Link Verification Checks
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25 rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717]">
            {history.map((item) => {
              const itemBadge = getStatusBadgeStyle(item.status);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setReport(item)}
                  className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-[#111111]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-mono text-xs font-semibold text-slate-900 dark:text-[#F5F5F5] truncate">
                      {item.submittedUrl}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                      {item.claimedCompany} ·{" "}
                      {new Date(item.checkedAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${itemBadge.wrapper}`}
                  >
                    {item.status}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
