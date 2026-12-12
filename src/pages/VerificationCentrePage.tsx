import { useState } from "react";
import { apiRequest } from "../api";
import type { CardanoInfraStatus, ResearchReport } from "../types";

export function VerificationCentrePage({
  reports,
  cardanoStatus,
  onSelectReport,
}: {
  reports: ResearchReport[];
  cardanoStatus: CardanoInfraStatus | null;
  onSelectReport: (id: string) => void;
}) {
  const [mode, setMode] = useState<"report" | "custom">("report");
  const [selectedId, setSelectedId] = useState(reports[0]?.id ?? "");
  const [rawPayload, setRawPayload] = useState(
    reports[0]?.canonicalPayload ?? "",
  );
  const [expectedHash, setExpectedHash] = useState(
    reports[0]?.sha256Hex ?? "",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    verified: boolean;
    computedSha256Hex: string;
    committedSha256Hex: string | null;
    reportId: string | null;
    commitmentStatus: string | null;
    cardanoTxHash: string | null;
  } | null>(null);

  const registryValidator = cardanoStatus?.validators.find((v) =>
    v.title.includes("research_registry.mint"),
  );

  const handleRunVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const body =
        mode === "report"
          ? { reportId: selectedId || reports[0]?.id }
          : {
              rawPayload,
              expectedSha256Hex: expectedHash.trim() || undefined,
            };
      const res = await apiRequest<NonNullable<typeof result>>("/api/verify", {
        method: "POST",
        body,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Cardano Verification Centre
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Check whether a research report matches its digital fingerprint.
          Verification proves a document has not been changed since registration;
          it does not guarantee future investment performance.
        </p>
      </div>

      {/* Validator Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Registry Validator Policy ID
          </div>
          <div className="mt-2 font-mono text-xs text-slate-900 dark:text-white break-all">
            {registryValidator?.hash ?? "Blueprint not loaded"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Registry Script Address ({cardanoStatus?.network?.toUpperCase() ?? "PREPROD"})
          </div>
          <div className="mt-2 font-mono text-xs text-slate-900 dark:text-white break-all">
            {cardanoStatus?.registryAddressPreview ?? "Pending network address"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Contract Framework
          </div>
          <div className="mt-2 font-mono text-xs text-slate-900 dark:text-white">
            {cardanoStatus?.contractsLibrary.aikenPackage ??
              "contracts-library-aiken v0.1.0"}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Network: {cardanoStatus?.network?.toUpperCase() ?? "PREPROD"}
          </div>
        </div>
      </div>

      {/* Independent Verifier Form */}
      <form
        onSubmit={handleRunVerify}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Check Document Fingerprint (SHA-256)
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMode("report");
                setResult(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                mode === "report"
                  ? "bg-slate-900 dark:bg-teal-600 text-white"
                  : "border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              Verify Stored Report
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("custom");
                setResult(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                mode === "custom"
                  ? "bg-slate-900 dark:bg-teal-600 text-white"
                  : "border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              Verify Raw Text
            </button>
          </div>
        </div>

        {mode === "report" ? (
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Research Report
            </label>
            <select
              value={selectedId || reports[0]?.id || ""}
              onChange={(e) => {
                setSelectedId(e.target.value);
                const match = reports.find((r) => r.id === e.target.value);
                if (match) {
                  setRawPayload(match.canonicalPayload);
                  setExpectedHash(match.sha256Hex);
                }
              }}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ticker} · {r.title} ({r.commitmentStatus})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Canonical JSON or Plaintext Payload
              </label>
              <textarea
                rows={5}
                required
                value={rawPayload}
                onChange={(e) => setRawPayload(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
                placeholder="Paste exact canonical JSON payload to compute SHA-256..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Expected Committed SHA-256 Digest (64 hex chars)
              </label>
              <input
                type="text"
                value={expectedHash}
                onChange={(e) => setExpectedHash(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
                placeholder="e.g. 9f86d081884c7d659a2feaa0c55ad015..."
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-slate-900 dark:bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50"
        >
          {loading ? "Computing SHA-256…" : "Verify Fingerprint"}
        </button>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-100"
          >
            {error}
          </div>
        )}

        {result && (
          <div
            className={`rounded-lg border p-4 text-xs space-y-2 ${
              result.verified
                ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100"
                : "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100"
            }`}
          >
            <div className="text-sm font-semibold">
              {result.verified
                ? "Match Confirmed: Payload SHA-256 matches reference digest."
                : result.committedSha256Hex
                  ? "Mismatch Detected: Payload digest differs from expected SHA-256."
                  : "SHA-256 Computed (supply an expected digest to compare)."}
            </div>
            <div className="font-mono break-all">
              Computed SHA-256: {result.computedSha256Hex}
            </div>
            {result.committedSha256Hex && (
              <div className="font-mono break-all">
                Expected SHA-256: {result.committedSha256Hex}
              </div>
            )}
            {result.commitmentStatus && (
              <div>
                Commitment Status: {result.commitmentStatus} · Cardano Tx:{" "}
                <span className="font-mono">
                  {result.cardanoTxHash ?? "Prepared (not yet anchored)"}
                </span>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Report Registry Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Registered Research Digests
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">SHA-256 Fingerprint</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {reports.map((r) => (
                <tr
                  key={r.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                    {r.ticker}
                  </td>
                  <td className="px-4 py-3 text-slate-800 dark:text-slate-200">
                    {r.title}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {r.sha256Hex.slice(0, 20)}…
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200">
                    {r.commitmentStatus === "Anchored" && r.cardanoTxHash
                      ? "Verified on Cardano"
                      : r.commitmentStatus}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectReport(r.id)}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 underline"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
