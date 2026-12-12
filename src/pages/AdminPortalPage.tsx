import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, KeyRound, Lock, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { apiRequest } from "../api";
import type {
  AdminOverviewData,
  AdminUserSummary,
  CardanoNetworkId,
} from "../types";

type AdminStatusState = {
  adminIdentifier: string;
  needsInitialSetup: boolean;
  hasEnvPassword: boolean;
};

type AdminTab = "overview" | "users" | "ledger" | "platform";

export function AdminPortalPage({
  onExitAdmin,
  onPlatformNetworkSynced,
}: {
  onExitAdmin: () => void;
  onPlatformNetworkSynced: (network: CardanoNetworkId) => void;
}) {
  const [setupState, setSetupState] = useState<AdminStatusState | null>(null);
  const [identifier, setIdentifier] = useState("INADMIN");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Platform settings form
  const [networkChoice, setNetworkChoice] = useState<CardanoNetworkId>("preprod");
  const [marketDataNotice, setMarketDataNotice] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Password rotation form
  const [currentAdminPw, setCurrentAdminPw] = useState("");
  const [newAdminPw, setNewAdminPw] = useState("");
  const [rotatingPw, setRotatingPw] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiRequest<AdminStatusState>("/api/admin/status");
      setSetupState(res);
      setIdentifier(res.adminIdentifier);
    } catch {
      setAuthError("Unable to reach Admin service.");
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const loadAdminData = useCallback(
    async (token: string, query = "") => {
      setLoadingData(true);
      setActionError(null);
      try {
        const [ov, us] = await Promise.all([
          apiRequest<AdminOverviewData>("/api/admin/overview", { token }),
          apiRequest<{ users: AdminUserSummary[] }>(
            `/api/admin/users?q=${encodeURIComponent(query)}`,
            { token },
          ),
        ]);
        setOverview(ov);
        setUsers(us.users);
        setNetworkChoice(ov.platformConfig.platformCardanoNetwork);
        setMarketDataNotice(ov.platformConfig.marketDataNotice);
        onPlatformNetworkSynced(ov.platformConfig.platformCardanoNetwork);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Failed to load admin telemetry.",
        );
      } finally {
        setLoadingData(false);
      }
    },
    [onPlatformNetworkSynced],
  );

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError("Initial admin password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ adminIdentifier: string; token: string }>(
        "/api/admin/bootstrap",
        {
          method: "POST",
          body: { identifier: identifier.trim(), password },
        },
      );
      setAdminToken(res.token);
      setPassword("");
      setConfirmPassword("");
      await loadAdminData(res.token);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Admin setup failed.",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ adminIdentifier: string; token: string }>(
        "/api/admin/login",
        {
          method: "POST",
          body: { identifier: identifier.trim(), password },
        },
      );
      setAdminToken(res.token);
      setPassword("");
      await loadAdminData(res.token);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Invalid admin credentials.",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUserSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      const res = await apiRequest<{ users: AdminUserSummary[] }>(
        `/api/admin/users?q=${encodeURIComponent(userSearch.trim())}`,
        { token: adminToken },
      );
      setUsers(res.users);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "User search failed.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    setActionNotice(null);
    setActionError(null);
    try {
      const res = await apiRequest<{
        platformConfig: AdminOverviewData["platformConfig"];
      }>("/api/admin/settings", {
        method: "PATCH",
        token: adminToken,
        body: {
          platformCardanoNetwork: networkChoice,
          marketDataNotice,
        },
      });
      onPlatformNetworkSynced(res.platformConfig.platformCardanoNetwork);
      setActionNotice(
        `Platform Cardano network updated to ${res.platformConfig.platformCardanoNetwork.toUpperCase()}. Existing user personal wallet settings were preserved.`,
      );
      await loadAdminData(adminToken, userSearch);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to save platform settings.",
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setRotatingPw(true);
    setActionNotice(null);
    setActionError(null);
    try {
      await apiRequest("/api/admin/change-password", {
        method: "POST",
        token: adminToken,
        body: {
          currentPassword: currentAdminPw,
          newPassword: newAdminPw,
        },
      });
      setCurrentAdminPw("");
      setNewAdminPw("");
      setActionNotice("Admin password updated securely.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Password update failed.",
      );
    } finally {
      setRotatingPw(false);
    }
  };

  // Unauthenticated / Setup Gate
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#080808] text-[#F5F5F5] flex flex-col justify-center px-6 py-12">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#D4AF37] text-xs font-bold text-[#080808]">
                IQ
              </div>
              <div>
                <div className="text-sm font-bold text-[#F5F5F5]">
                  InvestIQ Operations
                </div>
                <div className="text-[11px] text-[#A7A7A7]">
                  Protected Administration Portal
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#8C6A22]/50 bg-[#171717] px-3 py-1.5 text-xs font-medium text-[#E8CD82] hover:bg-[#111111]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to InvestIQ
            </button>
          </div>

          {setupState?.needsInitialSetup ? (
            <form
              onSubmit={handleBootstrap}
              className="rounded-xl border border-[#8C6A22]/60 bg-[#171717] p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <KeyRound className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  First-Run Admin Setup
                </span>
              </div>
              <h1 className="text-xl font-bold text-[#F5F5F5]">
                Set Initial Admin Password
              </h1>
              <p className="text-xs leading-relaxed text-[#A7A7A7]">
                No <span className="font-mono text-[#E8CD82]">ADMIN_INITIAL_PASSWORD</span>{" "}
                environment secret is set yet. Configure the password for{" "}
                <span className="font-mono text-[#E8CD82]">
                  {setupState.adminIdentifier}
                </span>{" "}
                to claim the admin console.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  Admin Identifier
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 font-mono text-sm text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  New Admin Password (min 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-sm text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  Confirm Admin Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-sm text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-800 bg-red-950/50 p-3 text-xs text-red-200"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-md bg-[#D4AF37] py-2.5 text-sm font-semibold text-[#080808] hover:bg-[#E8CD82] disabled:opacity-50"
              >
                {authBusy ? "Saving Credentials…" : "Claim & Open Admin Portal"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleLogin}
              className="rounded-xl border border-[#8C6A22]/60 bg-[#171717] p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <Lock className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Restricted Entry
                </span>
              </div>
              <h1 className="text-xl font-bold text-[#F5F5F5]">
                Admin Sign In
              </h1>
              <p className="text-xs leading-relaxed text-[#A7A7A7]">
                Authenticate with your platform administrator identifier and
                password. Repeated failed attempts trigger a temporary security
                lockout.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  Admin Identifier
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="INADMIN"
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 font-mono text-sm text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-sm text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-800 bg-red-950/50 p-3 text-xs text-red-200"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-md bg-[#D4AF37] py-2.5 text-sm font-semibold text-[#080808] hover:bg-[#E8CD82] disabled:opacity-50"
              >
                {authBusy ? "Verifying…" : "Sign In to Admin Portal"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F5F5F5]">
      {/* Top Bar */}
      <header className="border-b border-[#8C6A22]/40 bg-[#111111] px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#D4AF37] text-xs font-bold text-[#080808]">
              IQ
            </div>
            <div>
              <div className="text-sm font-bold text-[#F5F5F5]">
                InvestIQ Admin Operations
              </div>
              <div className="font-mono text-[11px] text-[#E8CD82]">
                Session: {setupState?.adminIdentifier ?? "INADMIN"} · Platform
                Network:{" "}
                {overview?.platformConfig.platformCardanoNetwork.toUpperCase() ??
                  "PREPROD"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={loadingData}
              onClick={() => void loadAdminData(adminToken, userSearch)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#8C6A22]/50 bg-[#171717] px-3 py-1.5 text-xs font-medium text-[#E8CD82] hover:bg-[#080808]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="rounded-md border border-[#8C6A22]/50 bg-[#171717] px-3 py-1.5 text-xs font-medium text-[#F5F5F5] hover:bg-[#080808]"
            >
              Exit to App
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminToken(null);
                setOverview(null);
                setUsers([]);
              }}
              className="rounded-md bg-red-950/70 border border-red-800 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-900/70"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#8C6A22]/30 pb-3">
          {(
            [
              { id: "overview", label: "Overview & KPIs" },
              { id: "users", label: `Users (${users.length})` },
              { id: "ledger", label: "Investments & Ledger" },
              { id: "platform", label: "Platform & Cardano Settings" },
            ] as { id: AdminTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "bg-[#D4AF37] text-[#080808]"
                  : "border border-[#8C6A22]/40 bg-[#171717] text-[#A7A7A7] hover:text-[#F5F5F5]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {actionNotice && (
          <div className="rounded-xl border border-emerald-800 bg-emerald-950/40 p-4 text-xs text-emerald-200">
            {actionNotice}
          </div>
        )}
        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-red-800 bg-red-950/40 p-4 text-xs text-red-200"
          >
            {actionError}
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === "overview" && overview && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">Total Users</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#F5F5F5]">
                  {overview.kpis.totalUsers}
                </div>
                <div className="mt-1 text-xs text-[#E8CD82]">
                  {overview.kpis.activeUsers} active ·{" "}
                  {overview.kpis.newRegistrations7d} new (7d)
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Investment Purchase Volume
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#F5F5F5]">
                  ${overview.kpis.totalInvestmentVolumeUsd.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.kpis.completedPurchasesCount} completed buy orders
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Aggregate Holdings Value
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#D4AF37]">
                  ${overview.kpis.aggregateHoldingsValueUsd.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.kpis.activeHoldingsCount} open positions · $
                  {overview.kpis.totalSettledCashUsd.toLocaleString()} cash
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Total Withdrawals
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#F5F5F5]">
                  ${overview.kpis.totalWithdrawalsUsd.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.kpis.totalWithdrawalsCount} requests · $
                  {overview.kpis.totalUnsettledCashUsd.toLocaleString()} unsettled
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Research &amp; Marketplace
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#F5F5F5]">
                  {overview.kpis.marketplaceReportsCount} reports
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.kpis.marketplaceListingsCount} active listings
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Pending Transactions
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#E8CD82]">
                  {overview.kpis.pendingTransactions}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  Awaiting settlement or signature
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Failed Transactions
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-red-400">
                  {overview.kpis.failedTransactions}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  Brokerage / withdrawal errors
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Flagged Suspicious Links
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-red-400">
                  {overview.kpis.flaggedScamLinks}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  Detected via link verifier
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
              <h2 className="text-sm font-semibold text-[#F5F5F5] mb-3">
                System Operational Summary
              </h2>
              <div className="grid gap-4 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-[#A7A7A7]">Cardano Network</div>
                  <div className="mt-1 font-mono font-semibold text-[#D4AF37]">
                    {overview.platformConfig.platformCardanoNetwork.toUpperCase()}
                  </div>
                </div>
                <div>
                  <div className="text-[#A7A7A7]">Brokerage Execution</div>
                  <div className="mt-1 font-semibold text-[#F5F5F5]">
                    {overview.platformConfig.liveBrokerageConfigured
                      ? "Live Brokerage Adapter"
                      : "Demo Brokerage Mode"}
                  </div>
                </div>
                <div>
                  <div className="text-[#A7A7A7]">AI Research Service</div>
                  <div className="mt-1 font-semibold text-[#F5F5F5]">
                    {overview.platformConfig.geminiConfigured
                      ? "Gemini Key Configured"
                      : "Awaiting GEMINI_API_KEY"}
                  </div>
                </div>
                <div>
                  <div className="text-[#A7A7A7]">Plutus Validators</div>
                  <div className="mt-1 font-semibold text-[#F5F5F5]">
                    {overview.cardanoStatus.blueprintReady
                      ? `${overview.cardanoStatus.validators.length} Validators Compiled`
                      : "Blueprint Missing"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: USERS */}
        {tab === "users" && (
          <div className="space-y-4">
            <form
              onSubmit={handleUserSearch}
              className="flex flex-wrap items-center gap-3"
            >
              <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A7A7A7]" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search users by name, username, or email…"
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#171717] pl-9 pr-3 py-2 text-sm text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-md bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#080808] hover:bg-[#E8CD82]"
              >
                Search Users
              </button>
            </form>

            {users.length === 0 ? (
              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-8 text-center text-sm text-[#A7A7A7]">
                <Users className="mx-auto mb-2 h-6 w-6 text-[#D4AF37]" />
                No registered users match your search yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#8C6A22]/45 bg-[#171717]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#8C6A22]/30 bg-[#111111] text-[#A7A7A7]">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Focus</th>
                      <th className="px-4 py-3 text-right">Settled Cash</th>
                      <th className="px-4 py-3 text-right">Holdings Value</th>
                      <th className="px-4 py-3 text-right">Activity</th>
                      <th className="px-4 py-3 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#8C6A22]/20">
                    {users.map((u) => {
                      const expanded = expandedUserId === u.id;
                      return (
                        <>
                          <tr
                            key={u.id}
                            className="hover:bg-[#111111]/70 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#F5F5F5]">
                                {u.name}
                              </div>
                              <div className="text-[#A7A7A7]">
                                @{u.username} · {u.email}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#E8CD82]">
                              {u.primaryActivity} · {u.defaultNetwork.toUpperCase()}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[#F5F5F5]">
                              ${u.settledCashUsd.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[#D4AF37]">
                              ${u.holdingsValueUsd.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right text-[#A7A7A7]">
                              {u.transactionsCount} tx · {u.reportsCount} rep
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedUserId(expanded ? null : u.id)
                                }
                                className="rounded border border-[#8C6A22]/50 px-2.5 py-1 text-xs font-medium text-[#E8CD82] hover:bg-[#080808]"
                              >
                                {expanded ? "Hide" : "Details"}
                              </button>
                            </td>
                          </tr>
                          {expanded && (
                            <tr key={`${u.id}-detail`} className="bg-[#111111]">
                              <td colSpan={6} className="px-5 py-4 space-y-2">
                                <div className="flex flex-wrap gap-6 text-xs">
                                  <div>
                                    Joined:{" "}
                                    <span className="text-[#F5F5F5]">
                                      {new Date(u.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <div>
                                    Unsettled Cash:{" "}
                                    <span className="font-mono text-[#E8CD82]">
                                      ${u.unsettledCashUsd.toFixed(2)}
                                    </span>
                                  </div>
                                  <div>
                                    Withdrawals:{" "}
                                    <span className="text-[#F5F5F5]">
                                      {u.withdrawalsCount}
                                    </span>
                                  </div>
                                  <div>
                                    Escrow Orders:{" "}
                                    <span className="text-[#F5F5F5]">
                                      {u.escrowOrdersCount}
                                    </span>
                                  </div>
                                  <div>
                                    Flagged Links Checked:{" "}
                                    <span className="text-red-400">
                                      {u.suspiciousChecksCount}
                                    </span>
                                  </div>
                                </div>
                                {u.holdings.length > 0 && (
                                  <div className="pt-2">
                                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#A7A7A7] mb-1">
                                      User Holdings (Zero Private Keys Shown)
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {u.holdings.map((h) => (
                                        <span
                                          key={h.ticker}
                                          className="rounded border border-[#8C6A22]/40 bg-[#171717] px-2.5 py-1 font-mono text-xs text-[#F5F5F5]"
                                        >
                                          {h.ticker}: {h.quantity} units ($
                                          {h.valueUsd.toFixed(2)})
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: INVESTMENTS & LEDGER */}
        {tab === "ledger" && overview && (
          <div className="space-y-6">
            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Aggregate Holdings Breakdown by Asset
              </h2>
              {overview.assetBreakdown.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">
                  No open user holdings recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#8C6A22]/30 text-[#A7A7A7]">
                      <tr>
                        <th className="py-2 pr-4">Asset</th>
                        <th className="py-2 px-4 text-right">Holders</th>
                        <th className="py-2 px-4 text-right">Total Units</th>
                        <th className="py-2 pl-4 text-right">Total Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#8C6A22]/20">
                      {overview.assetBreakdown.map((a) => (
                        <tr key={a.ticker}>
                          <td className="py-2.5 pr-4 font-semibold text-[#F5F5F5]">
                            {a.ticker} — {a.name}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#A7A7A7]">
                            {a.holderCount}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#F5F5F5]">
                            {a.totalQuantity.toFixed(4)}
                          </td>
                          <td className="py-2.5 pl-4 text-right font-mono font-semibold text-[#D4AF37]">
                            ${a.totalValueUsd.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Recent Platform Investment Transactions
              </h2>
              {overview.recentTransactions.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">
                  No investment or cash transactions yet.
                </p>
              ) : (
                <div className="divide-y divide-[#8C6A22]/20 text-xs">
                  {overview.recentTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#E8CD82]">
                          {tx.kind}
                        </span>{" "}
                        · {tx.ticker ?? "USD Cash"} ·{" "}
                        <span className="text-[#A7A7A7]">{tx.notes}</span>
                      </div>
                      <div className="font-mono text-[#F5F5F5]">
                        ${tx.grossAmountUsd.toFixed(2)} · {tx.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Recent Submitted Link Verification Checks
              </h2>
              {overview.recentScamChecks.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">
                  No link verification reports logged yet.
                </p>
              ) : (
                <div className="divide-y divide-[#8C6A22]/20 text-xs">
                  {overview.recentScamChecks.map((chk) => (
                    <div
                      key={chk.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[#F5F5F5] truncate">
                          {chk.submittedUrl}
                        </div>
                        <div className="text-[#A7A7A7]">
                          {chk.claimedCompany} ·{" "}
                          {new Date(chk.checkedAt).toLocaleString()}
                        </div>
                      </div>
                      <span className="rounded border border-[#8C6A22]/40 bg-[#111111] px-2 py-1 text-[11px] text-[#E8CD82]">
                        {chk.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: PLATFORM & CARDANO SETTINGS */}
        {tab === "platform" && overview && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-xl border border-[#8C6A22]/55 bg-[#171717] p-6 space-y-5"
            >
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <ShieldCheck className="h-4 w-4" />
                <h2 className="text-base font-semibold text-[#F5F5F5]">
                  Platform Cardano Network Configuration (Admin Only)
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[#A7A7A7]">
                Select the default Cardano infrastructure network used across the
                platform. Ordinary user accounts cannot change platform-wide
                Cardano settings, and updating this setting never alters existing
                users&apos; personal wallet bindings. Mainnet remains read-only
                until Mainnet endpoints and deployed scripts are configured.
              </p>

              <div className="grid gap-3 md:grid-cols-3">
                {(
                  [
                    {
                      id: "preprod",
                      title: "Cardano Preprod (Demeter)",
                      desc: "Active test network for contracts & escrow verification.",
                    },
                    {
                      id: "mainnet",
                      title: "Cardano Mainnet (Read-Only)",
                      desc: "Locked read-only until production endpoints & scripts are deployed.",
                    },
                    {
                      id: "devnet",
                      title: "Yaci DevKit (Local Devnet)",
                      desc: "Local node & indexer environment for development.",
                    },
                  ] as { id: CardanoNetworkId; title: string; desc: string }[]
                ).map((net) => {
                  const selected = networkChoice === net.id;
                  return (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => setNetworkChoice(net.id)}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        selected
                          ? "border-[#D4AF37] bg-[#8C6A22]/20"
                          : "border-[#8C6A22]/35 bg-[#111111] hover:border-[#8C6A22]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#F5F5F5]">
                          {net.title}
                        </span>
                        {selected && (
                          <span className="text-[11px] font-semibold text-[#D4AF37]">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-[#A7A7A7]">{net.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  Platform Market Data Notice
                </label>
                <input
                  type="text"
                  value={marketDataNotice}
                  onChange={(e) => setMarketDataNotice(e.target.value)}
                  className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-md bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#080808] hover:bg-[#E8CD82] disabled:opacity-50"
              >
                {savingSettings
                  ? "Updating Platform Network…"
                  : "Save Platform Configuration"}
              </button>
            </form>

            {/* Demeter Ports Status */}
            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Demeter Preprod Endpoints &amp; Server Secrets Status
              </h2>
              <div className="overflow-x-auto rounded-lg border border-[#8C6A22]/30">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#8C6A22]/30 bg-[#111111] text-[#A7A7A7]">
                    <tr>
                      <th className="px-4 py-2.5">Service</th>
                      <th className="px-4 py-2.5">Demeter Port ID</th>
                      <th className="px-4 py-2.5">Server Variable</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#8C6A22]/20">
                    {overview.cardanoStatus.demeterPorts.map((p) => (
                      <tr key={p.portId}>
                        <td className="px-4 py-2.5 font-medium text-[#F5F5F5]">
                          {p.service}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[#E8CD82]">
                          {p.portId}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[#A7A7A7]">
                          {p.sourceEnv}
                        </td>
                        <td className="px-4 py-2.5 text-[#F5F5F5]">
                          {p.configured ? "Configured" : "Awaiting Secret"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Rotate Admin Password */}
            <form
              onSubmit={handleRotatePassword}
              className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-6 space-y-4"
            >
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Rotate Admin Password
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    Current Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentAdminPw}
                    onChange={(e) => setCurrentAdminPw(e.target.value)}
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-sm text-[#F5F5F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    New Admin Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newAdminPw}
                    onChange={(e) => setNewAdminPw(e.target.value)}
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-sm text-[#F5F5F5]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={rotatingPw}
                className="rounded-md border border-[#8C6A22] bg-[#111111] px-4 py-2 text-xs font-semibold text-[#E8CD82] hover:bg-[#080808] disabled:opacity-50"
              >
                {rotatingPw ? "Updating…" : "Update Admin Password"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
