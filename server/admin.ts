import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { hashPassword, verifyPassword } from "./auth.js";
import { getCardanoStatus, parseCardanoNetwork } from "./cardano.js";
import { hasLiveBrokerageCredentials } from "./brokerage.js";
import { type CardanoNetworkId, getStore, saveStore } from "./store.js";
import { getLiveMarketSnapshot, syncLiveMarketQuotes } from "./marketData.js";

const EPHEMERAL_ADMIN_SECRET = randomBytes(32).toString("hex");

function getAdminSigningSecret(): string {
  return (
    process.env.ADMIN_TOKEN_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    EPHEMERAL_ADMIN_SECRET
  );
}

export function getExpectedAdminIdentifier(): string {
  // Server environment setting takes priority over any old saved identifier.
  const envId = process.env.ADMIN_IDENTIFIER?.trim();
  if (envId) return envId;

  const store = getStore();
  if (store.adminConfig.adminClaimed && store.adminConfig.adminIdentifier) {
    return store.adminConfig.adminIdentifier;
  }

  return "INADMIN";
}

// Rate limit and temporary lockout tracker.
const failedAttempts = new Map<
  string,
  { count: number; lockUntil: number; firstAttemptAt: number }
>();

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

function getClientKey(req: Request, identifier: string): string {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  return `${ip}::${identifier.toUpperCase()}`;
}

function checkRateLimit(key: string): void {
  const rec = failedAttempts.get(key);
  if (!rec) return;

  if (rec.lockUntil > Date.now()) {
    const secs = Math.ceil((rec.lockUntil - Date.now()) / 1000);

    throw Object.assign(
      new Error(
        `Too many failed admin sign-in attempts. Locked for ${secs}s.`,
      ),
      { statusCode: 429 },
    );
  }

  if (Date.now() - rec.firstAttemptAt > LOCKOUT_MS) {
    failedAttempts.delete(key);
  }
}

function recordFailure(key: string): void {
  const now = Date.now();
  const prev = failedAttempts.get(key);

  if (!prev || now - prev.firstAttemptAt > LOCKOUT_MS) {
    failedAttempts.set(key, {
      count: 1,
      lockUntil: 0,
      firstAttemptAt: now,
    });
    return;
  }

  const nextCount = prev.count + 1;

  failedAttempts.set(key, {
    count: nextCount,
    lockUntil: nextCount >= MAX_FAILED_ATTEMPTS
      ? now + LOCKOUT_MS
      : 0,
    firstAttemptAt: prev.firstAttemptAt,
  });
}

function clearFailures(key: string): void {
  failedAttempts.delete(key);
}

type AdminTokenPayload = {
  role: "admin";
  sub: string;
  exp: number;
};

export function issueAdminToken(adminIdentifier: string): string {
  const payload: AdminTokenPayload = {
    role: "admin",
    sub: adminIdentifier,
    exp: Date.now() + 1000 * 60 * 60 * 8,
  };

  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");

  const sig = createHmac("sha256", getAdminSigningSecret())
    .update(encoded)
    .digest("base64url");

  return `${encoded}.${sig}`;
}

export function verifyAdminToken(
  token: string,
): AdminTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = createHmac("sha256", getAdminSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);

  if (
    sigBuf.length !== expBuf.length ||
    !timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8"),
    ) as AdminTokenPayload;

    if (
      parsed.role !== "admin" ||
      parsed.sub !== getExpectedAdminIdentifier() ||
      !parsed.exp ||
      parsed.exp < Date.now()
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export interface AdminRequest extends Request {
  adminIdentifier?: string;
}

export function requireAdminAuth(
  req: AdminRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Admin authentication required.",
    });
    return;
  }

  const payload = verifyAdminToken(header.slice(7).trim());

  if (!payload) {
    res.status(403).json({
      error: "Invalid or expired admin session.",
    });
    return;
  }

  req.adminIdentifier = payload.sub;
  next();
}

export function getAdminSetupState(): {
  adminIdentifier: string;
  needsInitialSetup: boolean;
  hasEnvPassword: boolean;
} {
  const store = getStore();

  const hasEnvPassword = Boolean(
    process.env.ADMIN_INITIAL_PASSWORD?.trim(),
  );

  const hasStoredHash = Boolean(
    store.adminConfig.adminClaimed &&
      store.adminConfig.adminPasswordHash &&
      store.adminConfig.adminPasswordSalt,
  );

  return {
    adminIdentifier: getExpectedAdminIdentifier(),
    needsInitialSetup: !hasEnvPassword && !hasStoredHash,
    hasEnvPassword,
  };
}

