import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import type {
  CardanoInfraStatus,
  CardanoNetworkId,
  PageId,
  PortfolioOverviewPayload,
  WalletConnection,
} from "../types";

interface Cip30WalletApi {
  getNetworkId: () => Promise<number>;
  getUsedAddresses: () => Promise<string[]>;
  getChangeAddress: () => Promise<string>;
  getBalance: () => Promise<string>;
}

interface Cip30Provider {
  name?: string;
  icon?: string;
  apiVersion?: string;
  enable: () => Promise<Cip30WalletApi>;
}

declare global {
  interface Window {
    cardano?: Record<string, Cip30Provider | undefined>;
  }
}

const KNOWN_WALLET_KEYS = [
  { key: "lace", label: "Lace" },
  { key: "eternl", label: "Eternl" },
  { key: "nami", label: "Nami" },
  { key: "vespr", label: "Vespr" },
  { key: "flint", label: "Flint" },
  { key: "typhoncip30", label: "Typhon" },
];

export function WalletPage({
  wallet,
  network,
  cardanoStatus,
  portfolio,
  token,
  onPortfolioUpdated,
  onConnect,
  onDisconnect,
  onNavigate,
}: {
  wallet: WalletConnection | null;
  network: CardanoNetworkId;
  cardanoStatus: CardanoInfraStatus | null;
  portfolio: PortfolioOverviewPayload | null;
  token: string | null;
  onPortfolioUpdated: (next: PortfolioOverviewPayload) => void;
  onConnect: (conn: WalletConnection) => void;
  onDisconnect: () => void;
  onNavigate: (page: PageId) => void;
}) {
  const [detected, setDetected] = useState<
    { key: string; label: string; apiVersion?: string }[]
  >([]);
  const [manualAddress, setManualAddress] = useState(
    wallet?.address ||
      (network === "mainnet"
        ? ""
        : "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t"),
  );
  const [connectingKey, setConnectingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cash Withdrawal 7-step flow state
  const [withdrawAmount, setWithdrawAmount] = useState("250");
  const [destinationType, setDestinationType] = useState<
    "BankACH" | "BrokerageWire"
  >("BankACH");
  const [destinationLabel, setDestinationLabel] = useState(
    "Checking Account •••• 4821",
  );
  const [withdrawStep, setWithdrawStep] = useState<
    "form" | "review" | "done"
  >("form");
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccessMsg, setWithdrawSuccessMsg] = useState<string | null>(
    null,
  );

  // Cardano ADA Transfer Note state
  const [adaAmount, setAdaAmount] = useState("25");
  const [adaTxHash, setAdaTxHash] = useState("");
  const [adaBusy, setAdaBusy] = useState(false);
  const [adaMsg, setAdaMsg] = useState<string | null>(null);

  const isMainnetLocked =
    network === "mainnet" &&
    (cardanoStatus?.mainnetStatus.readOnly ?? true);

  const scanWallets = () => {
    const cardanoObj = typeof window !== "undefined" ? window.cardano : undefined;
    if (!cardanoObj) {
      setDetected([]);
      return;
    }
    const found: { key: string; label: string; apiVersion?: string }[] = [];
    for (const candidate of KNOWN_WALLET_KEYS) {
      const entry = cardanoObj[candidate.key];
      if (entry && typeof entry.enable === "function") {
        found.push({
          key: candidate.key,
          label: entry.name || candidate.label,
          apiVersion: entry.apiVersion,
        });
      }
    }
    for (const [key, entry] of Object.entries(cardanoObj)) {
      if (
        entry &&
        typeof entry.enable === "function" &&
        !found.some((f) => f.key === key)
      ) {
        found.push({
          key,
          label: entry.name || key,
          apiVersion: entry.apiVersion,
        });
      }
    }
    setDetected(found);
  };

  useEffect(() => {
    scanWallets();
  }, []);

  useEffect(() => {
    setError(null);
    if (network === "mainnet") {
      if (manualAddress.startsWith("addr_test1")) {
        setManualAddress("");
      }
    } else if (!manualAddress || manualAddress.startsWith("addr1")) {
      setManualAddress(
        wallet?.address && wallet.address.startsWith("addr_test1")
          ? wallet.address
          : "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t",
      );
    }
  }, [network]);

  const handleEnableProvider = async (key: string, label: string) => {
    if (isMainnetLocked) {
      setError(
        "Platform network is Mainnet (Read-Only / Unavailable). An administrator must switch the platform network to Preprod or Yaci DevKit to submit transactions.",
      );
      return;
    }
    setConnectingKey(key);
    setError(null);
    try {
      const provider = window.cardano?.[key];
      if (!provider) {
        throw new Error(`CIP-30 provider "${label}" is no longer available.`);
      }
      const api = await provider.enable();
      const networkId = await api.getNetworkId();

      if (network === "mainnet" && networkId !== 1) {
        throw new Error(
          `Wallet mismatch: your ${label} wallet is on Testnet (networkId 0), but platform network is Mainnet.`,
        );
      }
      if (network !== "mainnet" && networkId !== 0) {
        throw new Error(
          `Wallet mismatch: your ${label} wallet is on Mainnet (networkId 1), but platform network is ${network.toUpperCase()}. Switch your wallet to Preprod/Testnet first.`,
        );
      }

      const used = await api.getUsedAddresses();
      const addrHex = used[0] || (await api.getChangeAddress());
      const balanceHex = await api.getBalance();
      onConnect({
        providerKey: key,
        providerName: label,
        networkId,
        address: addrHex,
        lovelaceHex: balanceHex,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect CIP-30 wallet.",
      );
    } finally {
      setConnectingKey(null);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isMainnetLocked) {
      setError(
        "Mainnet is currently read-only because Mainnet endpoints and deployed scripts are not configured.",
      );
      return;
    }
    const trimmed = manualAddress.trim();
    if (!/^addr(_test)?1[0-9a-z]+$/.test(trimmed)) {
      setError(
        "Enter a valid Cardano bech32 address (e.g. addr_test1... for Preprod/DevKit).",
      );
      return;
    }
    if (network === "mainnet" && !trimmed.startsWith("addr1")) {
      setError(
        "Network mismatch: Cardano Mainnet requires an addr1... address.",
      );
      return;
    }
    if (network !== "mainnet" && !trimmed.startsWith("addr_test1")) {
      setError(
        `Network mismatch: ${network.toUpperCase()} requires a testnet addr_test1... address.`,
      );
      return;
    }
    onConnect({
      providerKey: "manual",
      providerName: "Bech32 Address",
      networkId: trimmed.startsWith("addr_test1") ? 0 : 1,
      address: trimmed,
    });
  };

  const settledCash = portfolio?.summary.availableCashUsd ?? 0;
  const unsettledCash = portfolio?.summary.unsettledCashUsd ?? 0;
  const reservedCash = portfolio?.summary.reservedCashUsd ?? 0;
  const pendingWithdrawals =
    portfolio?.withdrawals.filter((w) => w.status === "Pending") ?? [];
  const completedWithdrawals =
    portfolio?.withdrawals.filter((w) => w.status === "Completed") ?? [];
  const estimatedFee = destinationType === "BrokerageWire" ? 15 : 0;
  const numericWithdraw = Number(withdrawAmount) || 0;
  const netPayout = Math.max(0, numericWithdraw - estimatedFee);

  const handleReviewWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (!Number.isFinite(numericWithdraw) || numericWithdraw <= 0) {
      setWithdrawError("Enter a withdrawal amount greater than $0.00.");
      return;
    }
    if (numericWithdraw > settledCash) {
      setWithdrawError(
        `Insufficient settled cash. Withdrawable settled balance is $${settledCash.toFixed(2)} (unsettled/pending cash of $${unsettledCash.toFixed(2)} cannot be withdrawn yet).`,
      );
      return;
    }
    if (!destinationLabel.trim()) {
      setWithdrawError("Enter a bank account or brokerage destination label.");
      return;
    }
    setWithdrawStep("review");
  };

  const handleConfirmWithdraw = async () => {
    if (!token) return;
    setWithdrawBusy(true);
    setWithdrawError(null);
    try {
      const res = await apiRequest<{
        withdrawal: { id: string; netPayoutUsd: number; estimatedSettlement: string };
        portfolio: PortfolioOverviewPayload;
      }>("/api/investments/withdraw", {
        method: "POST",
        token,
        body: {
          amountUsd: numericWithdraw,
          destinationType,
          destinationLabel: destinationLabel.trim(),
        },
      });
      onPortfolioUpdated(res.portfolio);
      setWithdrawSuccessMsg(
        `Withdrawal ${res.withdrawal.id} submitted: $${res.withdrawal.netPayoutUsd.toFixed(2)} net payout (${res.withdrawal.estimatedSettlement}).`,
      );
      setWithdrawStep("done");
    } catch (err) {
      setWithdrawError(
        err instanceof Error ? err.message : "Withdrawal request failed.",
      );
      setWithdrawStep("form");
    } finally {
      setWithdrawBusy(false);
    }
  };

  const handleLogAdaTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onNavigate("auth");
      return;
    }
    setAdaBusy(true);
    setAdaMsg(null);
    setError(null);
    try {
      const res = await apiRequest<{ portfolio: PortfolioOverviewPayload }>(
        "/api/investments/ada-transfer",
        {
          method: "POST",
          token,
          body: {
            walletAddress: wallet?.address || manualAddress.trim(),
            amountAda: Number(adaAmount),
            txHash: adaTxHash.trim() || undefined,
          },
        },
      );
      onPortfolioUpdated(res.portfolio);
      setAdaMsg(
        `Recorded ${adaAmount} ADA Cardano transfer note on ${network.toUpperCase()}.`,
      );
      setAdaTxHash("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record ADA transfer note.",
      );
    } finally {
      setAdaBusy(false);
    }
  };

  const networkBadgeLabel =
    network === "mainnet"
      ? "MAINNET (Unavailable / Read-Only)"
      : network === "devnet"
        ? "YACI DEVKIT"
        : "PREPROD";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Wallet, Withdrawals &amp; Cardano Connection
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Manage settled brokerage cash withdrawals, inspect unsettled funds,
            and connect your personal Cardano CIP-30 wallet.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-4 py-2 text-xs font-mono">
          <span className="text-slate-500 dark:text-[#A7A7A7]">
            Platform Network:{" "}
          </span>
          <span className="font-semibold text-teal-700 dark:text-[#D4AF37]">
            {networkBadgeLabel}
          </span>
          <span className="mx-2 text-slate-300 dark:text-[#8C6A22]/40">|</span>
          <span className="text-slate-500 dark:text-[#A7A7A7]">Wallet: </span>
          <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
            {wallet ? `${wallet.address.slice(0, 14)}…` : "Not connected"}
          </span>
        </div>
      </div>

      {/* Portfolio Cash & Withdrawal Section */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Brokerage Cash &amp; Withdrawals
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7] mt-0.5">
              Only settled cash can be withdrawn. Recent asset sale proceeds
              remain in unsettled cash until T+1 settlement completes.
            </p>
          </div>
          {portfolio && (
            <span className="rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-slate-50 dark:bg-[#111111] px-3 py-1 text-xs font-semibold text-slate-700 dark:text-[#E8CD82]">
              {portfolio.brokerageStatus.label}
            </span>
          )}
        </div>

        {!token || !portfolio ? (
          <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-600 dark:text-[#A7A7A7]">
              Sign in to view your settled cash balance, unsettled proceeds, and
              withdrawal history.
            </div>
            <button
              type="button"
              onClick={() => onNavigate("auth")}
              className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808]"
            >
              Sign In
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Available Withdrawable Cash
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-[#D4AF37]">
                  ${settledCash.toFixed(2)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  Settled &amp; ready
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Unsettled / Locked Cash
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-[#E8CD82]">
                  ${(unsettledCash + reservedCash).toFixed(2)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  Blocked from withdrawal until T+1
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Pending Withdrawals
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-[#F5F5F5]">
                  {pendingWithdrawals.length}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  $
                  {pendingWithdrawals
                    .reduce((s, w) => s + w.amountUsd, 0)
                    .toFixed(2)}{" "}
                  in transit
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Completed Withdrawals
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-[#F5F5F5]">
                  {completedWithdrawals.length}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  $
                  {completedWithdrawals
                    .reduce((s, w) => s + w.amountUsd, 0)
                    .toFixed(2)}{" "}
                  paid out
                </div>
              </div>
            </div>

            {withdrawStep === "form" && (
              <form
                onSubmit={handleReviewWithdraw}
                className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-5 space-y-4"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Request Cash Withdrawal
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                      Amount (USD · Max ${settledCash.toFixed(2)})
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#F5F5F5]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                      Transfer Method
                    </label>
                    <select
                      value={destinationType}
                      onChange={(e) =>
                        setDestinationType(
                          e.target.value as "BankACH" | "BrokerageWire",
                        )
                      }
                      className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
                    >
                      <option value="BankACH">
                        Bank ACH ($0 fee · 1–3 business days)
                      </option>
                      <option value="BrokerageWire">
                        Brokerage Wire ($15 fee · 1 business day)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                      Destination Account Label
                    </label>
                    <input
                      type="text"
                      required
                      value={destinationLabel}
                      onChange={(e) => setDestinationLabel(e.target.value)}
                      placeholder="Checking Account •••• 4821"
                      className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
                    />
                  </div>
                </div>

                {withdrawError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-900 dark:text-red-200"
                  >
                    {withdrawError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                    Estimated fee: ${estimatedFee.toFixed(2)} · Estimated net
                    payout: ${netPayout.toFixed(2)}
                  </div>
                  <button
                    type="submit"
                    className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82]"
                  >
                    Review Withdrawal
                  </button>
                </div>
              </form>
            )}

            {withdrawStep === "review" && (
              <div className="rounded-lg border border-amber-300 dark:border-[#D4AF37] bg-amber-50/40 dark:bg-[#111111] p-5 space-y-4">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#E8CD82]">
                  Confirm Withdrawal Request
                </div>
                <div className="grid gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-slate-500 dark:text-[#A7A7A7]">
                      Requested Amount
                    </div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-[#F5F5F5]">
                      ${numericWithdraw.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-[#A7A7A7]">
                      Method &amp; Fee
                    </div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-[#F5F5F5]">
                      {destinationType} (${estimatedFee.toFixed(2)})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-[#A7A7A7]">
                      Net Payout
                    </div>
                    <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      ${netPayout.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-[#A7A7A7]">
                      Destination
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                      {destinationLabel}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={withdrawBusy}
                    onClick={handleConfirmWithdraw}
                    className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
                  >
                    {withdrawBusy ? "Submitting…" : "Confirm & Submit Withdrawal"}
                  </button>
                  <button
                    type="button"
                    disabled={withdrawBusy}
                    onClick={() => setWithdrawStep("form")}
                    className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F5F5F5]"
                  >
                    Back &amp; Edit
                  </button>
                </div>
              </div>
            )}

            {withdrawStep === "done" && (
              <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-emerald-900 dark:text-emerald-200">
                  {withdrawSuccessMsg}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawStep("form");
                    setWithdrawSuccessMsg(null);
                  }}
                  className="rounded-md border border-emerald-600/40 px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200"
                >
                  New Withdrawal
                </button>
              </div>
            )}

            {portfolio.withdrawals.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#8C6A22]/35">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-slate-500 dark:text-[#A7A7A7]">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Destination</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5 text-right">Net Payout</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/20">
                    {portfolio.withdrawals.map((w) => (
                      <tr key={w.id}>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-[#A7A7A7]">
                          {new Date(w.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-slate-900 dark:text-[#F5F5F5]">
                          {w.destinationType} · {w.destinationLabel}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-900 dark:text-[#F5F5F5]">
                          ${w.amountUsd.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-900 dark:text-[#D4AF37]">
                          ${w.netPayoutUsd.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-[#E8CD82]">
                          {w.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* Read-Only Platform Cardano Network Status */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Active Platform Cardano Network: {networkBadgeLabel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Platform-wide Cardano infrastructure mode is managed by system
              administrators. Your browser wallet is strictly checked against{" "}
              {network.toUpperCase()} before connecting or signing.
            </p>
          </div>
          <span className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-slate-50 dark:bg-[#111111] px-3 py-1 font-mono text-xs text-slate-700 dark:text-[#E8CD82]">
            {cardanoStatus?.networkNotice ?? "Network Isolation Active"}
          </span>
        </div>

        {isMainnetLocked && (
          <div className="rounded-lg border border-amber-300 dark:border-[#8C6A22] bg-amber-50 dark:bg-[#8C6A22]/20 p-4 text-xs leading-relaxed text-amber-950 dark:text-[#E8CD82]">
            <span className="font-semibold">
              Cardano Mainnet is Read-Only / Unavailable:
            </span>{" "}
            {cardanoStatus?.mainnetStatus.notice ??
              "Mainnet endpoints and deployed scripts are not configured in this build."}
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {/* Active CIP-30 Connection */}
      <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
              Active Session Wallet ({networkBadgeLabel})
            </div>
            <div className="mt-1 text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              {wallet ? wallet.providerName : "No wallet connected"}
            </div>
          </div>
          {wallet && (
            <button
              type="button"
              onClick={onDisconnect}
              className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F5F5] hover:bg-slate-50 dark:hover:bg-[#111111]"
            >
              Disconnect
            </button>
          )}
        </div>

        {wallet && (
          <div className="grid gap-3 border-t border-slate-200 dark:border-[#8C6A22]/25 pt-4 text-xs md:grid-cols-3">
            <div className="md:col-span-2">
              <div className="text-slate-500 dark:text-[#A7A7A7]">
                Address / Hex Handle
              </div>
              <div className="mt-1 font-mono text-slate-900 dark:text-[#F5F5F5] break-all">
                {wallet.address}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-[#A7A7A7]">
                CIP-30 Network ID
              </div>
              <div className="mt-1 font-mono text-slate-900 dark:text-[#E8CD82]">
                {wallet.networkId === 0
                  ? "0 (Testnet / Preprod)"
                  : wallet.networkId === 1
                    ? "1 (Mainnet)"
                    : "Unknown"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detected Browser Extensions */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Browser CIP-30 Extensions
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Scans <span className="font-mono">window.cardano</span> and
              enforces network matching against {network.toUpperCase()}.
            </p>
          </div>
          <button
            type="button"
            onClick={scanWallets}
            className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#111111]"
          >
            Rescan Extensions
          </button>
        </div>

        {detected.length === 0 ? (
          <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4 text-sm text-slate-600 dark:text-[#A7A7A7]">
            No CIP-30 browser wallet extensions detected in this window. Install
            Lace or Eternl in your desktop browser, or bind a{" "}
            {network === "mainnet" ? "Mainnet" : "Preprod / Yaci"} Bech32
            address below.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {detected.map((w) => (
              <button
                key={w.key}
                type="button"
                disabled={connectingKey !== null || isMainnetLocked}
                onClick={() => handleEnableProvider(w.key, w.label)}
                className="flex items-center justify-between rounded-lg border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-[#080808] disabled:opacity-50"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                    {w.label}
                  </div>
                  <div className="font-mono text-xs text-slate-500 dark:text-[#A7A7A7]">
                    {w.key}
                    {w.apiVersion ? ` · v${w.apiVersion}` : ""}
                  </div>
                </div>
                <span className="text-xs font-medium text-teal-700 dark:text-[#D4AF37]">
                  {connectingKey === w.key ? "Connecting…" : "Enable"}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Bind Cardano Bech32 Address */}
      <form
        onSubmit={handleManualSubmit}
        className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Bind Cardano Bech32 Address ({networkBadgeLabel})
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            {isMainnetLocked
              ? "Address binding for Mainnet is locked until Mainnet infrastructure and scripts are configured."
              : `Enter a ${network === "devnet" ? "Yaci DevKit" : "Cardano Preprod"} address starting with addr_test1...`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            required
            disabled={isMainnetLocked}
            value={manualAddress}
            onChange={(e) => setManualAddress(e.target.value)}
            className="min-w-[280px] flex-1 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5] disabled:opacity-50"
            placeholder={network === "mainnet" ? "addr1..." : "addr_test1..."}
          />
          <button
            type="submit"
            disabled={isMainnetLocked}
            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
          >
            Bind Address
          </button>
        </div>
      </form>

      {/* Optional Cardano ADA Transfer Note */}
      {token && (
        <form
          onSubmit={handleLogAdaTransfer}
          className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Log Cardano ADA Transfer Note ({network.toUpperCase()})
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Record an optional ADA wallet transfer or marketplace escrow
              funding reference. Note: Cardano ADA transfers settle on the
              Cardano blockchain and do not automatically purchase regulated
              company shares or ETFs.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="number"
              min="1"
              step="1"
              required
              value={adaAmount}
              onChange={(e) => setAdaAmount(e.target.value)}
              placeholder="Amount (ADA)"
              className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
            />
            <input
              type="text"
              value={adaTxHash}
              onChange={(e) => setAdaTxHash(e.target.value)}
              placeholder="Optional 64-char Cardano txHash"
              className="sm:col-span-2 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
            />
          </div>
          {adaMsg && (
            <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-3 text-xs text-emerald-900 dark:text-emerald-200">
              {adaMsg}
            </div>
          )}
          <button
            type="submit"
            disabled={adaBusy || isMainnetLocked}
            className="rounded-md border border-slate-300 dark:border-[#8C6A22] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#111111] disabled:opacity-50"
          >
            {adaBusy ? "Recording…" : "Record ADA Transfer Note"}
          </button>
        </form>
      )}
    </div>
  );
}
