import { BarChart3, ShieldAlert, ShoppingBag, TrendingUp, Upload } from "lucide-react";
import type {
  CardanoNetworkId,
  Company,
  EscrowOrder,
  LedgerTx,
  MarketplaceListing,
  PageId,
  PortfolioOverviewPayload,
  ResearchReport,
  UserAccount,
  UserNotification,
  WalletConnection,
} from "../types";

function parseLovelaceHexToAda(hex?: string): string | null {
  if (!hex || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  try {
    const val = BigInt(`0x${hex}`);
    if (val <= 1_000_000_000_000_000n) {
      return `${(Number(val) / 1_000_000).toFixed(2)} ADA`;
    }
    return null;
  } catch {
    return null;
  }
}

export function DashboardPage({
  user,
  companies,
  watchlistTickers,
  reports,
  recentReportIds,
  listings,
  orders,
  transactions,
  notifications,
  portfolio,
  wallet,
  activeNetwork,
  onSelectCompany,
  onSelectReport,
  onNavigate,
}: {
  user: UserAccount;
  companies: Company[];
  watchlistTickers: string[];
  reports: ResearchReport[];
  recentReportIds: string[];
  listings: MarketplaceListing[];
  orders: EscrowOrder[];
  transactions: LedgerTx[];
  notifications: UserNotification[];
  portfolio: PortfolioOverviewPayload | null;
  wallet: WalletConnection | null;
  activeNetwork: CardanoNetworkId;
  onSelectCompany: (ticker: string) => void;
  onSelectReport: (id: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const savedCompanies = companies.filter((c) =>
    watchlistTickers.includes(c.ticker),
  );
  const recentlyViewed = recentReportIds
    .map((id) => reports.find((r) => r.id === id))
    .filter((r): r is ResearchReport => Boolean(r));
  const unreadCount = notifications.filter((n) => !n.read).length;
  const parsedBalance = parseLovelaceHexToAda(wallet?.lovelaceHex);

  const activityCards = [
    {
      id: "Analyse" as const,
      title: "Analyse Companies",
      description:
        "Look up public companies, understand financial disclosures, revenue, profit, debt, and ask the AI analyst in plain English.",
      cta: "Explore Companies",
      target: "discover" as PageId,
      icon: BarChart3,
    },
    {
      id: "Buy" as const,
      title: "Buy Research",
      description:
        "Browse independent research reports, review coverage details, and pay safely through Cardano escrow.",
      cta: "Browse Marketplace",
      target: "marketplace" as PageId,
      icon: ShoppingBag,
    },
    {
      id: "Provide" as const,
      title: "Provide Research",
      description:
        "Publish your own research reports, set an ADA price, submit delivery proof, and track your earnings.",
      cta: "Open Provider Desk",
      target: "provider" as PageId,
      icon: Upload,
    },
  ];

  const orderedActivityCards = [...activityCards].sort((a, b) =>
    a.id === user.primaryActivity ? -1 : b.id === user.primaryActivity ? 1 : 0,
  );

  const networkDisplay =
    activeNetwork === "mainnet"
      ? "MAINNET (Read-only)"
      : activeNetwork === "devnet"
        ? "YACI DEVKIT"
        : "PREPROD";

  return (
    <div className="space-y-8">
      {/* Welcome & Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-teal-700 dark:text-[#E8CD82]">
            Primary focus: {user.primaryActivity} · @{user.username}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Your investment portfolio, research workspace, link verifier, and
            marketplace escrows in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate("investments")}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] whitespace-nowrap"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Discover Investments
          </button>
          <button
            type="button"
            onClick={() => onNavigate("verify-investment")}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-white dark:bg-[#171717] px-4 py-2 text-xs font-medium text-slate-800 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#111111] whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Verify Link
          </button>
          <button
            type="button"
            onClick={() => onNavigate("assistant")}
            className="rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-white dark:bg-[#171717] px-4 py-2 text-xs font-medium text-slate-800 dark:text-[#F5F5F5] hover:bg-slate-50 dark:hover:bg-[#111111] whitespace-nowrap"
          >
            Ask AI Analyst
          </button>
        </div>
      </div>

      {/* Investment Portfolio Snapshot */}
      {portfolio && (
        <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#E8CD82]">
                My Investments Snapshot
              </div>
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                {portfolio.brokerageStatus.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("portfolio")}
              className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82]"
            >
              Open My Investments
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                Total Portfolio Value
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-[#F5F5F5]">
                ${portfolio.summary.totalInvestmentValueUsd.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                Available Settled Cash
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-[#D4AF37]">
                ${portfolio.summary.availableCashUsd.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                Unrealized P/L
              </div>
              <div
                className={`mt-1 font-mono text-xl font-bold ${
                  portfolio.summary.unrealizedProfitLossUsd >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {portfolio.summary.unrealizedProfitLossUsd >= 0 ? "+" : ""}$
                {portfolio.summary.unrealizedProfitLossUsd.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4">
              <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                Overall ROI
              </div>
              <div
                className={`mt-1 font-mono text-xl font-bold ${
                  portfolio.summary.overallRoiPct >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {portfolio.summary.overallRoiPct >= 0 ? "+" : ""}
                {portfolio.summary.overallRoiPct.toFixed(2)}%
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Three Main Activities */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
          Choose What You Want to Do
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {orderedActivityCards.map((card) => {
            const Icon = card.icon;
            const isPrimary = card.id === user.primaryActivity;
            return (
              <div
                key={card.id}
                className={`flex flex-col justify-between rounded-xl border p-6 space-y-5 ${
                  isPrimary
                    ? "border-teal-600/60 bg-teal-50/40 dark:border-[#D4AF37]/70 dark:bg-[#171717]"
                    : "border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-teal-700 dark:text-[#D4AF37]" />
                    {isPrimary && (
                      <span className="text-xs font-medium text-teal-700 dark:text-[#E8CD82]">
                        Your Primary Activity
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-[#F5F5F5]">
                    {card.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                    {card.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(card.target)}
                  className={`w-fit rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isPrimary
                      ? "bg-slate-900 dark:bg-[#D4AF37] text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82]"
                      : "border border-slate-300 dark:border-[#8C6A22]/55 bg-white dark:bg-[#111111] text-slate-800 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#080808]"
                  }`}
                >
                  {card.cta}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Account, Wallet & Network Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Wallet &amp; Balance
          </div>
          <div className="mt-2 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5] truncate">
            {wallet
              ? parsedBalance || wallet.providerName
              : "Not connected"}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7] truncate">
            {wallet
              ? `${wallet.address.slice(0, 14)}…`
              : "Link a wallet for marketplace escrow"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Cardano Network
          </div>
          <div className="mt-2 font-mono text-lg font-semibold text-slate-900 dark:text-[#D4AF37]">
            {networkDisplay}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7]">
            {activeNetwork === "preprod"
              ? "Test-network ADA (no real value)"
              : activeNetwork === "mainnet"
                ? "Read-only until configured"
                : "Local Yaci DevKit devnet"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Saved Companies
          </div>
          <div className="mt-2 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
            {savedCompanies.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("saved")}
            className="mt-1 text-xs font-medium text-teal-700 dark:text-[#E8CD82] hover:underline"
          >
            View saved companies
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Notifications
          </div>
          <div className="mt-2 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
            {unreadCount} unread
          </div>
          <button
            type="button"
            onClick={() => onNavigate("notifications")}
            className="mt-1 text-xs font-medium text-teal-700 dark:text-[#E8CD82] hover:underline"
          >
            Open inbox ({notifications.length} total)
          </button>
        </div>
      </div>

      {/* Saved Companies & Recommended Research */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Saved Companies
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("saved")}
              className="text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:underline"
            >
              Manage list
            </button>
          </div>
          {savedCompanies.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-sm text-slate-600 dark:text-[#A7A7A7]">
              You haven&apos;t saved any companies yet. Browse Company Discovery
              to follow Apple, Microsoft, NVIDIA, and more.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">24h</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/20">
                  {savedCompanies.slice(0, 5).map((c) => (
                    <tr
                      key={c.ticker}
                      className="hover:bg-slate-50 dark:hover:bg-[#111111]"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                          {c.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                          {c.ticker} · {c.sector}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                        ${c.priceUsd.toFixed(2)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums ${
                          c.changePct24h >= 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-red-700 dark:text-red-400"
                        }`}
                      >
                        {c.changePct24h >= 0 ? "+" : ""}
                        {c.changePct24h.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectCompany(c.ticker)}
                          className="text-xs font-medium text-teal-700 dark:text-[#D4AF37] hover:underline"
                        >
                          Open Analysis
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recently Viewed Reports + Research Recommendations */}
        <section className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
                Recently Viewed Reports
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("my-reports")}
                className="text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:underline"
              >
                All reports
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
              {(recentlyViewed.length > 0
                ? recentlyViewed
                : reports.slice(0, 3)
              )
                .slice(0, 3)
                .map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectReport(r.id)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-[#111111]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                        {r.ticker} · {r.category} · {r.commitmentStatus}
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-slate-900 dark:text-[#F5F5F5] truncate">
                        {r.title}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-teal-700 dark:text-[#D4AF37] shrink-0">
                      Read
                    </span>
                  </button>
                ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
                Recommended Marketplace Reports
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("marketplace")}
                className="text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:underline"
              >
                Marketplace
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
              {listings
                .filter((l) => l.published)
                .slice(0, 3)
                .map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onSelectReport(l.reportId)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-[#111111]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                        {l.companyName} · {l.providerName}
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-slate-900 dark:text-[#F5F5F5] truncate">
                        {l.title}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-[#D4AF37] shrink-0">
                      {l.priceAda} ADA
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("transactions")}
            className="text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:underline"
          >
            View all activity
          </button>
        </div>
        {transactions.length === 0 && orders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-sm text-slate-600 dark:text-[#A7A7A7]">
            No recent marketplace or verification actions yet. Try exploring a
            company, buying an asset, or publishing research.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
            {transactions.slice(0, 5).map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                    {new Date(tx.createdAt).toLocaleString()} ·{" "}
                    {tx.network.toUpperCase()} · {tx.status}
                  </div>
                  <div className="font-medium text-slate-900 dark:text-[#F5F5F5] truncate">
                    {tx.summary}
                  </div>
                </div>
                <div className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-[#D4AF37]">
                  {tx.amountAda > 0 ? `${tx.amountAda} ADA` : tx.kind}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
