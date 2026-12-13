import { useCallback, useEffect, useRef, useState } from "react";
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
import { MyInvestmentsPage } from "./pages/MyInvestmentsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ReportViewerPage } from "./pages/ReportViewerPage";
import { SavedCompaniesPage } from "./pages/SavedCompaniesPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { VerifyInvestmentPage } from "./pages/VerifyInvestmentPage";
import { WalletPage } from "./pages/WalletPage";
import type {
  CardanoInfraStatus,
  CardanoNetworkId,
  Company,
  InvestmentAsset,
  LedgerTx,
  MarketDataMeta,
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
  const [adaUsdPrice, setAdaUsdPrice] = useState<number>(0.45);
  const [marketMeta, setMarketMeta] = useState<MarketDataMeta | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioOverviewPayload | null>(
    null,
  );
  const [reports, setReports] = useState<ResearchReport[]>([]);
  const [recentReportIds, setRecentReportIds] = useState<string[]>([]);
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

  const brandClickRef = useRef<{ count: number; lastAt: number }>({
    count: 0,
    lastAt: 0,
  });

  const handleBrandClick = useCallback(
    (fallbackPage?: PageId) => {
      const now = Date.now();
      const nextCount =
        now - brandClickRef.current.lastAt <= 1500
          ? brandClickRef.current.count + 1
          : 1;
      brandClickRef.current = { count: nextCount, lastAt: now };

      if (nextCount >= 3) {
        brandClickRef.current = { count: 0, lastAt: 0 };
        if (typeof window !== "undefined") {
          window.history.pushState(null, "", "/admin");
        }
        setIsAdminRoute(true);
        return;
      }

      if (fallbackPage) {
        setPage(fallbackPage);
      }
    },
    [],
  );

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

  const loadPublicData = useCallback(async () => {
    try {
      const [compRes, assetRes, repRes, cardRes] = await Promise.all([
        apiRequest<{ companies: Company[] }>("/api/companies"),
        apiRequest<{
          assets: InvestmentAsset[];
          adaUsdPrice: number;
          platformNetwork: CardanoNetworkId;
          marketData: MarketDataMeta;
        }>("/api/investments/catalogue"),
        apiRequest<{ reports: ResearchReport[] }>("/api/reports"),
        apiRequest<CardanoInfraStatus>("/api/cardano/status"),
      ]);
      setCompanies(compRes.companies);
      setInvestmentAssets(assetRes.assets);
      setAdaUsdPrice(assetRes.adaUsdPrice);
      setMarketMeta(assetRes.marketData);
      setReports(repRes.reports);
      if (repRes.reports[0]) {
        setSelectedReportId((prev) => prev || repRes.reports[0].id);
      }
      setCardanoStatus(cardRes);
      setActiveNetwork(assetRes.platformNetwork || cardRes.network);
    } catch {
      // Initial load errors surface on interaction
    }
  }, []);

  const loadPrivateData = useCallback(async (authToken: string) => {
    try {
      const [portRes, wlRes, txRes, ntfRes, recRes] = await Promise.all([
        apiRequest<PortfolioOverviewPayload>("/api/investments/portfolio", {
          token: authToken,
        }),
        apiRequest<{ tickers: string[] }>("/api/watchlist", {
          token: authToken,
        }),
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
      ]);
      setPortfolio(portRes);
      setAdaUsdPrice(portRes.adaUsdPrice);
      setMarketMeta(portRes.marketData);
      setActiveNetwork(portRes.activePlatformNetwork);
      setWatchlistTickers(wlRes.tickers);
      setTransactions(txRes.transactions);
      setNotifications(ntfRes.notifications);
      setRecentReportIds(recRes.reportIds);
    } catch {
      // Auth token expired or invalid
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  // Synchronize live stock/ETF/bond quotes and live portfolio ROI% every 10 seconds
  useEffect(() => {
    if (isAdminRoute) return;
    const syncQuotes = async () => {
      try {
        const [catRes, compRes] = await Promise.all([
          apiRequest<{
            assets: InvestmentAsset[];
            adaUsdPrice: number;
            platformNetwork: CardanoNetworkId;
            marketData: MarketDataMeta;
          }>("/api/investments/catalogue"),
          apiRequest<{ companies: Company[] }>("/api/companies"),
        ]);
        setInvestmentAssets(catRes.assets);
        setCompanies(compRes.companies);
        setAdaUsdPrice(catRes.adaUsdPrice);
        setMarketMeta(catRes.marketData);
        setActiveNetwork(catRes.platformNetwork);

        if (token) {
          const portRes = await apiRequest<PortfolioOverviewPayload>(
            "/api/investments/portfolio",
            { token },
          );
          setPortfolio(portRes);
        }
      } catch {
        // Silent background refresh
      }
    };
    const intervalId = window.setInterval(() => {
      void syncQuotes();
    }, 10_000);
    return () => window.clearInterval(intervalId);
  }, [isAdminRoute, token]);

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
      if (token) {
        void loadPrivateData(token);
      }
    },
    [loadCardanoStatus, loadPrivateData, token],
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
        onBrandClick={() => handleBrandClick("landing")}
        isAuthenticated={Boolean(user)}
      />
    );
  }

  if (page === "auth") {
    return (
      <AuthPage
        onAuthSuccess={handleAuthenticated}
        onNavigate={navigate}
        onBrandClick={() => handleBrandClick("landing")}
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
      onBrandClick={() => handleBrandClick("landing")}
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
          transactions={transactions}
          notifications={notifications}
          portfolio={portfolio}
          wallet={wallet}
          activeNetwork={activeNetwork}
          adaUsdPrice={adaUsdPrice}
          onSelectCompany={handleSelectCompany}
          onSelectReport={handleSelectReport}
          onNavigate={navigate}
        />
      )}

      {page === "investments" && (
        <InvestmentsDiscoveryPage
          assets={investmentAssets}
          marketMeta={marketMeta}
          adaUsdPrice={adaUsdPrice}
          activeNetwork={activeNetwork}
          wallet={wallet}
          onSelectAsset={handleSelectAsset}
          onNavigate={navigate}
        />
      )}

      {page === "asset-detail" && activeAsset && (
        <AssetDetailPage
          key={activeAsset.ticker}
          asset={activeAsset}
          hasCompanyProfile={companies.some(
            (c) => c.ticker === activeAsset.ticker,
          )}
          portfolio={portfolio}
          wallet={wallet}
          activeNetwork={activeNetwork}
          adaUsdPrice={adaUsdPrice}
          marketMeta={marketMeta}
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
          wallet={wallet}
          activeNetwork={activeNetwork}
          adaUsdPrice={adaUsdPrice}
          marketMeta={marketMeta}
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
          key={activeCompany.ticker}
          company={activeCompany}
          reports={reports.filter((r) => r.ticker === activeCompany.ticker)}
          isSaved={watchlistTickers.includes(activeCompany.ticker)}
          onToggleWatchlist={handleToggleWatchlist}
          onSelectReport={handleSelectReport}
          onOpenAssistant={(ticker) => {
            setSelectedTicker(ticker);
            navigate("assistant");
          }}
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

      {page === "report" && (
        <ReportViewerPage
          reports={reports}
          selectedReportId={selectedReportId}
          cardanoStatus={cardanoStatus}
          onSelectReport={setSelectedReportId}
          onNavigate={navigate}
        />
      )}

      {page === "verify-investment" && (
        <VerifyInvestmentPage token={token} />
      )}

      {page === "wallet" && (
        <WalletPage
          wallet={wallet}
          network={activeNetwork}
          adaUsdPrice={adaUsdPrice}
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
