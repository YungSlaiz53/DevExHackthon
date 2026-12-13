import { useMemo, useState } from "react";
import { RefreshCw, Search, Wallet as WalletIcon } from "lucide-react";
import type {
  CardanoNetworkId,
  InvestmentAsset,
  MarketDataMeta,
  PageId,
  WalletConnection,
} from "../types";
import { walletMatchesPlatformNetwork } from "../utils/cardanoWallet";

export function AssetMonogram({
  ticker,
  assetType,
}: {
  ticker: string;
  assetType: string;
}) {
  const short = ticker.replace(/[^A-Z0-9]/gi, "").slice(0, 4);
  const tone =
    assetType === "Bond / Fixed Income"
      ? "bg-emerald-950/80 text-emerald-300 border-emerald-700/50 dark:bg-[#111111] dark:text-emerald-400 dark:border-[#8C6A22]/50"
      : assetType === "ETF" || assetType === "Index Fund"
        ? "bg-amber-950/80 text-amber-200 border-amber-700/50 dark:bg-[#111111] dark:text-[#E8CD82] dark:border-[#8C6A22]/60"
        : "bg-slate-900 text-white border-slate-700 dark:bg-[#111111] dark:text-[#D4AF37] dark:border-[#8C6A22]/60";

  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-[11px] font-bold tracking-tight ${tone}`}
    >
      {short}
    </div>
  );
}

export function InvestmentsDiscoveryPage({
  assets,
  marketMeta,
  adaUsdPrice,
  activeNetwork,
  wallet,
  onSelectAsset,
  onNavigate,
}: {
  assets: InvestmentAsset[];
  marketMeta: MarketDataMeta | null;
  adaUsdPrice: number;
  activeNetwork: CardanoNetworkId;
  wallet: WalletConnection | null;
  onSelectAsset: (ticker: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [query, setQuery] = useState("");
  const [assetTypeFilter, setAssetTypeFilter] = useState("All");
  const [marketFilter, setMarketFilter] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("default");

  const walletReady = walletMatchesPlatformNetwork(wallet, activeNetwork);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = assets.filter((a) => {
      if (assetTypeFilter !== "All" && a.assetType !== assetTypeFilter) return false;
      if (marketFilter !== "All" && a.market !== marketFilter) return false;
      if (
        availabilityFilter === "Tradable" &&
        a.tradableStatus !== "WalletTradeAvailable"
      ) {
        return false;
      }
      if (
        availabilityFilter === "ResearchOnly" &&
        a.tradableStatus !== "ResearchOnly"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.ticker.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.sector.toLowerCase().includes(q) ||
        a.assetType.toLowerCase().includes(q)
      );
    });

    if (sortBy === "price_asc") {
      list = [...list].sort((a, b) => a.priceUsd - b.priceUsd);
    } else if (sortBy === "price_desc") {
      list = [...list].sort((a, b) => b.priceUsd - a.priceUsd);
    } else if (sortBy === "change_desc") {
      list = [...list].sort((a, b) => b.changePct24h - a.changePct24h);
    } else if (sortBy === "change_asc") {
      list = [...list].sort((a, b) => a.changePct24h - b.changePct24h);
    }
    return list;
  }, [assets, query, assetTypeFilter, marketFilter, availabilityFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Discover Investments
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Live U.S. stocks, international stocks, ETFs, index funds, and
            fixed-income bond funds synchronized every 10 seconds.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate("wallet")}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#8C6A22]/55 bg-white dark:bg-[#171717] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#E8CD82] whitespace-nowrap"
          >
            <WalletIcon className="h-3.5 w-3.5" />
            {walletReady
              ? `${wallet!.providerName} (${activeNetwork.toUpperCase()})`
              : `Connect ${activeNetwork.toUpperCase()} Wallet`}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("portfolio")}
            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] whitespace-nowrap"
          >
            Open My Investments
          </button>
        </div>
      </div>

      {/* Live Quote Sync & Wallet Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-5 py-3.5 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-[#E8CD82]">
          <RefreshCw className="h-3.5 w-3.5 text-teal-700 dark:text-[#D4AF37]" />
          <span>
            Synced every 10s · Source:{" "}
            <span className="font-semibold">
              {marketMeta?.source ?? "Live Market Feed"}
            </span>{" "}
            · ADA/USD:{" "}
            <span className="font-mono font-semibold">
              ${adaUsdPrice.toFixed(4)}
            </span>
          </span>
        </div>
        <div className="font-mono text-slate-500 dark:text-[#A7A7A7]">
          {marketMeta?.asOf
            ? `Last tick: ${new Date(marketMeta.asOf).toLocaleTimeString()}`
            : "Live sync active"}{" "}
          · Network: {activeNetwork.toUpperCase()}
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="grid gap-3 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-[#A7A7A7]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, ticker, sector…"
            className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-[#F5F5F5]"
          />
        </div>

        <select
          aria-label="Filter by asset type"
          value={assetTypeFilter}
          onChange={(e) => setAssetTypeFilter(e.target.value)}
          className="rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-3 py-2 text-xs text-slate-900 dark:text-[#F5F5F5]"
        >
          <option value="All">All Asset Types</option>
          <option value="US Stock">US Stocks</option>
          <option value="International Stock">International Stocks</option>
          <option value="ETF">ETFs</option>
          <option value="Index Fund">Index Funds</option>
          <option value="Bond / Fixed Income">Bonds / Fixed Income</option>
          <option value="Ecosystem Benchmark">Ecosystem Benchmarks</option>
        </select>

        <select
          aria-label="Filter by market"
          value={marketFilter}
          onChange={(e) => setMarketFilter(e.target.value)}
          className="rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-3 py-2 text-xs text-slate-900 dark:text-[#F5F5F5]"
        >
          <option value="All">All Markets</option>
          <option value="US">US Market</option>
          <option value="International">International</option>
          <option value="Global">Global</option>
          <option value="Fixed Income">Fixed Income</option>
          <option value="Digital Asset Research">Digital Asset Research</option>
        </select>

        <select
          aria-label="Filter by trading availability"
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          className="rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-3 py-2 text-xs text-slate-900 dark:text-[#F5F5F5]"
        >
          <option value="All">All Availability</option>
          <option value="Tradable">Wallet Ready</option>
          <option value="ResearchOnly">Research Only</option>
        </select>

        <select
          aria-label="Sort investments"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-3 py-2 text-xs text-slate-900 dark:text-[#F5F5F5]"
        >
          <option value="default">Sort: Featured</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="change_desc">Daily Change: Best</option>
          <option value="change_asc">Daily Change: Lowest</option>
        </select>
      </div>

      {/* Catalogue Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            <tr>
              <th className="px-4 py-3">Investment</th>
              <th className="px-4 py-3">Type &amp; Market</th>
              <th className="px-4 py-3 text-right">Live Price</th>
              <th className="px-4 py-3 text-right">24h Move</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-slate-500 dark:text-[#A7A7A7]"
                >
                  No investments match your search or filters.
                </td>
              </tr>
            ) : (
              filtered.map((asset) => {
                const pos = asset.changePct24h >= 0;
                const tradable = asset.tradableStatus === "WalletTradeAvailable";
                return (
                  <tr
                    key={asset.ticker}
                    className="hover:bg-slate-50 dark:hover:bg-[#111111]/70"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <AssetMonogram
                          ticker={asset.ticker}
                          assetType={asset.assetType}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                            {asset.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                            {asset.ticker} · {asset.sector} · {asset.dataSource}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-[#A7A7A7]">
                      <div className="font-medium text-slate-900 dark:text-[#F5F5F5]">
                        {asset.assetType}
                      </div>
                      <div>
                        {asset.market} · {asset.exchange}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                      ${asset.priceUsd < 5 ? asset.priceUsd.toFixed(4) : asset.priceUsd.toFixed(2)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono font-medium tabular-nums ${
                        pos
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-700 dark:text-red-400"
                      }`}
                    >
                      {pos ? "+" : ""}
                      {asset.changePct24h.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span
                        className={`font-medium ${
                          tradable
                            ? "text-teal-700 dark:text-[#E8CD82]"
                            : "text-slate-500 dark:text-[#A7A7A7]"
                        }`}
                      >
                        {tradable ? "Wallet Ready" : "Research Only"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectAsset(asset.ticker)}
                        className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] whitespace-nowrap"
                      >
                        {tradable ? "View & Buy" : "View Details"}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
