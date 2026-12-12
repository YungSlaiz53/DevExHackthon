import { useState } from "react";
import { apiRequest } from "../api";
import {
  type CardanoNetworkId,
  type Company,
  type EscrowOrder,
  type LedgerTx,
  type MarketplaceListing,
  type PageId,
  RESEARCH_CATEGORIES,
  type ResearchCategory,
  type ResearchReport,
  type UserAccount,
  type WalletConnection,
} from "../types";

export function ProviderPage({
  user,
  token,
  companies,
  listings,
  providerOrders,
  transactions,
  wallet,
  activeNetwork,
  onListingCreated,
  onListingToggled,
  onOrderUpdated,
  onSelectReport,
  onNavigate,
}: {
  user: UserAccount | null;
  token: string | null;
  companies: Company[];
  listings: MarketplaceListing[];
  providerOrders: EscrowOrder[];
  transactions: LedgerTx[];
  wallet: WalletConnection | null;
  activeNetwork: CardanoNetworkId;
  onListingCreated: (listing: MarketplaceListing, report: ResearchReport) => void;
  onListingToggled: (listing: MarketplaceListing) => void;
  onOrderUpdated: () => void;
  onSelectReport: (id: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [title, setTitle] = useState("");
  const [ticker, setTicker] = useState(companies[0]?.ticker ?? "AAPL");
  const [category, setCategory] = useState<ResearchCategory>("Equity Research");
  const [coveragePeriod, setCoveragePeriod] = useState("FY2025 – Q1 2026");
  const [executiveSummary, setExecutiveSummary] = useState("");
  const [description, setDescription] = useState("");
  const [priceAda, setPriceAda] = useState("40");
  const [deliveryWindowHours, setDeliveryWindowHours] = useState("24");
  const [deliveryTerms, setDeliveryTerms] = useState(
    "Buyer receives full report & canonical SHA-256 fingerprint within delivery window; refund unlocked after expiry.",
  );
  const [sourcesText, setSourcesText] = useState(
    "Company Annual Financial Report, Quarterly Earnings Release",
  );
  const [questionsText, setQuestionsText] = useState(
    "How healthy are revenue and cash flow?\nWhat are the key competitive and regulatory risks?",
  );
  const [attachment, setAttachment] = useState<{
    name: string;
    mime: string;
    content: string;
  } | null>(null);

  const [deliveryTxInput, setDeliveryTxInput] = useState<Record<string, string>>(
    {},
  );
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const myListings = user
    ? listings.filter((l) => l.providerId === user.id)
    : [];
  const completedSales = providerOrders.filter((o) => o.state === "Released");
  const pendingDeliveries = providerOrders.filter((o) => o.state === "Locked");
  const escrowInProgress = providerOrders.filter(
    (o) => o.state === "Locked" || o.state === "Delivered",
  );
  const totalEarnedAda = completedSales.reduce((s, o) => s + o.priceAda, 0);

  const handleDocumentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(null);
      return;
    }
    const allowed = [".txt", ".md", ".csv", ".json", ".pdf"];
    const lower = file.name.toLowerCase();
    if (!allowed.some((ext) => lower.endsWith(ext))) {
      setError("Upload a .txt, .md, .csv, .json, or .pdf document.");
      return;
    }
    if (file.size > 512_000) {
      setError("Uploaded research file must be 512 KB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAttachment({
          name: file.name,
          mime: file.type || "text/plain",
          content: reader.result,
        });
        setError(null);
      }
    };
    if (lower.endsWith(".pdf")) {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handlePublishListing = async (
    e: React.FormEvent,
    publishNow: boolean,
  ) => {
    e.preventDefault();
    if (!token) {
      onNavigate("auth");
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{
        listing: MarketplaceListing;
        report: ResearchReport;
      }>("/api/marketplace/listings", {
        method: "POST",
        token,
        body: {
          title,
          ticker,
          category,
          coveragePeriod,
          executiveSummary,
          description,
          priceAda: Number(priceAda),
          deliveryWindowHours: Number(deliveryWindowHours),
          deliveryTerms,
          sourcesUsed: sourcesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          questionsAnswered: questionsText
            .split("\n")
            .map((q) => q.trim())
            .filter(Boolean),
          attachment,
          providerAddress: wallet?.address,
          published: publishNow,
        },
      });
      onListingCreated(res.listing, res.report);
      setTitle("");
      setExecutiveSummary("");
      setDescription("");
      setAttachment(null);
      setNotice(
        `${publishNow ? "Published listing" : "Saved draft"} with SHA-256 fingerprint ${res.report.sha256Hex.slice(0, 16)}…. Anchor on Cardano in Report Details when ready to verify on-chain.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish listing.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublish = async (listing: MarketplaceListing) => {
    if (!token) return;
    setBusyId(listing.id);
    setError(null);
    try {
      const res = await apiRequest<{ listing: MarketplaceListing }>(
        `/api/marketplace/listings/${listing.id}/publish`,
        {
          method: "PATCH",
          token,
          body: { published: !listing.published },
        },
      );
      onListingToggled(res.listing);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update listing.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeliverOrder = async (order: EscrowOrder) => {
    if (!token) return;
    setBusyId(order.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/marketplace/orders/${order.id}/deliver`, {
        method: "POST",
        token,
        body: {
          proofSha256Hex: order.reportSha256Hex,
          deliveryTxHash: deliveryTxInput[order.id]?.trim() || undefined,
          deliveryNote: "Delivered full research dossier matching SHA-256 digest.",
        },
      });
      onOrderUpdated();
      setNotice(
        `Submitted delivery proof for order ${order.id}. Funds release once buyer approves.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit delivery proof.",
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!user || !token) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Research Provider Desk
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
          Sign in or create an account to publish research listings, generate
          SHA-256 report commitments, submit delivery proofs, and earn ADA via
          escrow.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("auth")}
          className="rounded-md bg-slate-900 dark:bg-teal-600 px-5 py-2.5 text-xs font-medium text-white"
        >
          Sign In to Continue
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Provide Research &amp; Manage Listings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Publish company research reports, compute canonical SHA-256
          fingerprints, manage escrow deliveries, and track ADA earnings.
        </p>
      </div>

      {/* Real Provider KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Listings
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {myListings.filter((l) => l.published).length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {myListings.length} total created
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Deliveries
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {pendingDeliveries.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Orders awaiting proof
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Escrow In Progress
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {escrowInProgress.reduce((s, o) => s + o.priceAda, 0)} ADA
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {escrowInProgress.length} active escrow contracts
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed Earnings
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {totalEarnedAda} ADA
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {completedSales.length} settled sales ({activeNetwork.toUpperCase()})
          </div>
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

      {/* Report Publishing Form */}
      <form
        onSubmit={(e) => handlePublishListing(e, true)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Publish a Research Report Listing
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Generates a canonical JSON payload and SHA-256 fingerprint before
            listing. Listings show as verified on-chain only after transaction
            confirmation.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Report Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Apple Services Gross Margin & Cash Flow Analysis"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Company Covered
            </label>
            <select
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {companies.map((c) => (
                <option key={c.ticker} value={c.ticker}>
                  {c.ticker} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Research Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ResearchCategory)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {RESEARCH_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Coverage Period
            </label>
            <input
              type="text"
              required
              value={coveragePeriod}
              onChange={(e) => setCoveragePeriod(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Price (ADA)
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                required
                value={priceAda}
                onChange={(e) => setPriceAda(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Expiry (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                required
                value={deliveryWindowHours}
                onChange={(e) => setDeliveryWindowHours(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Executive Summary (Plain English)
          </label>
          <textarea
            rows={2}
            required
            value={executiveSummary}
            onChange={(e) => setExecutiveSummary(e.target.value)}
            placeholder="Summarize the key takeaway clearly for ordinary investors..."
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Detailed Report Description &amp; Investigation Scope
          </label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain what the report investigates, key numbers reviewed, and methodology..."
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Questions Answered (one per line)
            </label>
            <textarea
              rows={2}
              value={questionsText}
              onChange={(e) => setQuestionsText(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Sources Used (comma separated)
            </label>
            <input
              type="text"
              value={sourcesText}
              onChange={(e) => setSourcesText(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs mb-2"
            />
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Delivery Terms
            </label>
            <input
              type="text"
              value={deliveryTerms}
              onChange={(e) => setDeliveryTerms(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Research Document Upload (Optional · .txt, .md, .csv, .json, or .pdf up to 512 KB)
          </label>
          <input
            type="file"
            accept=".txt,.md,.csv,.json,.pdf"
            onChange={handleDocumentUpload}
            className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:rounded-md file:border file:border-slate-300 dark:file:border-slate-700 file:bg-slate-50 dark:file:bg-slate-800 file:px-3 py-1.5 file:text-xs file:font-medium"
          />
          {attachment && (
            <div className="mt-1 text-xs text-teal-700 dark:text-teal-400">
              Attached: {attachment.name}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-slate-900 dark:bg-teal-600 px-5 py-2.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50"
          >
            {submitting
              ? "Computing SHA-256 & Publishing…"
              : "Publish Listing to Marketplace"}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={(e) => handlePublishListing(e as unknown as React.FormEvent, false)}
            className="rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            Save as Unpublished Draft
          </button>
        </div>
      </form>

      {/* Provider's Listings */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Your Research Listings
        </h2>
        {myListings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
            You haven&apos;t created any provider listings yet. Use the form
            above to publish your first report.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {myListings.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {l.ticker} · {l.category} · {l.published ? "Published" : "Draft (Unpublished)"} ·{" "}
                    {l.commitmentStatus}
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {l.title}
                  </div>
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                    SHA-256: {l.reportSha256Hex}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {l.priceAda} ADA
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectReport(l.reportId)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleTogglePublish(l)}
                    className="rounded-md bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    {l.published ? "Unpublish" : "Publish"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pending Deliveries & Sales */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Pending Deliveries &amp; Escrow Sales
        </h2>
        {providerOrders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
            No escrow sales recorded for your listings yet.
          </div>
        ) : (
          <div className="space-y-3">
            {providerOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Order {order.id} · Buyer: {order.buyerName} · State:{" "}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {order.state}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {order.listingTitle}
                    </div>
                  </div>
                  <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {order.priceAda} ADA
                  </div>
                </div>

                {order.state === "Locked" && (
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={deliveryTxInput[order.id] ?? ""}
                      onChange={(e) =>
                        setDeliveryTxInput((prev) => ({
                          ...prev,
                          [order.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional Cardano delivery txHash (64 hex)"
                      className="min-w-[240px] flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleDeliverOrder(order)}
                      className="rounded-md bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-600 disabled:opacity-50"
                    >
                      Submit Delivery Proof
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Provider Transaction Log */}
      {transactions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Recent Provider &amp; Commitment Transactions
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {transactions.slice(0, 4).map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 text-xs"
              >
                <div className="text-slate-700 dark:text-slate-300">
                  {t.summary}
                </div>
                <div className="font-mono text-slate-500 dark:text-slate-400">
                  {t.status}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
