import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { apiRequest } from "../api";
import {
  type CardanoInfraStatus,
  type CardanoNetworkId,
  type EscrowOrder,
  type MarketplaceListing,
  type PageId,
  RESEARCH_CATEGORIES,
  type WalletConnection,
} from "../types";

export function MarketplacePage({
  listings,
  orders,
  token,
  wallet,
  activeNetwork,
  cardanoStatus,
  onOrdersChanged,
  onSelectReport,
  onNavigate,
}: {
  listings: MarketplaceListing[];
  orders: EscrowOrder[];
  token: string | null;
  wallet: WalletConnection | null;
  activeNetwork: CardanoNetworkId;
  cardanoStatus: CardanoInfraStatus | null;
  onOrdersChanged: () => void;
  onSelectReport: (reportId: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [viewTab, setViewTab] = useState<
    "all" | "featured" | "recent" | "recommended"
  >("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [expiryWindow, setExpiryWindow] = useState<number>(86400);
  const [txInputByOrder, setTxInputByOrder] = useState<Record<string, string>>(
    {},
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const publishedListings = useMemo(
    () => listings.filter((l) => l.published),
    [listings],
  );

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = publishedListings;
    if (viewTab === "featured") {
      list = list.filter((l) => l.featured);
    } else if (viewTab === "recent") {
      list = [...list].sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
      );
    } else if (viewTab === "recommended") {
      list = list.filter((l) => l.priceAda <= 45 || l.featured);
    }
    if (selectedCategory !== "All") {
      list = list.filter((l) => l.category === selectedCategory);
    }
    if (q) {
      list = list.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.companyName.toLowerCase().includes(q) ||
          l.ticker.toLowerCase().includes(q) ||
          l.providerName.toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q),
      );
    }
    return list;
  }, [publishedListings, viewTab, selectedCategory, searchQuery]);

  const handleLockEscrow = async (listing: MarketplaceListing) => {
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (activeNetwork === "mainnet") {
      setError(
        "Mainnet is currently read-only / unavailable because Mainnet endpoints and deployed scripts have not been configured. Switch to Cardano Preprod or Yaci DevKit in Wallet Connection.",
      );
      return;
    }
    setBusyId(listing.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ order: EscrowOrder }>(
        "/api/marketplace/orders",
        {
          method: "POST",
          token,
          body: {
            listingId: listing.id,
            buyerAddress: wallet?.address,
            expirySeconds: expiryWindow,
            network: activeNetwork,
          },
        },
      );
      onOrdersChanged();
      setNotice(
        `Escrow order created (${res.order.id}): ${res.order.priceAda} ADA (${activeNetwork.toUpperCase()}) recorded for "${res.order.listingTitle}". Submit a signed txHash below once broadcast, or proceed through delivery verification.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Escrow lock failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderAction = async (
    order: EscrowOrder,
    action: "deliver" | "approve" | "refund",
  ) => {
    if (!token) {
      onNavigate("auth");
      return;
    }
    setBusyId(order.id);
    setError(null);
    setNotice(null);
    const txHash = txInputByOrder[order.id]?.trim();
    const payload =
      action === "deliver"
        ? {
            proofSha256Hex: order.reportSha256Hex,
            deliveryTxHash: txHash || undefined,
          }
        : { settlementTxHash: txHash || undefined };

    try {
      const res = await apiRequest<{ order: EscrowOrder }>(
        `/api/marketplace/orders/${order.id}/${action}`,
        {
          method: "POST",
          token,
          body: payload,
        },
      );
      onOrdersChanged();
      setNotice(
        `Order ${res.order.id} updated to state: ${res.order.state}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Escrow ${action} failed.`,
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Network Notice */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Buy Investment Research
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Browse independent reports, inspect what each report investigates and
            cites, and buy with Cardano escrow protection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Escrow Delivery Window
            </label>
            <select
              value={expiryWindow}
              onChange={(e) => setExpiryWindow(Number(e.target.value))}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value={86400}>24 Hours (Preprod Default)</option>
              <option value={604800}>7 Days</option>
              <option value={30}>30 Seconds (Refund Test Window)</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("wallet")}
            className="mt-4 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Network: {activeNetwork.toUpperCase()}
          </button>
        </div>
      </div>

      {/* Honest Hackathon Test-Token Notice */}
      <div className="rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
        <span className="font-semibold">Preprod Test-Network Notice:</span>{" "}
        Preprod ADA are test-network tokens with no real monetary value.{" "}
        {cardanoStatus?.networkOperational
          ? "Server-side Demeter Preprod endpoints are configured."
          : "Escrow orders track genuine contract state and canonical SHA-256 digests; configure Demeter Preprod keys to submit live transactions."}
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

      {/* Search, Tabs, and 7 Research Categories */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search companies, titles, analysts…"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-200/70 dark:bg-slate-800 p-1">
            {[
              { id: "all", label: "All Research" },
              { id: "featured", label: "Featured" },
              { id: "recent", label: "Recently Published" },
              { id: "recommended", label: "Popular & Recommended" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id as typeof viewTab)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewTab === tab.id
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 7 Categories Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {["All", ...RESEARCH_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? "border-slate-900 bg-slate-900 text-white dark:border-teal-500 dark:bg-teal-600"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Report Cards */}
      {filteredListings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
          No published research reports match your current filter.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filteredListings.map((item) => {
            const verificationText =
              item.commitmentStatus === "Anchored" && item.cardanoTxHash
                ? "Verified on Cardano"
                : item.commitmentStatus === "Revoked"
                  ? "Revoked by author"
                  : "Fingerprint prepared (awaiting on-chain confirmation)";

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
              >
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.category} · {item.companyName} ({item.ticker})
                  </div>

                  <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h2>

                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.summary}
                  </p>

                  <div className="grid gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-2">
                    <div>
                      Provider:{" "}
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {item.providerName}
                      </span>
                    </div>
                    <div>
                      Coverage:{" "}
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {item.coveragePeriod}
                      </span>
                    </div>
                    <div>
                      Published:{" "}
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {new Date(item.publishedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      Integrity:{" "}
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        {verificationText}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Escrow Price ({activeNetwork.toUpperCase()})
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                      {item.priceAda} ADA
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectReport(item.reportId)}
                      className="rounded-md border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Preview Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLockEscrow(item)}
                      disabled={busyId !== null}
                      className="rounded-md bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
                    >
                      {busyId === item.id ? "Locking…" : "Purchase via Escrow"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Buyer's Active Escrow Orders */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Your Purchases &amp; Escrow Settlement
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track live contract states: Locked → Delivered (proof verified) →
            Released to provider, or Refunded after expiry.
          </p>
        </div>

        {!token ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
            Sign in to track your purchases, review delivered reports, and
            approve escrow settlement.
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
            You have no marketplace escrow orders yet. Preview any report above
            to start a protected purchase.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const settled =
                order.state === "Released" || order.state === "Refunded";
              const expired = Date.now() >= order.expiryPosix;

              return (
                <div
                  key={order.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Order <span className="font-mono">{order.id}</span> ·{" "}
                        {order.ticker} · Network: {order.network.toUpperCase()} · Provider:{" "}
                        {order.providerName}
                      </div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {order.listingTitle}
                      </h3>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400 break-all">
                        Report Fingerprint: {order.reportSha256Hex}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                        {order.priceAda} ADA
                      </div>
                      <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                        State: {order.state}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs text-slate-600 dark:text-slate-300 md:grid-cols-3">
                    <div>
                      Expiry:{" "}
                      <span className="font-mono">
                        {new Date(order.expiryPosix).toLocaleString()}
                      </span>
                    </div>
                    <div className="truncate">
                      Lock Tx:{" "}
                      <span className="font-mono">
                        {order.lockTxHash ?? "Prepared (awaiting wallet tx)"}
                      </span>
                    </div>
                    <div className="truncate">
                      Delivery Proof:{" "}
                      <span className="font-mono">
                        {order.deliveryProofHash ?? "Awaiting provider delivery"}
                      </span>
                    </div>
                  </div>

                  {!settled && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <input
                        type="text"
                        value={txInputByOrder[order.id] ?? ""}
                        onChange={(e) =>
                          setTxInputByOrder((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional Cardano 64-hex txHash"
                        className="min-w-[240px] flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 font-mono text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        {order.state === "Locked" && (
                          <button
                            type="button"
                            onClick={() => handleOrderAction(order, "deliver")}
                            disabled={busyId !== null}
                            className="rounded-md border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                          >
                            Record Delivery Proof (Demo / Provider)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOrderAction(order, "approve")}
                          disabled={
                            busyId !== null || order.state !== "Delivered"
                          }
                          className="rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-600 disabled:opacity-40"
                        >
                          Approve &amp; Release Payment
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(order, "refund")}
                          disabled={busyId !== null || !expired}
                          className="rounded-md border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs font-medium text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-40"
                        >
                          {expired
                            ? "Claim Post-Expiry Refund"
                            : "Refund Locked Until Expiry"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
