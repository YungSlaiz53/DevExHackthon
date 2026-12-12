import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import type {
  CardanoInfraStatus,
  CardanoNetworkId,
  MarketplaceListing,
  PageId,
  ResearchReport,
  WalletConnection,
} from "../types";

export function ReportViewerPage({
  reports,
  listings,
  selectedReportId,
  token,
  wallet,
  activeNetwork,
  cardanoStatus,
  onSelectReport,
  onReportUpdated,
  onOrderCreated,
  onTransactionRecorded,
  onNavigate,
}: {
  reports: ResearchReport[];
  listings: MarketplaceListing[];
  selectedReportId: string;
  token: string | null;
  wallet: WalletConnection | null;
  activeNetwork: CardanoNetworkId;
  cardanoStatus: CardanoInfraStatus | null;
  onSelectReport: (id: string) => void;
  onReportUpdated: (report: ResearchReport) => void;
  onOrderCreated: () => void;
  onTransactionRecorded: () => void;
  onNavigate: (page: PageId) => void;
}) {
  const report =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  const matchingListing = report
    ? listings.find((l) => l.reportId === report.id && l.published)
    : undefined;

  const [txHashInput, setTxHashInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifyOutput, setVerifyOutput] = useState<{
    verified: boolean;
    computedSha256Hex: string;
    committedSha256Hex: string | null;
  } | null>(null);

  useEffect(() => {
    if (!report || !token) return;
    void apiRequest(`/api/reports/${report.id}/view`, {
      method: "POST",
      token,
    }).catch(() => {});
  }, [report?.id, token]);

  if (!report) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          No research reports available yet.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("assistant")}
          className="mt-4 rounded-md bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-medium text-white"
        >
          Ask Research Assistant
        </button>
      </div>
    );
  }

  const handleVerifyIntegrity = async () => {
    setBusy("verify");
    setError(null);
    setNotice(null);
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
      setBusy(null);
    }
  };

  const handlePurchase = async () => {
    if (!matchingListing) return;
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (activeNetwork === "mainnet") {
      setError(
        "Mainnet is read-only / unavailable. Switch to Preprod or Yaci DevKit in Wallet Connection to lock escrow.",
      );
      return;
    }
    setBusy("buy");
    setError(null);
    setNotice(null);
    try {
      await apiRequest("/api/marketplace/orders", {
        method: "POST",
        token,
        body: {
          listingId: matchingListing.id,
          buyerAddress: wallet?.address,
          network: activeNetwork,
        },
      });
      onOrderCreated();
      onTransactionRecorded();
      setNotice(
        `Escrow order created for ${matchingListing.priceAda} ADA (${activeNetwork.toUpperCase()}). Open Buy Research to track delivery and settlement.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Purchase failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleAnchor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onNavigate("auth");
      return;
    }
    setBusy("anchor");
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{
        report: ResearchReport;
        validatorAddress: string | null;
        requiresWalletSubmission: boolean;
      }>(`/api/reports/${report.id}/anchor`, {
        method: "POST",
        token,
        body: {
          network: activeNetwork,
          ...(txHashInput.trim() ? { cardanoTxHash: txHashInput.trim() } : {}),
        },
      });
      onReportUpdated(res.report);
      onTransactionRecorded();
      setTxHashInput("");
      setNotice(
        res.requiresWalletSubmission
          ? `Prepared commitment record on ${activeNetwork.toUpperCase()}. Submit a confirmed 64-character Cardano txHash to mark this report verified on-chain.`
          : `Confirmed report fingerprint on ${activeNetwork.toUpperCase()} (${res.report.cardanoTxHash}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Anchor failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async () => {
    if (!token) {
      onNavigate("auth");
      return;
    }
    setBusy("revoke");
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ report: ResearchReport }>(
        `/api/reports/${report.id}/revoke`,
        { method: "POST", token },
      );
      onReportUpdated(res.report);
      onTransactionRecorded();
      setNotice("Report commitment marked Revoked by author.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revocation failed.");
    } finally {
      setBusy(null);
    }
  };

  const verificationLabel =
    report.commitmentStatus === "Anchored" && report.cardanoTxHash
      ? "Verified on Cardano"
      : report.commitmentStatus === "Revoked"
        ? "Revoked by author"
        : "Fingerprint prepared (not yet confirmed on-chain)";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Report Details &amp; Integrity Check
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Understand what this report investigates, its sources, and verify its
            Cardano fingerprint.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Switch Report
          </label>
          <select
            value={report.id}
            onChange={(e) => {
              setVerifyOutput(null);
              setNotice(null);
              setError(null);
              onSelectReport(e.target.value);
            }}
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.ticker} — {r.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 p-4 text-sm text-teal-900 dark:text-teal-100">
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-100"
        >
          {error}
        </div>
      )}

      {/* Main Report Card */}
      <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {report.category} · Covers {report.companyName} ({report.ticker}) ·
              Period: {report.coveragePeriod}
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              {report.title}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Provider: {report.authorName} · Published{" "}
              {new Date(report.createdAt).toLocaleDateString()} · Status:{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {verificationLabel}
              </span>
            </div>
          </div>

          {matchingListing && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2 min-w-[210px]">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Marketplace Price ({activeNetwork.toUpperCase()})
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {matchingListing.priceAda} ADA
              </div>
              <button
                type="button"
                onClick={handlePurchase}
                disabled={busy !== null}
                className="w-full rounded-md bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50"
              >
                {busy === "buy" ? "Creating Escrow…" : "Purchase via Escrow"}
              </button>
            </div>
          )}
        </div>

        {/* Plain-English Overview Sections */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              What This Report Investigates
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {report.whatItInvestigates}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              What You Receive
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
              {report.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Questions Answered
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
              {report.questionsAnswered.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Sources Used
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
              {report.sourcesUsed.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Executive Summary &amp; Analysis
          </h3>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {report.executiveSummary}
          </p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {report.valuationThesis}
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Key Risks Highlighted
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {report.riskFactors.map((rf) => (
              <li key={rf}>{rf}</li>
            ))}
          </ul>
        </section>

        {report.attachmentName && (
          <section className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Uploaded Research Document
            </h3>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-xs space-y-1.5">
              <div>
                File: <span className="font-mono">{report.attachmentName}</span>
              </div>
              {report.attachmentSha256Hex && (
                <div className="font-mono break-all text-slate-600 dark:text-slate-400">
                  Document SHA-256: {report.attachmentSha256Hex}
                </div>
              )}
              {report.attachmentTextPreview && (
                <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-slate-700 dark:text-slate-200">
                  {report.attachmentTextPreview}
                </pre>
              )}
            </div>
          </section>
        )}

        {/* Plain-English Verification Explanation */}
        <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                How Cardano Verification Works for This Report
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
                InvestIQ records a digital fingerprint of this report on
                Cardano. This lets you check whether the report you received has
                been changed since it was registered. (Note: verification checks
                document integrity, not whether every opinion inside is right.)
              </p>
            </div>
            <button
              type="button"
              onClick={handleVerifyIntegrity}
              disabled={busy !== null}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {busy === "verify" ? "Checking…" : "Check Document Fingerprint"}
            </button>
          </div>

          <div className="grid gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                Report SHA-256 Fingerprint:{" "}
              </span>
              <span className="font-mono font-medium text-slate-900 dark:text-white break-all">
                {report.sha256Hex}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                On-Chain Confirmation:{" "}
              </span>
              <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
                {report.cardanoTxHash ?? "Not yet anchored on Cardano"}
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
                  ? "Integrity Confirmed: This report matches its registered digital fingerprint."
                  : "Fingerprint Mismatch: This document differs from the reference fingerprint."}
              </div>
              <div className="mt-1 font-mono break-all">
                Computed SHA-256: {verifyOutput.computedSha256Hex}
              </div>
            </div>
          )}

          <details className="rounded-lg border border-slate-200 dark:border-slate-800">
            <summary className="cursor-pointer bg-slate-50 dark:bg-slate-800/40 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              View Technical Details (Canonical JSON &amp; Registry Script)
            </summary>
            <div className="p-4 space-y-2 text-xs">
              <div className="font-mono text-slate-600 dark:text-slate-400 break-all">
                Registry Address:{" "}
                {report.registryAddress ??
                  cardanoStatus?.registryAddressPreview ??
                  "Unavailable"}
              </div>
              <pre className="overflow-x-auto font-mono text-slate-700 dark:text-slate-200">
                {report.canonicalPayload}
              </pre>
            </div>
          </details>
        </section>

        {/* Anchor / Revoke Controls */}
        <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Register or Revoke On-Chain Commitment
          </h3>
          <form
            onSubmit={handleAnchor}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-[260px] flex-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Confirmed Cardano Transaction Hash (64 hex chars, optional to
                prepare)
              </label>
              <input
                type="text"
                value={txHashInput}
                onChange={(e) => setTxHashInput(e.target.value)}
                placeholder="Paste submitted txHash to confirm Verified on Cardano"
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={busy !== null || report.commitmentStatus === "Revoked"}
              className="rounded-md bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50"
            >
              {busy === "anchor"
                ? "Submitting…"
                : txHashInput.trim()
                  ? "Confirm On-Chain Tx"
                  : "Prepare Anchor Record"}
            </button>
            <button
              type="button"
              onClick={handleRevoke}
              disabled={busy !== null || report.commitmentStatus === "Revoked"}
              className="rounded-md border border-red-300 dark:border-red-800 px-4 py-2 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
            >
              Revoke Commitment
            </button>
          </form>
        </section>
      </article>
    </div>
  );
}