export function bootstrapAdminPassword(input: {
  identifier: string;
  password: string;
}): { adminIdentifier: string; token: string } {
  const state = getAdminSetupState();

  if (!state.needsInitialSetup) {
    throw Object.assign(
      new Error(
        "Admin credentials are already configured. Use Admin Sign In.",
      ),
      { statusCode: 409 },
    );
  }

  const cleanId = input.identifier.trim();

  if (!/^[A-Za-z0-9._-]{3,32}$/.test(cleanId)) {
    throw Object.assign(
      new Error(
        "Admin login must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.",
      ),
      { statusCode: 400 },
    );
  }

  if (input.password.length < 6) {
    throw Object.assign(
      new Error("Admin password must be at least 6 characters."),
      { statusCode: 400 },
    );
  }

  const store = getStore();
  const { hash, salt } = hashPassword(input.password);

  store.adminConfig.adminIdentifier = cleanId;
  store.adminConfig.adminPasswordHash = hash;
  store.adminConfig.adminPasswordSalt = salt;
  store.adminConfig.adminClaimed = true;
  store.adminConfig.updatedAt = new Date().toISOString();

  saveStore(store);

  return {
    adminIdentifier: cleanId,
    token: issueAdminToken(cleanId),
  };
}

// ADMIN LOGIN
export function loginAdmin(
  req: Request,
  input: { identifier: string; password: string },
): { adminIdentifier: string; token: string } {
  const expectedId = getExpectedAdminIdentifier();
  const cleanId = input.identifier.trim();

  const rateKey = getClientKey(req, cleanId || expectedId);
  checkRateLimit(rateKey);

  const store = getStore();
  const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  let valid = false;

  // Identifier comparison is case-insensitive.
  if (
    cleanId.toUpperCase() === expectedId.toUpperCase() &&
    input.password
  ) {
    if (envPass) {
      // Compare the configured server password safely.
      const providedBuf = Buffer.from(input.password, "utf8");
      const expectedBuf = Buffer.from(envPass, "utf8");

      valid =
        providedBuf.length === expectedBuf.length &&
        timingSafeEqual(providedBuf, expectedBuf);
    } else if (
      store.adminConfig.adminClaimed &&
      store.adminConfig.adminPasswordHash &&
      store.adminConfig.adminPasswordSalt
    ) {
      // Fall back to the stored password hash if no environment password exists.
      valid = verifyPassword(
        input.password,
        store.adminConfig.adminPasswordHash,
        store.adminConfig.adminPasswordSalt,
      );
    }
  }

  if (!valid) {
    recordFailure(rateKey);

    throw Object.assign(
      new Error("Invalid admin identifier or password."),
      { statusCode: 401 },
    );
  }

  clearFailures(rateKey);

  return {
    adminIdentifier: expectedId,
    token: issueAdminToken(expectedId),
  };
}

export function rotateAdminPassword(input: {
  currentPassword: string;
  newPassword: string;
  newIdentifier?: string;
}): { adminIdentifier: string; token: string } {
  const store = getStore();
  const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  if (envPass) {
    throw new Error(
      "Admin password is managed by the server secret (ADMIN_INITIAL_PASSWORD). Update or remove it in Settings → Secrets.",
    );
  }

  let currentValid = false;

  if (
    store.adminConfig.adminClaimed &&
    store.adminConfig.adminPasswordHash &&
    store.adminConfig.adminPasswordSalt
  ) {
    currentValid = verifyPassword(
      input.currentPassword,
      store.adminConfig.adminPasswordHash,
      store.adminConfig.adminPasswordSalt,
    );
  }

  if (!currentValid) {
    throw new Error("Current admin password is incorrect.");
  }

  if (input.newPassword.length < 6) {
    throw new Error("New admin password must be at least 6 characters.");
  }

  const nextId =
    input.newIdentifier?.trim() || getExpectedAdminIdentifier();

  if (!/^[A-Za-z0-9._-]{3,32}$/.test(nextId)) {
    throw new Error(
      "Admin login must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.",
    );
  }

  const { hash, salt } = hashPassword(input.newPassword);

  store.adminConfig.adminIdentifier = nextId;
  store.adminConfig.adminPasswordHash = hash;
  store.adminConfig.adminPasswordSalt = salt;
  store.adminConfig.adminClaimed = true;
  store.adminConfig.updatedAt = new Date().toISOString();

  saveStore(store);

  return {
    adminIdentifier: nextId,
    token: issueAdminToken(nextId),
  };
}

export function resetAdminPortal(input: {
  currentPassword: string;
}): void {
  const store = getStore();
  const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  if (envPass) {
    throw new Error(
      "Admin credentials are locked by the ADMIN_INITIAL_PASSWORD secret in Settings → Secrets. Remove that secret there to reset the portal.",
    );
  }

  if (
    store.adminConfig.adminClaimed &&
    store.adminConfig.adminPasswordHash &&
    store.adminConfig.adminPasswordSalt
  ) {
    const valid = verifyPassword(
      input.currentPassword,
      store.adminConfig.adminPasswordHash,
      store.adminConfig.adminPasswordSalt,
    );

    if (!valid) {
      throw new Error("Current admin password is incorrect.");
    }
  }

  store.adminConfig.adminIdentifier =
    process.env.ADMIN_IDENTIFIER?.trim() || "INADMIN";

  store.adminConfig.adminPasswordHash = null;
  store.adminConfig.adminPasswordSalt = null;
  store.adminConfig.adminClaimed = false;
  store.adminConfig.updatedAt = new Date().toISOString();

  saveStore(store);
}

