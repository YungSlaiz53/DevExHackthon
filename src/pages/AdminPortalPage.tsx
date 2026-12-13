import { Fragment, useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  FileText,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import { apiRequest } from "../api";
import {
  type AdminOverviewData,
  type AdminUserSummary,
  type CardanoNetworkId,
  type Company,
  RESEARCH_CATEGORIES,
  type ResearchCategory,
} from "../types";

type AdminStatusState = {
  adminIdentifier: string;
  needsInitialSetup: boolean;
  hasEnvPassword: boolean;
};

type AdminTab =
  | "overview"
  | "users"
  | "markets"
  | "research"
  | "ledger"
  | "platform";

type VerifyResult = {
  verified: boolean;
  computedSha256Hex: string;
  committedSha256Hex: string | null;
  reportId: string | null;
  commitmentStatus: string | null;
  cardanoTxHash: string | null;
};

export function AdminPortalPage({
  onExitAdmin,
  onPlatformNetworkSynced,
}: {
  onExitAdmin: () => void;
  onPlatformNetworkSynced: (network: CardanoNetworkId) => void;
}) {
  const [setupState, setSetupState] = useState<AdminStatusState | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshingQuotes, setRefreshingQuotes] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Platform settings form
  const [networkChoice, setNetworkChoice] = useState<CardanoNetworkId>("preprod");
  const [marketDataNotice, setMarketDataNotice] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Password & credentials rotation / reset form
  const [currentAdminPw, setCurrentAdminPw] = useState("");
  const [newAdminId, setNewAdminId] = useState("");
  const [newAdminPw, setNewAdminPw] = useState("");
  const [rotatingPw, setRotatingPw] = useState(false);
  const [resetConfirmPw, setResetConfirmPw] = useState("");
  const [resettingPortal, setResettingPortal] = useState(false);

  // Admin Research Publishing & Cardano Anchor Controls
  const [repTicker, setRepTicker] = useState("AAPL");
  const [repTitle, setRepTitle] = useState("");
  const [repCategory, setRepCategory] = useState<ResearchCategory>("Equity Research");
  const [repRating, setRepRating] = useState<"Outperform" | "Neutral" | "Underperform">("Outperform");
  const [repTargetPrice, setRepTargetPrice] = useState("");
  const [repCoveragePeriod, setRepCoveragePeriod] = useState("");
  const [repExecutiveSummary, setRepExecutiveSummary] = useState("");
  const [repValuationThesis, setRepValuationThesis] = useState("");
  const [repAttachment, setRepAttachment] = useState<{
    name: string;
    mime: string;
    content: string;
  } | null>(null);
  const [publishingReport, setPublishingReport] = useState(false);
  const [anchorTxInputs, setAnchorTxInputs] = useState<Record<string, string>>({});
  const [reportBusyId, setReportBusyId] = useState<string | null>(null);

  // Independent SHA-256 Verification
  const [verifyMode, setVerifyMode] = useState<"report" | "payload">("report");
  const [verifyReportId, setVerifyReportId] = useState("");
  const [verifyRawPayload, setVerifyRawPayload] = useState("");
  const [verifyExpectedHex, setVerifyExpectedHex] = useState("");
  const [verifyingHash, setVerifyingHash] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiRequest<AdminStatusState>("/api/admin/status");
      setSetupState(res);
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
        const [ov, us, comp] = await Promise.all([
          apiRequest<AdminOverviewData>("/api/admin/overview", { token }),
          apiRequest<{ users: AdminUserSummary[] }>(
            `/api/admin/users?q=${encodeURIComponent(query)}`,
            { token },
          ),
          apiRequest<{ companies: Company[] }>("/api/companies"),
        ]);
        setOverview(ov);
        setUsers(us.users);
        setCompanies(comp.companies);
        setNetworkChoice(ov.platformConfig.platformCardanoNetwork);
        setMarketDataNotice(ov.platformConfig.marketDataNotice);
        if (ov.reports.length > 0) {
          setVerifyReportId((prev) => prev || ov.reports[0].id);
        }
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
      setIdentifier("");
      setPassword("");
      setConfirmPassword("");
      await loadStatus();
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

  const handleRefreshQuotes = async () => {
    if (!adminToken) return;
    setRefreshingQuotes(true);
    setActionNotice(null);
    setActionError(null);
    try {
      await apiRequest("/api/admin/quotes/refresh", {
        method: "POST",
        token: adminToken,
      });
      await loadAdminData(adminToken, userSearch);
      setActionNotice("Live stock, ETF, and ADA/USD market quotes refreshed.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to refresh market quotes.",
      );
    } finally {
      setRefreshingQuotes(false);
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
        `Platform Cardano network switched to ${res.platformConfig.platformCardanoNetwork.toUpperCase()}. Connected user wallets must match this active network before purchasing or withdrawing.`,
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
      const res = await apiRequest<{ adminIdentifier: string; token: string }>(
        "/api/admin/change-password",
        {
          method: "POST",
          token: adminToken,
          body: {
            currentPassword: currentAdminPw,
            newPassword: newAdminPw,
            newIdentifier: newAdminId.trim() || undefined,
          },
        },
      );
      setAdminToken(res.token);
      setCurrentAdminPw("");
      setNewAdminId("");
      setNewAdminPw("");
      await loadStatus();
      setActionNotice(
        `Admin credentials updated (${res.adminIdentifier}).`,
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Credential update failed.",
      );
    } finally {
      setRotatingPw(false);
    }
  };

  const handleResetPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setResettingPortal(true);
    setActionNotice(null);
    setActionError(null);
    try {
      await apiRequest("/api/admin/reset", {
        method: "POST",
        token: adminToken,
        body: { currentPassword: resetConfirmPw },
      });
      setResetConfirmPw("");
      setAdminToken(null);
      setOverview(null);
      setIdentifier("");
      setPassword("");
      setConfirmPassword("");
      await loadStatus();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to reset admin portal.",
      );
    } finally {
      setResettingPortal(false);
    }
  };

  const handleReportFileSelect = (file: File | undefined) => {
    if (!file) {
      setRepAttachment(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setRepAttachment({
        name: file.name,
        mime: file.type || "text/plain",
        content: text.slice(0, 700_000),
      });
    };
    reader.readAsText(file);
  };

  const handlePublishReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPublishingReport(true);
    setActionNotice(null);
    setActionError(null);
    try {
      const res = await apiRequest<{ report: { id: string; sha256Hex: string; title: string } }>(
        "/api/admin/reports",
        {
          method: "POST",
          token: adminToken,
          body: {
            ticker: repTicker,
            title: repTitle,
            category: repCategory,
            coveragePeriod: repCoveragePeriod || undefined,
            rating: repRating,
            targetPriceUsd: repTargetPrice ? Number(repTargetPrice) : undefined,
            executiveSummary: repExecutiveSummary,
            valuationThesis: repValuationThesis,
            attachment: repAttachment ?? undefined,
          },
        },
      );
      setRepTitle("");
      setRepCoveragePeriod("");
      setRepTargetPrice("");
      setRepExecutiveSummary("");
      setRepValuationThesis("");
      setRepAttachment(null);
      setVerifyReportId(res.report.id);
      setActionNotice(
        `Published "${res.report.title}" with SHA-256 fingerprint ${res.report.sha256Hex.slice(0, 16)}….`,
      );
      await loadAdminData(adminToken, userSearch);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to publish research note.",
      );
    } finally {
      setPublishingReport(false);
    }
  };

  const handleAnchorReport = async (reportId: string) => {
    if (!adminToken) return;
    setReportBusyId(reportId);
    setActionNotice(null);
    setActionError(null);
    try {
      const txHash = (anchorTxInputs[reportId] ?? "").trim();
      await apiRequest(`/api/admin/reports/${reportId}/anchor`, {
        method: "POST",
        token: adminToken,
        body: txHash ? { cardanoTxHash: txHash } : {},
      });
      setActionNotice(
        txHash
          ? `Anchored report ${reportId} on Cardano (${txHash.slice(0, 12)}…).`
          : `Prepared unsigned Cardano commitment record for ${reportId}. Paste a confirmed 64-char txHash to mark Anchored.`,
      );
      await loadAdminData(adminToken, userSearch);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to anchor report.",
      );
    } finally {
      setReportBusyId(null);
    }
  };

  const handleRevokeReport = async (reportId: string) => {
    if (!adminToken) return;
    setReportBusyId(reportId);
    setActionNotice(null);
    setActionError(null);
    try {
      await apiRequest(`/api/admin/reports/${reportId}/revoke`, {
        method: "POST",
        token: adminToken,
      });
      setActionNotice(`Revoked commitment status for report ${reportId}.`);
      await loadAdminData(adminToken, userSearch);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to revoke report.",
      );
    } finally {
      setReportBusyId(null);
    }
  };

  const handleRunVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyingHash(true);
    setActionError(null);
    setVerifyResult(null);
    try {
      const body =
        verifyMode === "report"
          ? { reportId: verifyReportId }
          : {
              rawPayload: verifyRawPayload,
              expectedSha256Hex: verifyExpectedHex,
            };
      const res = await apiRequest<VerifyResult>("/api/verify", {
        method: "POST",
        body,
      });
      setVerifyResult(res);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Verification check failed.",
      );
    } finally {
      setVerifyingHash(false);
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
                Set New Admin Credentials
              </h1>
              <p className="text-xs leading-relaxed text-[#A7A7A7]">
                Enter your desired administrator login ID and password to
                initialize the admin operations console.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  New Admin Login
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter admin login (e.g. INADMIN)"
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
                {authBusy ? "Saving Credentials…" : "Save & Open Admin Portal"}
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
                Enter your administrator login ID and password to access the
                operations console.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#A7A7A7] mb-1">
                  Admin Login
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter admin login"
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
                  placeholder="Enter password"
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
                Session: {setupState?.adminIdentifier ?? "INADMIN"} · Active
                Network:{" "}
                {overview?.platformConfig.platformCardanoNetwork.toUpperCase() ??
                  "PREPROD"}{" "}
                · ADA ${overview?.marketData.adaUsdPrice.toFixed(4) ?? "—"}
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
              { id: "users", label: `Users & Wallets (${users.length})` },
              { id: "markets", label: "Market Quotes & API" },
              { id: "research", label: "Research & Verification" },
              { id: "ledger", label: "Investments & Ledger" },
              { id: "platform", label: "Network & Platform Settings" },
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
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F5F5F5]">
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
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F5F5F5]">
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
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#D4AF37]">
                  ${overview.kpis.aggregateHoldingsValueUsd.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.kpis.activeHoldingsCount} open positions · $
                  {overview.kpis.totalSettledCashUsd.toLocaleString()} settled
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Wallet Withdrawals
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F5F5F5]">
                  ${overview.kpis.totalWithdrawalsUsd.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.kpis.totalWithdrawalsCount} requests · $
                  {overview.kpis.totalUnsettledCashUsd.toLocaleString()} unsettled
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Research Commitments
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F5F5F5]">
                  {overview.kpis.marketplaceReportsCount} reports
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  SHA-256 registry &amp; verification active
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Pending Transactions
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#E8CD82]">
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
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-400">
                  {overview.kpis.failedTransactions}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  Order or withdrawal errors
                </div>
              </div>

              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">
                  Flagged Suspicious Links
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-400">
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
                      ? "Live Brokerage API Routing"
                      : "Wallet-Backed Execution"}
                  </div>
                </div>
                <div>
                  <div className="text-[#A7A7A7]">Market Quotes &amp; ROI Sync</div>
                  <div className="mt-1 font-semibold text-[#F5F5F5]">
                    {overview.marketData.isLive
                      ? `Live (${overview.marketData.liveTickerCount}/${overview.marketData.totalTickerCount}) · 10s sync`
                      : "Reference Feed · 10s sync"}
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

        {/* TAB 2: USERS & WALLETS */}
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
                      <th className="px-4 py-3">Wallet Network</th>
                      <th className="px-4 py-3 text-right">Settled USD</th>
                      <th className="px-4 py-3 text-right">Settled ADA</th>
                      <th className="px-4 py-3 text-right">Holdings Value</th>
                      <th className="px-4 py-3 text-right">Activity</th>
                      <th className="px-4 py-3 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#8C6A22]/20">
                    {users.map((u) => {
                      const expanded = expandedUserId === u.id;
                      return (
                        <Fragment key={u.id}>
                          <tr className="hover:bg-[#111111]/70 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#F5F5F5]">
                                {u.name}
                              </div>
                              <div className="text-[#A7A7A7]">
                                @{u.username} · {u.email}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#E8CD82]">
                              {u.primaryActivity} ·{" "}
                              {(u.connectedWalletNetwork ?? u.defaultNetwork).toUpperCase()}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F5F5F5]">
                              ${u.settledCashUsd.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[#E8CD82]">
                              {u.settledBalanceAda.toFixed(2)} ADA
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[#D4AF37]">
                              ${u.holdingsValueUsd.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right text-[#A7A7A7]">
                              {u.transactionsCount} tx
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
                            <tr className="bg-[#111111]">
                              <td colSpan={7} className="px-5 py-4 space-y-2.5">
                                <div className="flex flex-wrap gap-6 text-xs">
                                  <div>
                                    Joined:{" "}
                                    <span className="text-[#F5F5F5]">
                                      {new Date(u.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <div>
                                    Connected Wallet:{" "}
                                    <span className="font-mono text-[#E8CD82]">
                                      {u.connectedWalletAddress
                                        ? `${u.connectedWalletAddress.slice(0, 18)}…${u.connectedWalletAddress.slice(-10)}`
                                        : "Not connected"}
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
                                    Flagged Links Checked:{" "}
                                    <span className="text-red-400">
                                      {u.suspiciousChecksCount}
                                    </span>
                                  </div>
                                </div>
                                {u.holdings.length > 0 && (
                                  <div className="pt-1">
                                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#A7A7A7] mb-1.5">
                                      User Holdings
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
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MARKET QUOTES & API */}
        {tab === "markets" && overview && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#8C6A22]/55 bg-[#171717] p-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[#D4AF37]">
                  <Activity className="h-4 w-4" />
                  <h2 className="text-sm font-semibold text-[#F5F5F5]">
                    Live Stock Market Quotes &amp; Brokerage Execution Diagnostics
                  </h2>
                </div>
                <p className="text-xs text-[#A7A7A7]">
                  Source: <span className="text-[#E8CD82]">{overview.marketData.source}</span> ·
                  Updated {new Date(overview.marketData.asOf).toLocaleTimeString()} · Client
                  portfolio &amp; ROI% refresh every 10 seconds.
                </p>
              </div>
              <button
                type="button"
                disabled={refreshingQuotes}
                onClick={() => void handleRefreshQuotes()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#080808] hover:bg-[#E8CD82] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingQuotes ? "animate-spin" : ""}`}
                />
                {refreshingQuotes ? "Syncing Quotes…" : "Refresh Live Quotes"}
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">ADA / USD Conversion Rate</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#D4AF37]">
                  ${overview.marketData.adaUsdPrice.toFixed(4)}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  24h change: {overview.marketData.adaChangePct24h >= 0 ? "+" : ""}
                  {overview.marketData.adaChangePct24h.toFixed(2)}%
                </div>
              </div>
              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">Live Quote Coverage</div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F5F5F5]">
                  {overview.marketData.liveTickerCount} / {overview.marketData.totalTickerCount}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.marketData.isLive
                    ? "Real-time provider feed active"
                    : "Fallback reference feed"}
                </div>
              </div>
              <div className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5">
                <div className="text-xs text-[#A7A7A7]">Order Routing Adapter</div>
                <div className="mt-2 text-base font-bold text-[#F5F5F5]">
                  {overview.platformConfig.liveBrokerageConfigured
                    ? "Live Brokerage API"
                    : "Wallet-Backed Order Ledger"}
                </div>
                <div className="mt-1 text-xs text-[#A7A7A7]">
                  {overview.platformConfig.geminiConfigured
                    ? "AI Analyst: Gemini configured"
                    : "AI Analyst: Awaiting GEMINI_API_KEY"}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#8C6A22]/45 bg-[#171717]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#8C6A22]/30 bg-[#111111] text-[#A7A7A7]">
                  <tr>
                    <th className="px-4 py-3">Ticker</th>
                    <th className="px-4 py-3">Provider Symbol</th>
                    <th className="px-4 py-3 text-right">Price (USD)</th>
                    <th className="px-4 py-3 text-right">24h Move</th>
                    <th className="px-4 py-3">Feed Source</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#8C6A22]/20">
                  {overview.marketData.quotes.map((q) => (
                    <tr key={q.ticker} className="hover:bg-[#111111]/60">
                      <td className="px-4 py-3 font-mono font-bold text-[#E8CD82]">
                        {q.ticker}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#A7A7A7]">
                        {q.symbol}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#F5F5F5]">
                        ${q.priceUsd < 5 ? q.priceUsd.toFixed(4) : q.priceUsd.toFixed(2)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${
                          q.changePct24h >= 0 ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {q.changePct24h >= 0 ? "+" : ""}
                        {q.changePct24h.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-[#A7A7A7]">{q.source}</td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`font-semibold ${
                            q.isLive ? "text-emerald-400" : "text-[#E8CD82]"
                          }`}
                        >
                          {q.isLive ? "Live" : "Reference"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: RESEARCH & VERIFICATION (CONSOLIDATED ADMIN OPERATIONS) */}
        {tab === "research" && overview && (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Admin Publish Research & Generate SHA-256 Digest */}
              <form
                onSubmit={handlePublishReport}
                className="rounded-xl border border-[#8C6A22]/55 bg-[#171717] p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#D4AF37]">
                  <FileText className="h-4 w-4" />
                  <h2 className="text-sm font-semibold text-[#F5F5F5]">
                    Publish &amp; Fingerprint Research Note (Admin)
                  </h2>
                </div>
                <p className="text-xs text-[#A7A7A7]">
                  Research publishing and on-chain SHA-256 registry anchoring are managed
                  here by Operations rather than user marketplaces.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-[#A7A7A7] mb-1">
                      Company Ticker
                    </label>
                    <select
                      value={repTicker}
                      onChange={(e) => setRepTicker(e.target.value)}
                      className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                    >
                      {(companies.length > 0
                        ? companies.map((c) => ({ ticker: c.ticker, label: `${c.ticker} — ${c.name}` }))
                        : [
                            { ticker: "AAPL", label: "AAPL — Apple Inc." },
                            { ticker: "MSFT", label: "MSFT — Microsoft Corp." },
                            { ticker: "NVDA", label: "NVDA — NVIDIA Corp." },
                            { ticker: "GOOGL", label: "GOOGL — Alphabet Inc." },
                            { ticker: "COIN", label: "COIN — Coinbase Global Inc." },
                            { ticker: "BLK", label: "BLK — BlackRock Inc." },
                            { ticker: "ASML", label: "ASML — ASML Holding N.V." },
                            { ticker: "ARM", label: "ARM — Arm Holdings plc" },
                          ]
                      ).map((opt) => (
                        <option key={opt.ticker} value={opt.ticker}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7A7A7] mb-1">
                      Category
                    </label>
                    <select
                      value={repCategory}
                      onChange={(e) => setRepCategory(e.target.value as ResearchCategory)}
                      className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                    >
                      {RESEARCH_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    Research Title
                  </label>
                  <input
                    type="text"
                    required
                    value={repTitle}
                    onChange={(e) => setRepTitle(e.target.value)}
                    placeholder="e.g., Q4 Cloud Infrastructure Margin Assessment"
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs text-[#A7A7A7] mb-1">Rating</label>
                    <select
                      value={repRating}
                      onChange={(e) =>
                        setRepRating(
                          e.target.value as "Outperform" | "Neutral" | "Underperform",
                        )
                      }
                      className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                    >
                      <option value="Outperform">Outperform</option>
                      <option value="Neutral">Neutral</option>
                      <option value="Underperform">Underperform</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7A7A7] mb-1">
                      Target Price ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={repTargetPrice}
                      onChange={(e) => setRepTargetPrice(e.target.value)}
                      placeholder="Auto"
                      className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs font-mono text-[#F5F5F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A7A7A7] mb-1">
                      Coverage Period
                    </label>
                    <input
                      type="text"
                      value={repCoveragePeriod}
                      onChange={(e) => setRepCoveragePeriod(e.target.value)}
                      placeholder="FY 2025 / Q4"
                      className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    Executive Summary
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={repExecutiveSummary}
                    onChange={(e) => setRepExecutiveSummary(e.target.value)}
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    Valuation &amp; Risk Thesis
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={repValuationThesis}
                    onChange={(e) => setRepValuationThesis(e.target.value)}
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    Optional Attachment (.txt, .md, .csv, .json, .pdf)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#E8CD82] hover:border-[#D4AF37]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {repAttachment ? repAttachment.name : "Attach supporting research file"}
                    </span>
                    <input
                      type="file"
                      accept=".txt,.md,.csv,.json,.pdf"
                      className="hidden"
                      onChange={(e) => handleReportFileSelect(e.target.files?.[0])}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={publishingReport}
                  className="w-full rounded-md bg-[#D4AF37] py-2.5 text-xs font-semibold text-[#080808] hover:bg-[#E8CD82] disabled:opacity-50"
                >
                  {publishingReport
                    ? "Generating SHA-256 Digest…"
                    : "Publish Report & Compute SHA-256"}
                </button>
              </form>

              {/* Independent SHA-256 Verification Tool */}
              <form
                onSubmit={handleRunVerify}
                className="rounded-xl border border-[#8C6A22]/55 bg-[#171717] p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#D4AF37]">
                  <ShieldCheck className="h-4 w-4" />
                  <h2 className="text-sm font-semibold text-[#F5F5F5]">
                    SHA-256 Document Registry &amp; Verification Centre
                  </h2>
                </div>
                <p className="text-xs text-[#A7A7A7]">
                  Verify any published research dossier against its canonical SHA-256 digest
                  and Cardano anchor status.
                </p>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setVerifyMode("report")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                      verifyMode === "report"
                        ? "bg-[#D4AF37] text-[#080808]"
                        : "border border-[#8C6A22]/40 bg-[#111111] text-[#A7A7A7]"
                    }`}
                  >
                    Verify By Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyMode("payload")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                      verifyMode === "payload"
                        ? "bg-[#D4AF37] text-[#080808]"
                        : "border border-[#8C6A22]/40 bg-[#111111] text-[#A7A7A7]"
                    }`}
                  >
                    Verify Raw Payload
                  </button>
                </div>

                {verifyMode === "report" ? (
                  <div>
                    <label className="block text-xs text-[#A7A7A7] mb-1">
                      Select Research Dossier
                    </label>
                    <select
                      value={verifyReportId}
                      onChange={(e) => setVerifyReportId(e.target.value)}
                      className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-xs text-[#F5F5F5]"
                    >
                      {overview.reports.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.ticker} — {r.title} ({r.commitmentStatus})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-[#A7A7A7] mb-1">
                        Canonical JSON / Document Payload
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={verifyRawPayload}
                        onChange={(e) => setVerifyRawPayload(e.target.value)}
                        className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 font-mono text-xs text-[#F5F5F5]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#A7A7A7] mb-1">
                        Expected SHA-256 Hex
                      </label>
                      <input
                        type="text"
                        required
                        value={verifyExpectedHex}
                        onChange={(e) => setVerifyExpectedHex(e.target.value)}
                        placeholder="64-character hex digest"
                        className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 font-mono text-xs text-[#F5F5F5]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifyingHash}
                  className="rounded-md border border-[#D4AF37] bg-[#111111] px-4 py-2 text-xs font-semibold text-[#E8CD82] hover:bg-[#080808] disabled:opacity-50"
                >
                  {verifyingHash ? "Computing SHA-256…" : "Run Cryptographic Check"}
                </button>

                {verifyResult && (
                  <div
                    className={`rounded-lg border p-4 text-xs space-y-1.5 ${
                      verifyResult.verified
                        ? "border-emerald-700 bg-emerald-950/30 text-emerald-200"
                        : "border-red-800 bg-red-950/30 text-red-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      {verifyResult.verified ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span>SHA-256 Integrity Verified</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-red-400" />
                          <span>Hash Mismatch</span>
                        </>
                      )}
                    </div>
                    <div className="font-mono text-[11px] break-all">
                      Computed: {verifyResult.computedSha256Hex}
                    </div>
                    {verifyResult.committedSha256Hex && (
                      <div className="font-mono text-[11px] break-all">
                        Committed: {verifyResult.committedSha256Hex}
                      </div>
                    )}
                    {verifyResult.commitmentStatus && (
                      <div>
                        Registry Status: {verifyResult.commitmentStatus}
                        {verifyResult.cardanoTxHash
                          ? ` · Tx ${verifyResult.cardanoTxHash.slice(0, 16)}…`
                          : ""}
                      </div>
                    )}
                  </div>
                )}
              </form>
            </div>

            {/* Published Reports & Cardano Anchoring Controls */}
            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Research Commitments &amp; Cardano Anchoring ({overview.reports.length})
              </h2>
              <div className="divide-y divide-[#8C6A22]/20">
                {overview.reports.map((rep) => (
                  <div key={rep.id} className="py-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-[#F5F5F5]">
                          {rep.ticker} — {rep.title}
                        </div>
                        <div className="text-xs text-[#A7A7A7]">
                          {rep.category} · {rep.rating} · Author: {rep.authorName} ·{" "}
                          {new Date(rep.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold ${
                          rep.commitmentStatus === "Anchored"
                            ? "text-emerald-400"
                            : rep.commitmentStatus === "Revoked"
                              ? "text-red-400"
                              : "text-[#E8CD82]"
                        }`}
                      >
                        {rep.commitmentStatus}
                      </span>
                    </div>

                    <div className="font-mono text-[11px] text-[#A7A7A7] break-all">
                      SHA-256: <span className="text-[#E8CD82]">{rep.sha256Hex}</span>
                      {rep.cardanoTxHash && (
                        <> · TxHash: {rep.cardanoTxHash}</>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={anchorTxInputs[rep.id] ?? ""}
                        onChange={(e) =>
                          setAnchorTxInputs((prev) => ({
                            ...prev,
                            [rep.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional 64-char Cardano txHash to confirm anchor"
                        className="min-w-[260px] flex-1 rounded-md border border-[#8C6A22]/40 bg-[#111111] px-3 py-1.5 font-mono text-xs text-[#F5F5F5]"
                      />
                      <button
                        type="button"
                        disabled={reportBusyId === rep.id}
                        onClick={() => void handleAnchorReport(rep.id)}
                        className="rounded-md bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#080808] hover:bg-[#E8CD82] disabled:opacity-50"
                      >
                        Anchor Commitment
                      </button>
                      {rep.commitmentStatus !== "Revoked" && (
                        <button
                          type="button"
                          disabled={reportBusyId === rep.id}
                          onClick={() => void handleRevokeReport(rep.id)}
                          className="rounded-md border border-red-800 bg-red-950/50 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-900/50 disabled:opacity-50"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Submitted Link Verification Checks */}
            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D4AF37]" />
                <h2 className="text-sm font-semibold text-[#F5F5F5]">
                  Submitted Link Verification Audit Log
                </h2>
              </div>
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
                      <span className="text-[11px] font-medium text-[#E8CD82]">
                        {chk.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 5: INVESTMENTS & LEDGER */}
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
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#A7A7A7]">
                            {a.holderCount}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#F5F5F5]">
                            {a.totalQuantity.toFixed(4)}
                          </td>
                          <td className="py-2.5 pl-4 text-right font-mono tabular-nums font-semibold text-[#D4AF37]">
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
                  No investment or wallet transactions yet.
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
                        · {tx.ticker ?? tx.executionMode} ·{" "}
                        <span className="text-[#A7A7A7]">{tx.notes}</span>
                      </div>
                      <div className="font-mono tabular-nums text-[#F5F5F5]">
                        ${tx.grossAmountUsd.toFixed(2)} · {tx.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Wallet Withdrawal Ledger
              </h2>
              {overview.recentWithdrawals.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">
                  No wallet withdrawals requested yet.
                </p>
              ) : (
                <div className="divide-y divide-[#8C6A22]/20 text-xs">
                  {overview.recentWithdrawals.map((wd) => (
                    <div
                      key={wd.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#E8CD82]">
                          {wd.destinationNetwork.toUpperCase()}
                        </span>{" "}
                        · {wd.destinationAddress.slice(0, 18)}…{wd.destinationAddress.slice(-8)}
                      </div>
                      <div className="font-mono tabular-nums text-[#F5F5F5]">
                        ${wd.netPayoutUsd.toFixed(2)} ({wd.amountAda.toFixed(2)} ADA) ·{" "}
                        {wd.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Cardano Commitment &amp; Script Activity
              </h2>
              {overview.ledgerTransactions.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">
                  No Cardano commitment transactions recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[#8C6A22]/20 text-xs">
                  {overview.ledgerTransactions.map((ltx) => (
                    <div
                      key={ltx.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#E8CD82]">
                          {ltx.kind}
                        </span>{" "}
                        · <span className="text-[#A7A7A7]">{ltx.summary}</span>
                      </div>
                      <div className="font-mono text-[#F5F5F5]">
                        {ltx.network.toUpperCase()} · {ltx.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: NETWORK & PLATFORM SETTINGS */}
        {tab === "platform" && overview && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-xl border border-[#8C6A22]/55 bg-[#171717] p-6 space-y-5"
            >
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <ShieldCheck className="h-4 w-4" />
                <h2 className="text-base font-semibold text-[#F5F5F5]">
                  Platform Cardano Network Switcher (Admin Only)
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[#A7A7A7]">
                Only the Admin account (<span className="font-mono text-[#E8CD82]">INADMIN</span>)
                can switch the platform execution network between Cardano Preprod, Cardano
                Mainnet, and Yaci DevKit. Connected user wallets must match the active
                platform network before funding, buying, or withdrawing.
              </p>

              <div className="grid gap-3 md:grid-cols-3">
                {(
                  [
                    {
                      id: "preprod",
                      title: "Cardano Preprod (Demeter)",
                      desc: "Preprod testnet tokens and contracts via Demeter endpoints.",
                    },
                    {
                      id: "mainnet",
                      title: "Cardano Mainnet",
                      desc: "Live Mainnet wallet connections, purchases, and withdrawals.",
                    },
                    {
                      id: "devnet",
                      title: "Yaci DevKit (Local Devnet)",
                      desc: "Local node and indexer environment for development.",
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
                Cardano Infrastructure &amp; Server Secrets Status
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

            {/* Update Admin Login & Password */}
            <form
              onSubmit={handleRotatePassword}
              className="rounded-xl border border-[#8C6A22]/45 bg-[#171717] p-6 space-y-4"
            >
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Update Admin Login &amp; Password
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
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
                    New Admin Login (optional)
                  </label>
                  <input
                    type="text"
                    minLength={3}
                    maxLength={32}
                    value={newAdminId}
                    onChange={(e) => setNewAdminId(e.target.value)}
                    placeholder={setupState?.adminIdentifier ?? "INADMIN"}
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 font-mono text-sm text-[#F5F5F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    New Admin Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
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
                {rotatingPw ? "Updating…" : "Update Admin Credentials"}
              </button>
            </form>

            {/* Reset Admin Portal to First-Run Setup */}
            <form
              onSubmit={handleResetPortal}
              className="rounded-xl border border-red-900/50 bg-[#171717] p-6 space-y-4"
            >
              <h2 className="text-sm font-semibold text-[#F5F5F5]">
                Reset Admin Portal Credentials
              </h2>
              <p className="text-xs text-[#A7A7A7]">
                Clears stored admin login credentials and returns the portal to
                the setup form so you can enter new details.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[240px] flex-1">
                  <label className="block text-xs text-[#A7A7A7] mb-1">
                    Confirm Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={resetConfirmPw}
                    onChange={(e) => setResetConfirmPw(e.target.value)}
                    className="w-full rounded-md border border-[#8C6A22]/50 bg-[#111111] px-3 py-2 text-sm text-[#F5F5F5]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={resettingPortal}
                  className="rounded-md border border-red-800/70 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-950/70 disabled:opacity-50"
                >
                  {resettingPortal ? "Resetting…" : "Reset Admin Portal"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
