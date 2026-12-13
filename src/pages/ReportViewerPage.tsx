import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import type {
  CardanoInfraStatus,
  PageId,
  ResearchReport,
} from "../types";

export function ReportViewerPage({
  reports,
  selectedReportId,
  cardanoStatus,
  onSelectReport,
  onNavigate,
}: {
  reports: ResearchReport[];
  selectedReportId: string;
  cardanoStatus: CardanoInfraStatus | null;
  onSelectReport: (id: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const report =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyOutput, setVerifyOutput] = useState<{
    verified: boolean;
    computedSha256Hex: string;
    committedSha256Hex: string | null;
  } | null>(null);

  useEffect(() => {
    setVerifyOutput(null);
    setError(null);
  }, [report?.id]);

  if (!report) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-[#A7A7A7]">
          No research reports available yet.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("assistant")}
          className="mt-4 rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808]"
        >
          Ask AI Investment Analyst
        </button>
      </div>
    );
  }

  const handleVerifyIntegrity = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{
        verified: boolean;
        computedSha256Hex: string;
        committedSha256Hex: string | null;
      }>("/api/verify", {
        method: "POST",
        body: { reportId: report.id },
      });
      setVerifyOutput(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const verificationLabel =
    report.commitmentStatus === "Anchored" && report.cardanoTxHash
      ? "Verified on Cardano"
      : report.commitmentStatus === "Revoked"
        ? "Revoked by author"
        : "Fingerprint prepared";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Company Research Report
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Review structured analysis, cited sources, and document SHA-256 fingerprint.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <label className="block text-xs font-medium text-slate-600 dark:text-[#A7A7A7] mb-1">
            Switch Report
          </label>
          <select
            value={report.id}
            onChange={(e) => onSelectReport(e.target.value)}
            className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.ticker} — {r.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-100"
        >
          {error}
        </div>
      )}

      <article className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-200 dark:border-[#8C6A22]/30 pb-6 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            {report.category} · Covers {report.companyName} ({report.ticker}) · Period:{" "}
            {report.coveragePeriod}
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-[#F5F5F5] leading-snug">
            {report.title}
          </h2>
          <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            Author: {report.authorName} · Created{" "}
            {new Date(report.createdAt).toLocaleDateString()} · Status:{" "}
            <span className="font-semibold text-slate-800 dark:text-[#E8CD82]">
              {verificationLabel}
            </span>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
              What This Report Investigates
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              {report.whatItInvestigates}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Sources Used
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-[#A7A7A7]">
              {report.sourcesUsed.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className="space-y-2 border-t border-slate-200 dark:border-[#8C6A22]/30 pt-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Executive Summary &amp; Analysis
          </h3>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-[#F5F5F5]">
            {report.executiveSummary}
          </p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
            {report.valuationThesis}
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Key Risks Highlighted
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-[#A7A7A7]">
            {report.riskFactors.map((rf) => (
              <li key={rf}>{rf}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 border-t border-slate-200 dark:border-[#8C6A22]/30 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                Document Integrity Fingerprint
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#A7A7A7] max-w-2xl">
                Confirm this research note matches its recorded SHA-256 fingerprint.
              </p>
            </div>
            <button
              type="button"
              onClick={handleVerifyIntegrity}
              disabled={busy}
              className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#080808] disabled:opacity-50"
            >
              {busy ? "Checking…" : "Check Document Fingerprint"}
            </button>
          </div>

          <div className="grid gap-2 rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4 text-xs">
            <div>
              <span className="text-slate-500 dark:text-[#A7A7A7]">
                Report SHA-256 Fingerprint:{" "}
              </span>
              <span className="font-mono font-medium text-slate-900 dark:text-[#F5F5F5] break-all">
                {report.sha256Hex}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-[#A7A7A7]">
                Registry Address:{" "}
              </span>
              <span className="font-mono text-slate-800 dark:text-[#E8CD82] break-all">
                {report.registryAddress ??
                  cardanoStatus?.registryAddressPreview ??
                  "Prepared off-chain"}
              </span>
            </div>
          </div>

          {verifyOutput && (
            <div
              className={`rounded-lg border p-4 text-xs ${
                verifyOutput.verified
                  ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100"
                  : "border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-100"
              }`}
            >
              <div className="font-semibold">
                {verifyOutput.verified
                  ? "Integrity Confirmed: Matches registered SHA-256 fingerprint."
                  : "Fingerprint Mismatch."}
              </div>
              <div className="mt-1 font-mono break-all">
                Computed SHA-256: {verifyOutput.computedSha256Hex}
              </div>
            </div>
          )}
        </section>
      </article>
    </div>
  );
}