export async function buildAdminOverview() {
  await syncLiveMarketQuotes();

  const store = getStore();

  const assetMap = new Map(
    store.investmentAssets.map((a) => [a.ticker, a]),
  );

  const cardanoStatus = await getCardanoStatus(
    store.adminConfig.platformCardanoNetwork,
  );

  const marketSnapshot = getLiveMarketSnapshot();

  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const newRegistrations = store.users.filter(
    (u) => now - new Date(u.createdAt).getTime() <= sevenDaysMs,
  ).length;

  const activeUserIds = new Set<string>();

  for (const tx of store.investmentTransactions) {
    activeUserIds.add(tx.userId);
  }

  for (const ord of store.orders) {
    activeUserIds.add(ord.buyerId);
  }

  for (const rep of store.reports) {
    if (!rep.authorId.startsWith("seed-")) {
      activeUserIds.add(rep.authorId);
    }
  }

  const completedPurchases = store.investmentTransactions.filter(
    (t) => t.kind === "Buy" && t.status === "Completed",
  );

  const totalInvestmentVolumeUsd = Number(
    completedPurchases
      .reduce((sum, t) => sum + t.grossAmountUsd, 0)
      .toFixed(2),
  );

  const totalWithdrawalsUsd = Number(
    store.withdrawals
      .reduce((sum, w) => sum + w.amountUsd, 0)
      .toFixed(2),
  );

  let aggregateHoldingsValueUsd = 0;

  const assetBreakdownMap = new Map<
    string,
    {
      ticker: string;
      name: string;
      totalQuantity: number;
      totalValueUsd: number;
      holderCount: number;
    }
  >();

  for (const h of store.holdings) {
    if (h.quantity <= 0) continue;

    const price =
      assetMap.get(h.ticker)?.priceUsd ??
      h.averagePurchasePriceUsd;

    const val = Number((h.quantity * price).toFixed(2));

    aggregateHoldingsValueUsd += val;

    const existing = assetBreakdownMap.get(h.ticker);

    if (existing) {
      existing.totalQuantity += h.quantity;

      existing.totalValueUsd = Number(
        (existing.totalValueUsd + val).toFixed(2),
      );

      existing.holderCount += 1;
    } else {
      assetBreakdownMap.set(h.ticker, {
        ticker: h.ticker,
        name: h.name,
        totalQuantity: h.quantity,
        totalValueUsd: val,
        holderCount: 1,
      });
    }
  }

  const accountValues = Object.values(store.investmentAccounts);

  const totalSettledCashUsd = Number(
    accountValues
      .reduce((s, a) => s + a.settledCashUsd, 0)
      .toFixed(2),
  );

  const totalUnsettledCashUsd = Number(
    accountValues
      .reduce((s, a) => s + a.unsettledCashUsd, 0)
      .toFixed(2),
  );

  const pendingTransactions =
    store.investmentTransactions.filter(
      (t) =>
        t.status === "Pending" ||
        t.status === "PendingSettlement",
    ).length +
    store.transactions.filter(
      (t) => t.status === "UnsignedTxPrepared",
    ).length;

  const failedTransactions = store.investmentTransactions.filter(
    (t) => t.status === "Failed",
  ).length;

  const flaggedScamLinks = store.scamChecks.filter(
    (c) => c.status === "Suspicious — important warning signs found.",
  ).length;

  return {
    kpis: {
      totalUsers: store.users.length,
      activeUsers: activeUserIds.size,
      newRegistrations7d: newRegistrations,
      totalInvestmentVolumeUsd,
      completedPurchasesCount: completedPurchases.length,
      totalWithdrawalsUsd,
      totalWithdrawalsCount: store.withdrawals.length,
      activeHoldingsCount: store.holdings.filter(
        (h) => h.quantity > 0,
      ).length,
      aggregateHoldingsValueUsd: Number(
        aggregateHoldingsValueUsd.toFixed(2),
      ),
      totalSettledCashUsd,
      totalUnsettledCashUsd,
      marketplaceReportsCount: store.reports.length,
      marketplaceListingsCount: store.listings.length,
      pendingTransactions,
      failedTransactions,
      flaggedScamLinks,
    },

    platformConfig: {
      platformCardanoNetwork:
        store.adminConfig.platformCardanoNetwork,

      brokerageMode: hasLiveBrokerageCredentials()
        ? "live"
        : store.adminConfig.brokerageMode,

      liveBrokerageConfigured: hasLiveBrokerageCredentials(),
      marketDataNotice: store.adminConfig.marketDataNotice,
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY?.trim(),
      ),
      updatedAt: store.adminConfig.updatedAt,
    },

    cardanoStatus,

    marketData: {
      adaUsdPrice: marketSnapshot.adaUsdPrice,
      adaChangePct24h: marketSnapshot.adaChangePct24h,
      source: marketSnapshot.source,
      asOf: marketSnapshot.asOf,
      isLive: marketSnapshot.isLive,
      liveTickerCount: marketSnapshot.liveTickerCount,
      totalTickerCount: marketSnapshot.totalTickerCount,
      quotes: Object.values(marketSnapshot.quotes),
    },

    assetBreakdown: Array.from(
      assetBreakdownMap.values(),
    ).sort(
      (a, b) => b.totalValueUsd - a.totalValueUsd,
    ),

    recentTransactions:
      store.investmentTransactions.slice(0, 25),

    recentWithdrawals:
      store.withdrawals.slice(0, 20),

    recentScamChecks:
      store.scamChecks.slice(0, 20),

    reports:
      store.reports.slice(0, 30),

    ledgerTransactions:
      store.transactions.slice(0, 30),
  };
}

