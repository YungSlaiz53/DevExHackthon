import { getStore } from "./store.js";

export type LiveQuoteItem = {
  ticker: string;
  symbol: string;
  priceUsd: number;
  changePct24h: number;
  previousCloseUsd: number | null;
  currency: string;
  source: string;
  updatedAt: string;
  isLive: boolean;
};

export type LiveMarketSnapshot = {
  adaUsdPrice: number;
  adaChangePct24h: number;
  source: string;
  asOf: string;
  isLive: boolean;
  liveTickerCount: number;
  totalTickerCount: number;
  quotes: Record<string, LiveQuoteItem>;
};

const TICKER_TO_SYMBOL: Record<string, string> = {
  AAPL: "AAPL",
  MSFT: "MSFT",
  NVDA: "NVDA",
  GOOGL: "GOOGL",
  COIN: "COIN",
  BLK: "BLK",
  ASML: "ASML",
  ARM: "ARM",
  TSM: "TSM",
  SAP: "SAP",
  SPY: "SPY",
  QQQ: "QQQ",
  VTI: "VTI",
  VOO: "VOO",
  VT: "VT",
  BND: "BND",
  TLT: "TLT",
  SHY: "SHY",
  "ADA-ECO": "ADA-USD",
  "ADA-USD": "ADA-USD",
};

const CACHE_TTL_MS = 8_000;
let lastSyncAt = 0;
let inFlightSync: Promise<LiveMarketSnapshot> | null = null;
let lastSnapshot: LiveMarketSnapshot = {
  adaUsdPrice: 0.45,
  adaChangePct24h: 0,
  source: "Reference Fallback",
  asOf: new Date().toISOString(),
  isLive: false,
  liveTickerCount: 0,
  totalTickerCount: Object.keys(TICKER_TO_SYMBOL).length,
  quotes: {},
};

function roundPrice(val: number): number {
  if (val < 5) return Math.round(val * 10000) / 10000;
  return Math.round(val * 100) / 100;
}

function roundPct(val: number): number {
  return Math.round(val * 100) / 100;
}

async function fetchYahooQuote(
  ticker: string,
  symbol: string,
): Promise<LiveQuoteItem | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; InvestIQ/1.0)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketChangePercent?: number;
            currency?: string;
          };
        }>;
      };
    };

    const meta = json.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
      return null;
    }

    const prevClose =
      typeof meta?.previousClose === "number" && meta.previousClose > 0
        ? meta.previousClose
        : typeof meta?.chartPreviousClose === "number" && meta.chartPreviousClose > 0
          ? meta.chartPreviousClose
          : null;

    let changePct = 0;
    if (
      typeof meta?.regularMarketChangePercent === "number" &&
      Number.isFinite(meta.regularMarketChangePercent)
    ) {
      changePct = meta.regularMarketChangePercent;
    } else if (prevClose && prevClose > 0) {
      changePct = ((price - prevClose) / prevClose) * 100;
    }

    return {
      ticker,
      symbol,
      priceUsd: roundPrice(price),
      changePct24h: roundPct(changePct),
      previousCloseUsd: prevClose ? roundPrice(prevClose) : null,
      currency: meta?.currency || "USD",
      source: "Live Market Feed (Yahoo Finance)",
      updatedAt: new Date().toISOString(),
      isLive: true,
    };
  } catch {
    return null;
  }
}

async function fetchFinnhubQuote(
  ticker: string,
  symbol: string,
  apiKey: string,
): Promise<LiveQuoteItem | null> {
  if (symbol === "ADA-USD") return null; // Finnhub equity endpoint
  try {
    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      c?: number;
      pc?: number;
      dp?: number;
    };
    if (typeof data.c !== "number" || !Number.isFinite(data.c) || data.c <= 0) {
      return null;
    }
    return {
      ticker,
      symbol,
      priceUsd: roundPrice(data.c),
      changePct24h: roundPct(typeof data.dp === "number" ? data.dp : 0),
      previousCloseUsd:
        typeof data.pc === "number" && data.pc > 0 ? roundPrice(data.pc) : null,
      currency: "USD",
      source: "Live Market Feed (Finnhub)",
      updatedAt: new Date().toISOString(),
      isLive: true,
    };
  } catch {
    return null;
  }
}

async function fetchTwelveDataQuote(
  ticker: string,
  symbol: string,
  apiKey: string,
): Promise<LiveQuoteItem | null> {
  const mappedSymbol = symbol === "ADA-USD" ? "ADA/USD" : symbol;
  try {
    const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(mappedSymbol)}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      close?: string;
      previous_close?: string;
      percent_change?: string;
      currency?: string;
    };
    const price = Number(data.close);
    if (!Number.isFinite(price) || price <= 0) return null;
    const prev = Number(data.previous_close);
    const dp = Number(data.percent_change);
    return {
      ticker,
      symbol,
      priceUsd: roundPrice(price),
      changePct24h: roundPct(Number.isFinite(dp) ? dp : 0),
      previousCloseUsd: Number.isFinite(prev) && prev > 0 ? roundPrice(prev) : null,
      currency: data.currency || "USD",
      source: "Live Market Feed (Twelve Data)",
      updatedAt: new Date().toISOString(),
      isLive: true,
    };
  } catch {
    return null;
  }
}

