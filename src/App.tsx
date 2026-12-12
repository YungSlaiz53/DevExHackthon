import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import { WorkspaceShell } from "./components/Shell";
import { AdminPortalPage } from "./pages/AdminPortalPage";
import { AiAssistantPage } from "./pages/AiAssistantPage";
import { AssetDetailPage } from "./pages/AssetDetailPage";
import { AuthPage } from "./pages/AuthPage";
import { CompanyResearchPage } from "./pages/CompanyResearchPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscoveryPage } from "./pages/DiscoveryPage";
import { InvestmentsDiscoveryPage } from "./pages/InvestmentsDiscoveryPage";
import { LandingPage } from "./pages/LandingPage";
import { MarketplacePage } from "./pages/MarketplacePage";
import { MyInvestmentsPage } from "./pages/MyInvestmentsPage";
import { MyReportsPage } from "./pages/MyReportsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ProviderPage } from "./pages/ProviderPage";
import { ReportViewerPage } from "./pages/ReportViewerPage";
import { SavedCompaniesPage } from "./pages/SavedCompaniesPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { VerificationCentrePage } from "./pages/VerificationCentrePage";
import { VerifyInvestmentPage } from "./pages/VerifyInvestmentPage";
import { WalletPage } from "./pages/WalletPage";
import type {
  CardanoInfraStatus,
  CardanoNetworkId,
  Company,
  EscrowOrder,
  InvestmentAsset,
  LedgerTx,
  MarketplaceListing,
  PageId,
  PortfolioOverviewPayload,
  ResearchReport,
  UserAccount,
  UserNotification,
  WalletConnection,
} from "./types";

const AUTH_REQUIRED_PAGES: PageId[] = [
  "dashboard",
  "portfolio",
  "assistant",
  "transactions",
  "settings",
  "saved",
  "notifications",
];

function checkIsAdminUrl(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.pathname === "/admin" ||
    window.location.pathname.startsWith("/admin/") ||
    window.location.hash.startsWith("#/admin")
  );
}