export function buildAdminUsersList(query = "") {
  const store = getStore();

  const q = query.trim().toLowerCase();

  const assetMap = new Map(
    store.investmentAssets.map((a) => [a.ticker, a]),
  );

  return store.users
    .filter((u) => {
      if (!q) return true;

      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    })
    .map((u) => {
      const account =
        store.investmentAccounts[u.id] ?? null;

      const userHoldings = store.holdings
        .filter(
          (h) => h.userId === u.id && h.quantity > 0,
        )
        .map((h) => {
          const price =
            assetMap.get(h.ticker)?.priceUsd ??
            h.averagePurchasePriceUsd;

          return {
            ticker: h.ticker,
            name: h.name,
            quantity: h.quantity,
            valueUsd: Number(
              (h.quantity * price).toFixed(2),
            ),
          };
        });

      const userTxs =
        store.investmentTransactions.filter(
          (t) => t.userId === u.id,
        );

      const userWithdrawals =
        store.withdrawals.filter(
          (w) => w.userId === u.id,
        );

      const userChecks =
        store.scamChecks.filter(
          (c) => c.userId === u.id,
        );

      const userReports =
        store.reports.filter(
          (r) => r.authorId === u.id,
        );

      const userOrders =
        store.orders.filter(
          (o) => o.buyerId === u.id,
        );

      // Never expose passwords, password hashes, or private keys.
      return {
        id: u.id,
        name: u.name,
        username: u.username,
        email: u.email,
        primaryActivity: u.primaryActivity,
        defaultNetwork: u.defaultNetwork,
        riskTolerance: u.riskTolerance,
        createdAt: u.createdAt,

        settledCashUsd:
          account?.settledCashUsd ?? 0,

        settledBalanceAda:
          account?.settledBalanceAda ?? 0,

        connectedWalletAddress:
          account?.connectedWalletAddress ?? null,

        connectedWalletNetwork:
          account?.connectedWalletNetwork ?? null,

        unsettledCashUsd:
          account?.unsettledCashUsd ?? 0,

        holdingsCount: userHoldings.length,

        holdingsValueUsd: Number(
          userHoldings
            .reduce((s, h) => s + h.valueUsd, 0)
            .toFixed(2),
        ),

        holdings: userHoldings,
        transactionsCount: userTxs.length,
        withdrawalsCount: userWithdrawals.length,
        reportsCount: userReports.length,
        escrowOrdersCount: userOrders.length,

        suspiciousChecksCount: userChecks.filter(
          (c) =>
            c.status ===
            "Suspicious — important warning signs found.",
        ).length,
      };
    });
}

export function updateAdminPlatformSettings(input: {
  platformCardanoNetwork?: CardanoNetworkId;
  marketDataNotice?: string;
}) {
  const store = getStore();

  if (input.platformCardanoNetwork !== undefined) {
    const nextNet = parseCardanoNetwork(
      input.platformCardanoNetwork,
    );

    // Changing the platform-wide Cardano network NEVER mutates
    // existing users' personal defaultNetwork or wallet bindings.
    store.adminConfig.platformCardanoNetwork = nextNet;
  }

  if (
    typeof input.marketDataNotice === "string" &&
    input.marketDataNotice.trim()
  ) {
    store.adminConfig.marketDataNotice =
      input.marketDataNotice.trim().slice(0, 300);
  }

  store.adminConfig.updatedAt = new Date().toISOString();

  saveStore(store);

  return store.adminConfig;
}