async function fetchAlphaVantageQuote(
  ticker: string,
  symbol: string,
  apiKey: string,
): Promise<LiveQuoteItem | null> {
  if (symbol === "ADA-USD") return null;
  try {
    const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      "Global Quote"?: {
        "05. price"?: string;
        "08. previous close"?: string;
        "10. change percent"?: string;
      };
    };
    const gq = data["Global Quote"];
    if (!gq) return null;
    const price = Number(gq["05. price"]);
    if (!Number.isFinite(price) || price <= 0) return null;
    const prev = Number(gq["08. previous close"]);
    const pctRaw = (gq["10. change percent"] || "").replace("%", "");
    const dp = Number(pctRaw);
    return {
      ticker,
      symbol,
      priceUsd: roundPrice(price),
      changePct24h: roundPct(Number.isFinite(dp) ? dp : 0),
      previousCloseUsd: Number.isFinite(prev) && prev > 0 ? roundPrice(prev) : null,
      currency: "USD",
      source: "Live Market Feed (Alpha Vantage)",
      updatedAt: new Date().toISOString(),
      isLive: true,
    };
  } catch {
    return null;
  }
}

async function fetchSingleLiveQuote(
  ticker: string,
  symbol: string,
): Promise<LiveQuoteItem | null> {
  const finnhubKey = process.env.FINNHUB_API_KEY?.trim();
  if (finnhubKey) {
    const q = await fetchFinnhubQuote(ticker, symbol, finnhubKey);
    if (q) return q;
  }

  const twelveKey = process.env.TWELVE_DATA_API_KEY?.trim();
  if (twelveKey) {
    const q = await fetchTwelveDataQuote(ticker, symbol, twelveKey);
    if (q) return q;
  }

  const alphaKey = process.env.ALPHA_VANTAGE_API_KEY?.trim();
  if (alphaKey) {
    const q = await fetchAlphaVantageQuote(ticker, symbol, alphaKey);
    if (q) return q;
  }

  return fetchYahooQuote(ticker, symbol);
}

export async function syncLiveMarketQuotes(
  force = false,
): Promise<LiveMarketSnapshot> {
  const now = Date.now();
  if (!force && now - lastSyncAt < CACHE_TTL_MS && lastSyncAt > 0) {
    return lastSnapshot;
  }
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    const store = getStore();
    const entries = Object.entries(TICKER_TO_SYMBOL);
    const settled = await Promise.allSettled(
      entries.map(([ticker, symbol]) => fetchSingleLiveQuote(ticker, symbol)),
    );

    const quotes: Record<string, LiveQuoteItem> = { ...lastSnapshot.quotes };
    let liveCount = 0;
    const sourcesUsed = new Set<string>();
    const syncIso = new Date().toISOString();
    const syncDate = syncIso.slice(0, 10);

    for (let i = 0; i < entries.length; i += 1) {
      const [ticker, symbol] = entries[i]!;
      const outcome = settled[i];
      const liveItem = outcome?.status === "fulfilled" ? outcome.value : null;

      if (liveItem) {
        quotes[ticker] = liveItem;
        liveCount += 1;
        sourcesUsed.add(liveItem.source);
      } else if (!quotes[ticker]) {
        const asset = store.investmentAssets.find((a) => a.ticker === ticker);
        if (asset) {
          quotes[ticker] = {
            ticker,
            symbol,
            priceUsd: asset.priceUsd,
            changePct24h: asset.changePct24h,
            previousCloseUsd: null,
            currency: "USD",
            source: asset.dataSource,
            updatedAt: syncIso,
            isLive: false,
          };
        }
      }
    }

    // Apply updated live quotes to in-memory investmentAssets & companies
    for (const asset of store.investmentAssets) {
      const q = quotes[asset.ticker];
      if (q && q.isLive) {
        asset.priceUsd = q.priceUsd;
        asset.changePct24h = q.changePct24h;
        asset.dataAsOfDate = syncDate;
        asset.dataSource = q.source;
        asset.priceDisclaimer =
          asset.tradableStatus === "ResearchOnly"
            ? "Live market benchmark for ecosystem research; use Cardano Wallet to deposit or withdraw ADA."
            : "Live market quote synced every 10 seconds; orders settle against your connected Cardano wallet balance unless live brokerage routing is enabled.";
      }
    }

    for (const company of store.companies) {
      const q = quotes[company.ticker];
      if (q && q.isLive) {
        company.priceUsd = q.priceUsd;
        company.changePct24h = q.changePct24h;
        company.dataAsOfDate = syncDate;
      }
    }

    const adaQuote = quotes["ADA-USD"] ?? quotes["ADA-ECO"];
    const adaAsset = store.investmentAssets.find((a) => a.ticker === "ADA-ECO");
    const adaUsdPrice =
      adaQuote && adaQuote.priceUsd > 0
        ? adaQuote.priceUsd
        : adaAsset?.priceUsd ?? 0.45;
    const adaChangePct24h = adaQuote?.changePct24h ?? adaAsset?.changePct24h ?? 0;

    const primarySource =
      sourcesUsed.size > 0
        ? Array.from(sourcesUsed).join(" + ")
        : "Reference Fallback (Market API unreachable)";

    lastSnapshot = {
      adaUsdPrice,
      adaChangePct24h,
      source: primarySource,
      asOf: syncIso,
      isLive: liveCount > 0,
      liveTickerCount: liveCount,
      totalTickerCount: entries.length,
      quotes,
    };
    lastSyncAt = Date.now();
    return lastSnapshot;
  })();

  try {
    return await inFlightSync;
  } finally {
    inFlightSync = null;
  }
}

export function getLiveMarketSnapshot(): LiveMarketSnapshot {
  return lastSnapshot;
}
