import { useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, Wallet as WalletIcon } from "lucide-react";
import { apiRequest } from "../api";
import type {
  CardanoNetworkId,
  PageId,
  PortfolioOverviewPayload,
  WalletConnection,
} from "../types";
import {
  connectCip30Wallet,
  decodeCborLovelace,
  extractWalletErrorMessage,
  formatLovelaceToAda,
  lovelaceToAdaNumber,
  scanInstalledCardanoWallets,
  SUPPORTED_CARDANO_WALLETS,
  walletMatchesPlatformNetwork,
  type DetectedCip30Wallet,
} from "../utils/cardanoWallet";

export function WalletPage({
  wallet,
  network,
  adaUsdPrice,
  portfolio,
  token,
  onPortfolioUpdated,
  onConnect,
  onDisconnect,
  onNavigate,
}: {
  wallet: WalletConnection | null;
  network: CardanoNetworkId;
  adaUsdPrice: number;
  portfolio: PortfolioOverviewPayload | null;
  token: string | null;
  onPortfolioUpdated: (next: PortfolioOverviewPayload) => void;
  onConnect: (conn: WalletConnection) => void;
  onDisconnect: () => void;
  onNavigate: (page: PageId) => void;
}) {
  const [detected, setDetected] = useState<DetectedCip30Wallet[]>([]);
  const [manualAddress, setManualAddress] = useState(wallet?.address || "");
  const [connectingKey, setConnectingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  // Wallet Deposit state (zero demo money — Preprod / Mainnet / Devnet wallet deposit)
  const [depositAdaInput, setDepositAdaInput] = useState("50");
  const [depositTxHash, setDepositTxHash] = useState("");
  const [depositBusy, setDepositBusy] = useState(false);
  const [depositMsg, setDepositMsg] = useState<string | null>(null);
  const [depositErr, setDepositErr] = useState<string | null>(null);

  // Withdrawal to connected wallet network
  const [withdrawAmountUsd, setWithdrawAmountUsd] = useState("");
  const [withdrawTxHash, setWithdrawTxHash] = useState("");
  const [withdrawStep, setWithdrawStep] = useState<"form" | "review" | "done">("form");
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccessMsg, setWithdrawSuccessMsg] = useState<string | null>(null);

  const scanWallets = () => {
    setDetected(scanInstalledCardanoWallets());
  };

  useEffect(() => {
    scanWallets();
    const timer = setTimeout(scanWallets, 500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setError(null);
    if (wallet?.address) {
      setManualAddress(wallet.address);
    } else {
      setManualAddress((prev) => {
        if (network === "mainnet" && prev.startsWith("addr_test1")) return "";
        if (network !== "mainnet" && prev.startsWith("addr1")) return "";
        return prev;
      });
    }
  }, [network, wallet?.address]);

  const handleEnableProvider = async (key: string, label: string) => {
    setConnectingKey(key);
    setError(null);
    setWalletNotice(null);
    try {
      const connection = await connectCip30Wallet(key, label, network);
      onConnect(connection);
      setWalletNotice(
        `Connected ${connection.providerName} on ${network.toUpperCase()} (${connection.address.slice(0, 16)}…).`,
      );
    } catch (err) {
      setError(
        extractWalletErrorMessage(err, "Failed to connect CIP-30 wallet."),
      );
    } finally {
      setConnectingKey(null);
    }
  };

  const handleRefreshBalance = async () => {
    if (!wallet || wallet.providerKey === "manual") return;
    setConnectingKey(wallet.providerKey);
    setError(null);
    try {
      const refreshed = await connectCip30Wallet(
        wallet.providerKey,
        wallet.providerName,
        network,
      );
      onConnect(refreshed);
    } catch (err) {
      setError(
        extractWalletErrorMessage(err, "Failed to refresh wallet balance."),
      );
    } finally {
      setConnectingKey(null);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setWalletNotice(null);
    const trimmed = manualAddress.trim().toLowerCase();
    if (!/^addr(_test)?1[0-9a-z]+$/.test(trimmed)) {
      setError(
        `Enter a valid Cardano Bech32 address (${network === "mainnet" ? "addr1..." : "addr_test1..."}).`,
      );
      return;
    }
    if (network === "mainnet" && !trimmed.startsWith("addr1")) {
      setError("Network mismatch: Active platform network is MAINNET (requires addr1...).");
      return;
    }
    if (network !== "mainnet" && !trimmed.startsWith("addr_test1")) {
      setError(
        `Network mismatch: Active platform network is ${network.toUpperCase()} (requires addr_test1...).`,
      );
      return;
    }
    onConnect({
      providerKey: "manual",
      providerName: "Cardano Bech32 Address",
      networkId: trimmed.startsWith("addr_test1") ? 0 : 1,
      address: trimmed,
      adaBalance: null,
    });
    setWalletNotice(`Bound ${network.toUpperCase()} wallet ${trimmed.slice(0, 18)}…`);
  };

  const effectiveAdaPrice = portfolio?.adaUsdPrice ?? adaUsdPrice;
  const walletIsValidForNetwork = walletMatchesPlatformNetwork(wallet, network);
  const settledCashUsd = portfolio?.summary.availableCashUsd ?? 0;
  const settledAda = portfolio?.summary.availableAda ?? 0;
  const unsettledCashUsd = portfolio?.summary.unsettledCashUsd ?? 0;

  const decodedWalletLovelace = decodeCborLovelace(wallet?.lovelaceHex);
  const decodedWalletAda = lovelaceToAdaNumber(decodedWalletLovelace);
  const walletAdaLabel =
    decodedWalletLovelace !== null
      ? formatLovelaceToAda(decodedWalletLovelace)
      : wallet?.adaBalance !== undefined && wallet?.adaBalance !== null
        ? `${wallet.adaBalance.toFixed(2)} ADA`
        : "Connected";
  const walletBalanceUsd =
    decodedWalletAda !== null
      ? decodedWalletAda * effectiveAdaPrice
      : wallet?.adaBalance !== undefined && wallet?.adaBalance !== null
        ? wallet.adaBalance * effectiveAdaPrice
        : null;

  const numericDepositAda = Math.max(0, Number(depositAdaInput) || 0);
  const depositUsdEquivalent = Math.round(numericDepositAda * effectiveAdaPrice * 100) / 100;

  const handleWalletDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepositErr(null);
    setDepositMsg(null);
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (!wallet || !walletIsValidForNetwork) {
      setDepositErr(
        `Connect a ${network.toUpperCase()} Cardano wallet first before depositing funds.`,
      );
      return;
    }
    setDepositBusy(true);
    try {
      const res = await apiRequest<{
        transaction: { grossAmountUsd: number; quantity: number };
        portfolio: PortfolioOverviewPayload;
      }>("/api/investments/deposit-wallet", {
        method: "POST",
        token,
        body: {
          walletAddress: wallet.address,
          walletNetworkId: wallet.networkId,
          amountAda: numericDepositAda,
          txHash: depositTxHash.trim() || undefined,
        },
      });
      onPortfolioUpdated(res.portfolio);
      setDepositMsg(
        `Credited ${res.transaction.quantity} ADA ($${res.transaction.grossAmountUsd.toFixed(2)}) from your ${network.toUpperCase()} wallet.`,
      );
      setDepositTxHash("");
    } catch (err) {
      setDepositErr(
        err instanceof Error ? err.message : "Wallet deposit failed.",
      );
    } finally {
      setDepositBusy(false);
    }
  };

  const numericWithdrawUsd = Math.max(0, Number(withdrawAmountUsd) || 0);
  const estimatedWithdrawAda =
    effectiveAdaPrice > 0
      ? Math.round((numericWithdrawUsd / effectiveAdaPrice) * 1_000_000) / 1_000_000
      : 0;

  const handleReviewWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (!wallet || !walletIsValidForNetwork) {
      setWithdrawError(
        `Connect a ${network.toUpperCase()} Cardano wallet first to withdraw settled funds back to your wallet.`,
      );
      return;
    }
    if (!Number.isFinite(numericWithdrawUsd) || numericWithdrawUsd < 1) {
      setWithdrawError("Enter a withdrawal amount of at least $1.00 USD.");
      return;
    }
    if (numericWithdrawUsd > settledCashUsd) {
      setWithdrawError(
        `Insufficient settled balance. Available: $${settledCashUsd.toFixed(2)} (${settledAda.toFixed(4)} ADA). Unsettled funds ($${unsettledCashUsd.toFixed(2)}) cannot be withdrawn yet.`,
      );
      return;
    }
    setWithdrawStep("review");
  };

  const handleConfirmWithdraw = async () => {
    if (!token || !wallet) return;
    setWithdrawBusy(true);
    setWithdrawError(null);
    try {
      const res = await apiRequest<{
        withdrawal: {
          id: string;
          amountAda: number;
          netPayoutUsd: number;
          destinationAddress: string;
          estimatedSettlement: string;
        };
        portfolio: PortfolioOverviewPayload;
      }>("/api/investments/withdraw", {
        method: "POST",
        token,
        body: {
          amountUsd: numericWithdrawUsd,
          walletAddress: wallet.address,
          walletNetworkId: wallet.networkId,
          txHash: withdrawTxHash.trim() || undefined,
        },
      });
      onPortfolioUpdated(res.portfolio);
      setWithdrawSuccessMsg(
        `Withdrew ${res.withdrawal.amountAda} ADA ($${res.withdrawal.netPayoutUsd.toFixed(2)}) back to ${res.withdrawal.destinationAddress.slice(0, 16)}… (${res.withdrawal.estimatedSettlement}).`,
      );
      setWithdrawAmountUsd("");
      setWithdrawTxHash("");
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

  const networkBadgeLabel =
    network === "mainnet"
      ? "MAINNET"
      : network === "devnet"
        ? "YACI DEVKIT"
        : "PREPROD TESTNET";

  const unknownDetectedWallets = detected.filter(
    (d) => !SUPPORTED_CARDANO_WALLETS.some((k) => k.key === d.key),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Cardano Wallet, Funding &amp; Withdrawals
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Connect any CIP-30 Cardano wallet on{" "}
            <span className="font-mono font-semibold dark:text-[#E8CD82]">
              {networkBadgeLabel}
            </span>
            , fund your trading balance from your wallet, and withdraw settled
            proceeds back to your connected network wallet.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-4 py-2 text-xs font-mono">
          <span className="text-slate-500 dark:text-[#A7A7A7]">
            Active Network (Admin Controlled):{" "}
          </span>
          <span className="font-semibold text-teal-700 dark:text-[#D4AF37]">
            {networkBadgeLabel}
          </span>
          <span className="mx-2 text-slate-300 dark:text-[#8C6A22]/40">|</span>
          <span className="text-slate-500 dark:text-[#A7A7A7]">ADA/USD: </span>
          <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
            ${effectiveAdaPrice.toFixed(4)}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {walletNotice && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-4 text-sm text-emerald-900 dark:text-emerald-200">
          {walletNotice}
        </div>
      )}

      {/* Active Connected Wallet Summary */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {wallet?.icon ? (
              <img
                src={wallet.icon}
                alt={wallet.providerName}
                className="h-9 w-9 rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-white p-1"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#8C6A22]/50 bg-slate-50 dark:bg-[#111111]">
                <WalletIcon className="h-4 w-4 text-teal-700 dark:text-[#D4AF37]" />
              </div>
            )}
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                Active Connected Wallet ({networkBadgeLabel})
              </div>
              <div className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
                {wallet ? wallet.providerName : "No Cardano wallet connected"}
              </div>
            </div>
          </div>

          {wallet && (
            <div className="flex items-center gap-2">
              {wallet.providerKey !== "manual" && (
                <button
                  type="button"
                  onClick={() => void handleRefreshBalance()}
                  disabled={connectingKey !== null}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#111111]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh Balance
                </button>
              )}
              <button
                type="button"
                onClick={onDisconnect}
                className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F5F5] hover:bg-slate-50 dark:hover:bg-[#111111]"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>

        {wallet && (
          <div className="grid gap-4 border-t border-slate-200 dark:border-[#8C6A22]/25 pt-4 text-xs sm:grid-cols-4">
            <div className="sm:col-span-2">
              <div className="text-slate-500 dark:text-[#A7A7A7]">
                Connected Cardano Address (Bech32)
              </div>
              <div className="mt-1 font-mono text-slate-900 dark:text-[#F5F5F5] break-all">
                {wallet.address}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-[#A7A7A7]">
                Wallet Balance
              </div>
              <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#D4AF37]">
                {walletAdaLabel}
              </div>
              {walletBalanceUsd !== null && (
                <div className="font-mono text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  ≈ ${walletBalanceUsd.toFixed(2)} USD
                </div>
              )}
            </div>
            <div>
              <div className="text-slate-500 dark:text-[#A7A7A7]">
                Network Validation
              </div>
              <div
                className={`mt-1 font-mono font-semibold ${
                  walletIsValidForNetwork
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {walletIsValidForNetwork
                  ? `Matches ${network.toUpperCase()}`
                  : `Mismatch (Expected ${network.toUpperCase()})`}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* All Supported Cardano Wallets Grid */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Connect Any Cardano Wallet (CIP-30)
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Supports Lace, Eternl, Nami, Vespr, Flint, Typhon, Yoroi, Begin,
              GeroWallet, NuFi, Tokeo, Exodus, CardWallet, CCVault, and any
              installed <span className="font-mono">window.cardano</span> wallet
              on {networkBadgeLabel}.
            </p>
          </div>
          <button
            type="button"
            onClick={scanWallets}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#111111]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Rescan Extensions ({detected.length} detected)
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SUPPORTED_CARDANO_WALLETS.map((meta) => {
            const installed = detected.find((d) => d.key === meta.key);
            const isConnected = wallet?.providerKey === meta.key;
            return (
              <div
                key={meta.key}
                className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
                  isConnected
                    ? "border-[#D4AF37] bg-amber-50/40 dark:bg-[#8C6A22]/15"
                    : installed
                      ? "border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111]"
                      : "border-slate-200 dark:border-[#8C6A22]/25 bg-slate-50/70 dark:bg-[#111111]/60"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {installed?.icon ? (
                    <img
                      src={installed.icon}
                      alt={meta.label}
                      className="h-7 w-7 rounded object-contain shrink-0"
                    />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] font-mono text-[10px] font-bold text-slate-700 dark:text-[#D4AF37]">
                      {meta.label.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5] truncate">
                      {installed?.label || meta.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#A7A7A7] truncate">
                      {installed
                        ? `Detected${installed.apiVersion ? ` · CIP-30 v${installed.apiVersion}` : ""}`
                        : "Extension not detected"}
                    </div>
                  </div>
                </div>

                {installed ? (
                  <button
                    type="button"
                    disabled={connectingKey !== null}
                    onClick={() =>
                      void handleEnableProvider(installed.key, installed.label)
                    }
                    className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50 shrink-0"
                  >
                    {connectingKey === installed.key
                      ? "Connecting…"
                      : isConnected
                        ? "Reconnect"
                        : "Connect"}
                  </button>
                ) : (
                  <a
                    href={meta.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-medium text-slate-500 dark:text-[#8C6A22] hover:underline shrink-0"
                  >
                    Get Wallet
                  </a>
                )}
              </div>
            );
          })}

          {unknownDetectedWallets.map((w) => (
            <div
              key={w.key}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-4 py-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5] truncate">
                  {w.label}
                </div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-[#A7A7A7] truncate">
                  {w.key} · Detected
                </div>
              </div>
              <button
                type="button"
                disabled={connectingKey !== null}
                onClick={() => void handleEnableProvider(w.key, w.label)}
                className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#080808] shrink-0"
              >
                Connect
              </button>
            </div>
          ))}
        </div>

        {/* Manual Bech32 Wallet Address Bind */}
        <form
          onSubmit={handleManualSubmit}
          className="border-t border-slate-200 dark:border-[#8C6A22]/30 pt-4 space-y-2.5"
        >
          <div className="text-xs font-medium text-slate-700 dark:text-[#E8CD82]">
            Or bind a {networkBadgeLabel} Cardano Bech32 address directly (
            {network === "mainnet" ? "addr1..." : "addr_test1..."})
          </div>
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              required
              value={manualAddress}
              onChange={(e) => setManualAddress(e.target.value)}
              className="min-w-[260px] flex-1 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
              placeholder={
                network === "mainnet"
                  ? "addr1q..."
                  : "addr_test1v..."
              }
            />
            <button
              type="submit"
              className="rounded-md border border-slate-300 dark:border-[#8C6A22] bg-white dark:bg-[#111111] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#080808]"
            >
              Bind {network.toUpperCase()} Address
            </button>
          </div>
        </form>
      </section>

      {/* Trading Balance, Wallet Deposit & Connected Network Withdrawal */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Wallet Balance, Deposits &amp; Network Withdrawals
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7] mt-0.5">
              All accounts start strictly at $0.00 / 0.00 ADA. Deposit ADA from
              your connected {network.toUpperCase()} wallet to invest, and
              withdraw settled proceeds back to your connected network wallet.
            </p>
          </div>
          {portfolio && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-slate-50 dark:bg-[#111111] px-3 py-1 text-xs font-semibold text-slate-700 dark:text-[#E8CD82]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {portfolio.brokerageStatus.label}
            </span>
          )}
        </div>

        {!token || !portfolio ? (
          <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-600 dark:text-[#A7A7A7]">
              Sign in to fund your account from a connected Cardano wallet and
              withdraw settled proceeds back to {network.toUpperCase()}.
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
                  Available Withdrawable Balance
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-[#D4AF37]">
                  ${settledCashUsd.toFixed(2)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#A7A7A7]">
                  {settledAda.toFixed(4)} ADA settled
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Unsettled Sale Proceeds
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-[#E8CD82]">
                  ${unsettledCashUsd.toFixed(2)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  Locked until T+1 settlement
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Total Deposited ({network.toUpperCase()})
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                  {portfolio.account.totalDepositedAda.toFixed(2)} ADA
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  ${portfolio.account.totalDepositedUsd.toFixed(2)} USD total
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-4">
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Completed Withdrawals
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                  {portfolio.withdrawals.length}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                  $
                  {portfolio.withdrawals
                    .reduce((s, w) => s + w.amountUsd, 0)
                    .toFixed(2)}{" "}
                  returned to wallet
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Deposit ADA from Connected Wallet */}
              <form
                onSubmit={handleWalletDeposit}
                className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-5 space-y-4"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                    Deposit from Connected {network.toUpperCase()} Wallet
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#A7A7A7] mt-0.5">
                    Credits your investable balance using live ADA/USD ($
                    {effectiveAdaPrice.toFixed(4)}). Zero demo cash is allowed.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[10, 50, 100, 500].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDepositAdaInput(String(amt))}
                      className="rounded border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-2.5 py-1 font-mono text-xs text-slate-800 dark:text-[#E8CD82]"
                    >
                      {amt} ADA
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                      Amount (ADA)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      required
                      value={depositAdaInput}
                      onChange={(e) => setDepositAdaInput(e.target.value)}
                      className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#F5F5F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                      Optional {network.toUpperCase()} TxHash
                    </label>
                    <input
                      type="text"
                      value={depositTxHash}
                      onChange={(e) => setDepositTxHash(e.target.value)}
                      placeholder="64-char hex txHash"
                      className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
                    />
                  </div>
                </div>

                <div className="text-xs font-mono text-slate-600 dark:text-[#E8CD82]">
                  Estimated Credit: ${depositUsdEquivalent.toFixed(2)} USD
                </div>

                {depositErr && (
                  <div className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-900 dark:text-red-200">
                    {depositErr}
                  </div>
                )}
                {depositMsg && (
                  <div className="rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                    {depositMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={depositBusy || !walletIsValidForNetwork}
                  className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
                >
                  {depositBusy
                    ? "Depositing…"
                    : walletIsValidForNetwork
                      ? `Deposit ${numericDepositAda} ADA from ${wallet?.providerName}`
                      : `Connect ${network.toUpperCase()} Wallet Above First`}
                </button>
              </form>

              {/* Withdraw Settled Balance Back to Connected Wallet */}
              <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/40 bg-slate-50 dark:bg-[#111111] p-5 space-y-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                    Withdraw to Connected {network.toUpperCase()} Wallet
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#A7A7A7] mt-0.5">
                    Returns settled funds directly to your connected{" "}
                    {network.toUpperCase()} wallet address.
                  </p>
                </div>

                {withdrawStep === "form" && (
                  <form onSubmit={handleReviewWithdraw} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                          Withdraw USD (Max ${settledCashUsd.toFixed(2)})
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          required
                          value={withdrawAmountUsd}
                          onChange={(e) => setWithdrawAmountUsd(e.target.value)}
                          placeholder="0.00"
                          className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#F5F5F5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                          Optional Payout TxHash
                        </label>
                        <input
                          type="text"
                          value={withdrawTxHash}
                          onChange={(e) => setWithdrawTxHash(e.target.value)}
                          placeholder="64-char hex txHash"
                          className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
                        />
                      </div>
                    </div>

                    <div className="text-xs font-mono text-slate-600 dark:text-[#E8CD82]">
                      Estimated Payout: {estimatedWithdrawAda.toFixed(4)} ADA ($0.00 platform fee)
                    </div>

                    {withdrawError && (
                      <div
                        role="alert"
                        className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-900 dark:text-red-200"
                      >
                        {withdrawError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!walletIsValidForNetwork || settledCashUsd < 1}
                      className="w-full rounded-md border border-slate-300 dark:border-[#D4AF37] bg-white dark:bg-[#171717] px-4 py-2 text-xs font-semibold text-slate-900 dark:text-[#E8CD82] hover:bg-slate-100 dark:hover:bg-[#080808] disabled:opacity-50"
                    >
                      {walletIsValidForNetwork
                        ? "Review Wallet Withdrawal"
                        : `Connect ${network.toUpperCase()} Wallet Above First`}
                    </button>
                  </form>
                )}

                {withdrawStep === "review" && wallet && (
                  <div className="space-y-4">
                    <div className="rounded-md border border-[#D4AF37]/60 bg-white dark:bg-[#171717] p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-[#E8CD82]">
                        Confirm Withdrawal to {network.toUpperCase()}
                      </div>
                      <div className="font-mono text-slate-700 dark:text-[#F5F5F5]">
                        Amount: ${numericWithdrawUsd.toFixed(2)} USD ({estimatedWithdrawAda.toFixed(4)} ADA)
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-[#A7A7A7] break-all">
                        Destination: {wallet.address}
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={withdrawBusy}
                        onClick={() => setWithdrawStep("form")}
                        className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#F5F5F5]"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={withdrawBusy}
                        onClick={() => void handleConfirmWithdraw()}
                        className="flex-1 rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
                      >
                        {withdrawBusy
                          ? "Submitting…"
                          : `Send to Connected ${network.toUpperCase()} Wallet`}
                      </button>
                    </div>
                  </div>
                )}

                {withdrawStep === "done" && (
                  <div className="space-y-3">
                    <div className="rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                      {withdrawSuccessMsg}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setWithdrawStep("form");
                        setWithdrawSuccessMsg(null);
                      }}
                      className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82]"
                    >
                      New Withdrawal
                    </button>
                  </div>
                )}
              </div>
            </div>

            {portfolio.withdrawals.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#8C6A22]/35">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-slate-500 dark:text-[#A7A7A7]">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Network &amp; Address</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5 text-right">ADA Payout</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/20">
                    {portfolio.withdrawals.map((w) => (
                      <tr key={w.id}>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-[#A7A7A7]">
                          {new Date(w.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-[#F5F5F5]">
                          {w.destinationNetwork.toUpperCase()} · {w.destinationAddress.slice(0, 16)}…
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-900 dark:text-[#F5F5F5]">
                          ${w.amountUsd.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-900 dark:text-[#D4AF37]">
                          {w.amountAda.toFixed(4)} ADA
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
    </div>
  );
}