export function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminUrl);
  const [page, setPage] = useState<PageId>("landing");
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("investiq_theme");
      return saved === "light" ? "light" : "dark";
    }
    return "dark";
  });
  const [user, setUser] = useState<UserAccount | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletConnection | null>(null);
  const [activeNetwork, setActiveNetwork] =
    useState<CardanoNetworkId>("preprod");

  const [companies, setCompanies] = useState<Company[]>([]);
  const [investmentAssets, setInvestmentAssets] = useState<InvestmentAsset[]>(
    [],
  );
  const [portfolio, setPortfolio] = useState<PortfolioOverviewPayload | null>(
    null,
  );
  const [reports, setReports] = useState<ResearchReport[]>([]);
  const [recentReportIds, setRecentReportIds] = useState<string[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [orders, setOrders] = useState<EscrowOrder[]>([]);
  const [providerOrders, setProviderOrders] = useState<EscrowOrder[]>([]);
  const [transactions, setTransactions] = useState<LedgerTx[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [watchlistTickers, setWatchlistTickers] = useState<string[]>([]);
  const [cardanoStatus, setCardanoStatus] = useState<CardanoInfraStatus | null>(
    null,
  );

  const [selectedTicker, setSelectedTicker] = useState<string>("AAPL");
  const [selectedAssetTicker, setSelectedAssetTicker] =
    useState<string>("AAPL");
  const [selectedReportId, setSelectedReportId] = useState<string>("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    if (typeof window !== "undefined") {
      localStorage.setItem("investiq_theme", theme);
    }
  }, [theme]);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(checkIsAdminUrl());
    window.addEventListener("popstate", syncRoute);
    window.addEventListener("hashchange", syncRoute);
    return () => {
      window.removeEventListener("popstate", syncRoute);
      window.removeEventListener("hashchange", syncRoute);
    };
  }, []);

  const toggleTheme = () =>
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const loadCardanoStatus = useCallback(async (network?: CardanoNetworkId) => {
    try {
      const qs = network ? `?network=${network}` : "";
      const cardRes = await apiRequest<CardanoInfraStatus>(
        `/api/cardano/status${qs}`,
      );
      setCardanoStatus(cardRes);
      setActiveNetwork(cardRes.network);
    } catch {
      // Status query fallback handled gracefully
    }
  }, []);

  const loadPublicData = useCallback(async (authToken?: string | null) => {
    try {
      const [compRes, assetRes, repRes, listRes, cardRes] = await Promise.all([
        apiRequest<{ companies: Company[] }>("/api/companies"),
        apiRequest<{ assets: InvestmentAsset[] }>("/api/investments/catalogue"),
        apiRequest<{ reports: ResearchReport[] }>("/api/reports"),
        apiRequest<{ listings: MarketplaceListing[] }>(
          "/api/marketplace/listings",
          authToken ? { token: authToken } : undefined,
        ),
        apiRequest<CardanoInfraStatus>("/api/cardano/status"),
      ]);
      setCompanies(compRes.companies);
      setInvestmentAssets(assetRes.assets);
      setReports(repRes.reports);
      if (repRes.reports[0]) {
        setSelectedReportId((prev) => prev || repRes.reports[0].id);
      }
      setListings(listRes.listings);
      setCardanoStatus(cardRes);
      setActiveNetwork(cardRes.network);
    } catch {
      // Initial load errors surface on interaction
    }
  }, []);

  const loadPrivateData = useCallback(async (authToken: string) => {
    try {
      const [
        portRes,
        wlRes,
        ordRes,
        provRes,
        txRes,
        ntfRes,
        recRes,
        listRes,
      ] = await Promise.all([
        apiRequest<PortfolioOverviewPayload>("/api/investments/portfolio", {
          token: authToken,
        }),
        apiRequest<{ tickers: string[] }>("/api/watchlist", {
          token: authToken,
        }),
        apiRequest<{ orders: EscrowOrder[] }>("/api/marketplace/orders", {
          token: authToken,
        }),
        apiRequest<{ orders: EscrowOrder[] }>(
          "/api/marketplace/provider/orders",
          { token: authToken },
        ),
        apiRequest<{ transactions: LedgerTx[] }>("/api/transactions", {
          token: authToken,
        }),
        apiRequest<{ notifications: UserNotification[] }>(
          "/api/notifications",
          { token: authToken },
        ),
        apiRequest<{ reportIds: string[] }>("/api/recent-reports", {
          token: authToken,
        }),
        apiRequest<{ listings: MarketplaceListing[] }>(
          "/api/marketplace/listings",
          { token: authToken },
        ),
      ]);
      setPortfolio(portRes);
      setWatchlistTickers(wlRes.tickers);
      setOrders(ordRes.orders);
      setProviderOrders(provRes.orders);
      setTransactions(txRes.transactions);
      setNotifications(ntfRes.notifications);
      setRecentReportIds(recRes.reportIds);
      setListings(listRes.listings);
    } catch {
      // Auth token expired or invalid
    }
  }, []);

  useEffect(() => {
    void loadPublicData(token);
  }, [loadPublicData]);

  const handlePlatformNetworkSynced = useCallback(
    (nextNetwork: CardanoNetworkId) => {
      setActiveNetwork(nextNetwork);
      void loadCardanoStatus(nextNetwork);
      setWallet((prev) => {
        if (!prev) return null;
        if (nextNetwork === "mainnet" && prev.networkId === 0) return null;
        if (nextNetwork !== "mainnet" && prev.networkId === 1) return null;
        return prev;
      });
    },
    [loadCardanoStatus],
  );

  const navigate = (nextPage: PageId) => {
    if (AUTH_REQUIRED_PAGES.includes(nextPage) && (!user || !token)) {
      setPage("auth");
      return;
    }
    setPage(nextPage);
  };

  const handleAuthenticated = (nextUser: UserAccount, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    void loadPrivateData(nextToken);
    setPage("dashboard");
  };

  const handleSignOut = () => {
    setUser(null);
    setToken(null);
    setPortfolio(null);
    setWatchlistTickers([]);
    setOrders([]);
    setProviderOrders([]);
    setTransactions([]);
    setNotifications([]);
    setRecentReportIds([]);
    setPage("landing");
  };

  const handleToggleWatchlist = async (ticker: string) => {
    if (!token) {
      setPage("auth");
      return;
    }
    try {
      const res = await apiRequest<{ tickers: string[] }>(
        `/api/watchlist/${ticker}`,
        { method: "POST", token },
      );
      setWatchlistTickers(res.tickers);
    } catch {
      // Handled silently or via auth redirect above
    }
  };

  const handleSelectCompany = (ticker: string) => {
    setSelectedTicker(ticker);
    setPage("research");
  };

  const handleSelectAsset = (ticker: string) => {
    setSelectedAssetTicker(ticker);
    setPage("asset-detail");
  };

  const handleSelectReport = (id: string) => {
    setSelectedReportId(id);
    setRecentReportIds((prev) => [id, ...prev.filter((r) => r !== id)].slice(0, 8));
    setPage("report");
  };

  const refreshPrivate = () => {
    if (token) void loadPrivateData(token);
  };

  if (isAdminRoute) {
    return (
      <AdminPortalPage
        onExitAdmin={() => {
          if (typeof window !== "undefined") {
            window.history.pushState(null, "", "/");
          }
          setIsAdminRoute(false);
          setPage("landing");
        }}
        onPlatformNetworkSynced={handlePlatformNetworkSynced}
      />
    );
  }

  if (page === "landing") {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        isAuthenticated={Boolean(user)}
      />
    );
  }

  if (page === "auth") {
    return (
      <AuthPage
        onAuthSuccess={handleAuthenticated}
        onNavigate={navigate}
      />
    );
  }

  const activeCompany =
    companies.find((c) => c.ticker === selectedTicker) ?? companies[0];
  const activeAsset =
    investmentAssets.find((a) => a.ticker === selectedAssetTicker) ??
    investmentAssets[0];
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <WorkspaceShell
      activePage={page}
      onNavigate={navigate}
      user={user}
      wallet={wallet}
      network={activeNetwork}
      theme={theme}
      onToggleTheme={toggleTheme}
      unreadNotifications={unreadNotifications}
      onSignOut={handleSignOut}
    >
      {page === "dashboard" && user && (
        <DashboardPage
          user={user}
          companies={companies}
          watchlistTickers={watchlistTickers}
          reports={reports}
          recentReportIds={recentReportIds}
          listings={listings}
          orders={orders}
          transactions={transactions}
          notifications={notifications}
          portfolio={portfolio}
          wallet={wallet}
          activeNetwork={activeNetwork}
          onSelectCompany={handleSelectCompany}
          onSelectReport={handleSelectReport}
          onNavigate={navigate}
        />
      )}

      {page === "investments" && (
        <InvestmentsDiscoveryPage
          assets={investmentAssets}
          onSelectAsset={handleSelectAsset}
          onNavigate={navigate}
        />
      )}

      {page === "asset-detail" && activeAsset && (
        <AssetDetailPage
          asset={activeAsset}
          hasCompanyProfile={companies.some(
            (c) => c.ticker === activeAsset.ticker,
          )}
          portfolio={portfolio}
          token={token}
          onPortfolioUpdated={setPortfolio}
          onOpenCompanyResearch={(ticker) => {
            setSelectedTicker(ticker);
            navigate("research");
          }}
          onOpenAiAnalyst={(ticker) => {
            setSelectedTicker(ticker);
            navigate("assistant");
          }}
          onNavigate={navigate}
        />
      )}

      {page === "portfolio" && (
        <MyInvestmentsPage
          portfolio={portfolio}
          token={token}
          onPortfolioUpdated={setPortfolio}
          onSelectAsset={handleSelectAsset}
          onNavigate={navigate}
        />
      )}

      {page === "discover" && (
        <DiscoveryPage
          companies={companies}
          watchlistTickers={watchlistTickers}
          onSelectCompany={handleSelectCompany}
          onToggleWatchlist={handleToggleWatchlist}
        />
      )}

      {page === "saved" && (
        <SavedCompaniesPage
          companies={companies}
          watchlistTickers={watchlistTickers}
          onToggleWatchlist={handleToggleWatchlist}
          onSelectCompany={handleSelectCompany}
          onNavigate={navigate}
        />
      )}

      {page === "research" && activeCompany && (
        <CompanyResearchPage
          company={activeCompany}
          reports={reports.filter((r) => r.ticker === activeCompany.ticker)}
          isSaved={watchlistTickers.includes(activeCompany.ticker)}
          token={token}
          onToggleWatchlist={handleToggleWatchlist}
          onReportCreated={(rep) => {
            setReports((prev) => [rep, ...prev]);
            setSelectedReportId(rep.id);
            refreshPrivate();
          }}
          onSelectReport={handleSelectReport}
          onOpenAssistant={(ticker) => {
            setSelectedTicker(ticker);
            navigate("assistant");
          }}
          onNavigate={navigate}
        />
      )}

      {page === "assistant" && (
        <AiAssistantPage
          companies={companies}
          assets={investmentAssets}
          hasPortfolio={Boolean(portfolio)}
          initialTicker={selectedTicker}
          token={token}
          onReportCreated={(rep) => {
            setReports((prev) => [rep, ...prev]);
            setSelectedReportId(rep.id);
            refreshPrivate();
          }}
          onSelectReport={handleSelectReport}
          onNavigate={navigate}
        />
      )}

      {page === "my-reports" && (
        <MyReportsPage
          user={user}
          reports={reports}
          recentReportIds={recentReportIds}
          orders={orders}
          onSelectReport={handleSelectReport}
          onNavigate={navigate}
        />
      )}

      {page === "report" && (
        <ReportViewerPage
          reports={reports}
          listings={listings}
          selectedReportId={selectedReportId}
          token={token}
          wallet={wallet}
          activeNetwork={activeNetwork}
          cardanoStatus={cardanoStatus}
          onSelectReport={setSelectedReportId}
          onReportUpdated={(updated) => {
            setReports((prev) =>
              prev.map((r) => (r.id === updated.id ? updated : r)),
            );
          }}
          onOrderCreated={refreshPrivate}
          onTransactionRecorded={refreshPrivate}
          onNavigate={navigate}
        />
      )}

      {page === "verify-investment" && (
        <VerifyInvestmentPage token={token} onNavigate={navigate} />
      )}

      {page === "verify" && (
        <VerificationCentrePage
          reports={reports}
          cardanoStatus={cardanoStatus}
          onSelectReport={handleSelectReport}
        />
      )}

      {page === "marketplace" && (
        <MarketplacePage
          listings={listings}
          orders={orders}
          token={token}
          wallet={wallet}
          activeNetwork={activeNetwork}
          cardanoStatus={cardanoStatus}
          onOrdersChanged={refreshPrivate}
          onSelectReport={handleSelectReport}
          onNavigate={navigate}
        />
      )}

      {page === "provider" && (
        <ProviderPage
          user={user}
          token={token}
          companies={companies}
          listings={listings}
          providerOrders={providerOrders}
          transactions={transactions}
          wallet={wallet}
          activeNetwork={activeNetwork}
          onListingCreated={(newListing, newReport) => {
            setListings((prev) => [newListing, ...prev]);
            setReports((prev) => [newReport, ...prev]);
            refreshPrivate();
          }}
          onListingToggled={(updated) => {
            setListings((prev) =>
              prev.map((l) => (l.id === updated.id ? updated : l)),
            );
          }}
          onOrderUpdated={refreshPrivate}
          onSelectReport={handleSelectReport}
          onNavigate={navigate}
        />
      )}

      {page === "wallet" && (
        <WalletPage
          wallet={wallet}
          network={activeNetwork}
          cardanoStatus={cardanoStatus}
          portfolio={portfolio}
          token={token}
          onPortfolioUpdated={setPortfolio}
          onConnect={setWallet}
          onDisconnect={() => setWallet(null)}
          onNavigate={navigate}
        />
      )}

      {page === "transactions" && (
        <TransactionsPage
          transactions={transactions}
          portfolio={portfolio}
          token={token}
          activeNetwork={activeNetwork}
        />
      )}

      {page === "notifications" && (
        <NotificationsPage
          notifications={notifications}
          token={token}
          onUpdated={refreshPrivate}
        />
      )}

      {page === "settings" && user && token && (
        <SettingsPage
          user={user}
          token={token}
          cardanoStatus={cardanoStatus}
          activeNetwork={activeNetwork}
          theme={theme}
          onToggleTheme={toggleTheme}
          onProfileUpdated={setUser}
        />
      )}
    </WorkspaceShell>
  );
}
export default App;
