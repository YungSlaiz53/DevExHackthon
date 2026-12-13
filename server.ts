import { existsSync } from "node:fs";
import path from "node:path";
import { config as loadDotenv } from "dotenv";
import express from "express";
import { createServer as createViteServer } from "vite";

import {
  buildAdminOverview,
  buildAdminUsersList,
  bootstrapAdminPassword,
  getAdminSetupState,
  loginAdmin,
  requireAdminAuth,
  resetAdminPortal,
  rotateAdminPassword,
  updateAdminPlatformSettings,
} from "./server/admin.js";
import {
  type AuthedRequest,
  extractAuthUser,
  loginAccount,
  normalizeUsername,
  registerAccount,
  requireAuth,
  sanitizeUser,
  validateSafeAvatarUrl,
} from "./server/auth.js";
import {
  buildPortfolioOverview,
  depositFromConnectedWallet,
  executeBuyOrder,
  executeSellOrder,
  requestWalletWithdrawal,
  simulateSettlementForUser,
} from "./server/brokerage.js";
import {
  getCardanoStatus,
  parseCardanoNetwork,
  queryChainEndpoint,
  queryKupoUtxos,
  queryOgmiosProtocolParams,
  submitCardanoTxCbor,
} from "./server/cardano.js";
import { generateResearchWithGemini } from "./server/gemini.js";
import { getLiveMarketSnapshot, syncLiveMarketQuotes } from "./server/marketData.js";
import { verifyInvestmentLink } from "./server/scamVerifier.js";
import {
  canonicalReportPayload,
  type CardanoNetworkId,
  type EscrowOrder,
  getStore,
  type MarketplaceListing,
  newId,
  pushNotification,
  RESEARCH_CATEGORIES,
  type ResearchCategory,
  type ResearchReport,
  saveStore,
  sha256Hex,
} from "./server/store.js";

for (const envPath of [".env", ".env.local"]) {
  if (existsSync(envPath)) loadDotenv({ path: envPath, override: false });
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

app.use(express.json({ limit: "2mb" }));

function cleanCategory(raw: unknown): ResearchCategory {
  if (typeof raw === "string") {
    const matched = RESEARCH_CATEGORIES.find((c) => c === raw.trim());
    if (matched) return matched;
  }
  return "Equity Research";
}

function validateUploadAttachment(raw: unknown): {
  name: string | null;
  mime: string | null;
  preview: string | null;
  sha256Hex: string | null;
} {
  if (!raw || typeof raw !== "object") {
    return { name: null, mime: null, preview: null, sha256Hex: null };
  }
  const obj = raw as { name?: unknown; mime?: unknown; content?: unknown };
  const name = typeof obj.name === "string" ? path.basename(obj.name.trim()) : "";
  const mime = typeof obj.mime === "string" ? obj.mime.trim().toLowerCase() : "";
  const content = typeof obj.content === "string" ? obj.content : "";

  if (!name && !content) {
    return { name: null, mime: null, preview: null, sha256Hex: null };
  }

  const allowedExt = [".txt", ".md", ".csv", ".json", ".pdf"];
  const ext = path.extname(name).toLowerCase();
  if (!allowedExt.includes(ext)) {
    throw new Error(
      "Unsupported file type. Upload .txt, .md, .csv, .json, or .pdf research documents.",
    );
  }
  if (Buffer.byteLength(content, "utf8") > 750_000) {
    throw new Error("Uploaded document exceeds 512 KB text/encoding limit.");
  }

  const digest = sha256Hex(content);
  const preview =
    ext === ".pdf"
      ? `PDF document uploaded (${name}, ${Buffer.byteLength(content, "utf8")} encoded bytes)`
      : content.slice(0, 1200);

  return {
    name,
    mime: mime || "text/plain",
    preview,
    sha256Hex: digest,
  };
}

// Health check
app.get("/api/health", (_req, res) => {
  const store = getStore();
  res.json({
    ok: true,
    service: "investiq-api",
    network: store.adminConfig.platformCardanoNetwork,
  });
});

// Authentication & Onboarding
app.post("/api/auth/register", (req, res) => {
  try {
    const { email, username, name, password, avatarUrl, primaryActivity } =
      req.body ?? {};
    const { user, token } = registerAccount({
      email: String(email ?? ""),
      username: String(username ?? ""),
      name: String(name ?? ""),
      password: String(password ?? ""),
      avatarUrl: typeof avatarUrl === "string" ? avatarUrl : null,
      primaryActivity:
        primaryActivity === "Invest" || primaryActivity === "Verify"
          ? primaryActivity
          : "Analyse",
    });
    res.status(201).json({ user: sanitizeUser(user), token });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Registration failed",
    });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const { identifier, email, password } = req.body ?? {};
    const { user, token } = loginAccount({
      identifier: String(identifier ?? email ?? ""),
      password: String(password ?? ""),
    });
    res.json({ user: sanitizeUser(user), token });
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : "Invalid credentials",
    });
  }
});

app.get("/api/auth/me", (req: AuthedRequest, res) => {
  const user = extractAuthUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json({ user: sanitizeUser(user) });
});

app.patch("/api/profile", requireAuth, (req: AuthedRequest, res) => {
  try {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const {
      name,
      username,
      avatarUrl,
      primaryActivity,
      riskTolerance,
    } = req.body ?? {};

    if (typeof name === "string" && name.trim()) {
      user.name = name.trim();
    }
    if (typeof username === "string" && username.trim()) {
      const cleanUser = normalizeUsername(username);
      if (!/^[a-z0-9._-]{3,30}$/.test(cleanUser)) {
        res.status(400).json({
          error:
            "Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.",
        });
        return;
      }
      if (
        store.users.some((u) => u.id !== user.id && u.username === cleanUser)
      ) {
        res.status(400).json({ error: "That username is already taken." });
        return;
      }
      user.username = cleanUser;
    }
    if (avatarUrl !== undefined) {
      user.avatarUrl = validateSafeAvatarUrl(avatarUrl);
    }
    if (
      primaryActivity === "Analyse" ||
      primaryActivity === "Invest" ||
      primaryActivity === "Verify"
    ) {
      user.primaryActivity = primaryActivity;
    }
    if (
      riskTolerance === "Conservative" ||
      riskTolerance === "Balanced" ||
      riskTolerance === "Growth"
    ) {
      user.riskTolerance = riskTolerance;
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to update profile",
    });
  }
});

// Notifications
app.get("/api/notifications", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const notifications = store.notifications.filter(
    (n) => n.userId === req.user!.id,
  );
  res.json({ notifications });
});

app.post(
  "/api/notifications/read-all",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    for (const item of store.notifications) {
      if (item.userId === req.user!.id) item.read = true;
    }
    saveStore(store);
    res.json({ ok: true });
  },
);

app.post(
  "/api/notifications/:id/read",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    const ntf = store.notifications.find(
      (n) => n.id === req.params.id && n.userId === req.user!.id,
    );
    if (!ntf) {
      res.status(404).json({ error: "Notification not found." });
      return;
    }
    ntf.read = true;
    saveStore(store);
    res.json({ notification: ntf });
  },
);

// Recently Viewed Reports
app.get("/api/recent-reports", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const ids = store.recentReports[req.user!.id] ?? [];
  res.json({ reportIds: ids });
});

app.post("/api/reports/:id/view", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: "Report not found." });
    return;
  }
  const existing = store.recentReports[req.user!.id] ?? [];
  const next = [report.id, ...existing.filter((id) => id !== report.id)].slice(
    0,
    8,
  );
  store.recentReports[req.user!.id] = next;
  saveStore(store);
  res.json({ reportIds: next });
});

// Companies & Financial Data
app.get("/api/companies", async (req, res) => {
  await syncLiveMarketQuotes();
  const store = getStore();
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const sector = String(req.query.sector ?? "").trim();

  let list = store.companies;
  if (sector && sector !== "All") {
    list = list.filter((c) => c.sector === sector);
  }
  if (q) {
    list = list.filter(
      (c) =>
        c.ticker.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q),
    );
  }
  res.json({ companies: list });
});

app.get("/api/companies/:ticker", async (req, res) => {
  await syncLiveMarketQuotes();
  const store = getStore();
  const ticker = String(req.params.ticker).toUpperCase();
  const company = store.companies.find((c) => c.ticker === ticker);
  if (!company) {
    res.status(404).json({ error: `Ticker ${ticker} not found` });
    return;
  }
  const reports = store.reports.filter((r) => r.ticker === ticker);
  res.json({ company, reports });
});

// Watchlist
app.get("/api/watchlist", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const tickers = store.watchlist[req.user!.id] ?? [];
  res.json({ tickers });
});

app.post("/api/watchlist/:ticker", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const ticker = String(req.params.ticker).toUpperCase();
  if (!store.companies.some((c) => c.ticker === ticker)) {
    res.status(404).json({ error: `Ticker ${ticker} not found` });
    return;
  }
  const current = new Set(store.watchlist[req.user!.id] ?? []);
  if (current.has(ticker)) current.delete(ticker);
  else current.add(ticker);
  store.watchlist[req.user!.id] = Array.from(current);
  saveStore(store);
  res.json({ tickers: store.watchlist[req.user!.id] });
});

// Research Reports & Canonical SHA-256 Commitments
app.get("/api/reports", (req, res) => {
  const store = getStore();
  const ticker = String(req.query.ticker ?? "").trim().toUpperCase();
  const reports = ticker
    ? store.reports.filter((r) => r.ticker === ticker)
    : store.reports;
  res.json({ reports });
});

app.get("/api/reports/:id", (req, res) => {
  const store = getStore();
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  res.json({ report });
});

app.post("/api/reports", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const store = getStore();
    const {
      ticker,
      title,
      category,
      coveragePeriod,
      rating,
      targetPriceUsd,
      executiveSummary,
      valuationThesis,
      whatItInvestigates,
      questionsAnswered,
      sourcesUsed,
      deliverables,
      riskFactors,
      attachment,
      authorCredentialHex,
    } = req.body ?? {};

    const company = store.companies.find(
      (c) => c.ticker === String(ticker ?? "").toUpperCase(),
    );
    if (!company) {
      res.status(400).json({ error: "Valid company ticker is required." });
      return;
    }
    if (!title || !executiveSummary || !valuationThesis) {
      res.status(400).json({
        error: "Title, executiveSummary, and valuationThesis are required.",
      });
      return;
    }

    const parsedAttachment = validateUploadAttachment(attachment);
    const id = newId("rep");
    const createdAt = new Date().toISOString();
    const cleanRating: ResearchReport["rating"] =
      rating === "Underperform" || rating === "Neutral" ? rating : "Outperform";
    const cleanRisks = Array.isArray(riskFactors)
      ? riskFactors.map((r) => String(r).trim()).filter(Boolean)
      : company.riskFactors;

    const canonicalPayload = canonicalReportPayload({
      id,
      ticker: company.ticker,
      title: String(title).trim(),
      authorName: req.user!.name,
      rating: cleanRating,
      targetPriceUsd: Number(targetPriceUsd) || company.priceUsd,
      executiveSummary: String(executiveSummary).trim(),
      valuationThesis: String(valuationThesis).trim(),
      riskFactors: cleanRisks,
      createdAt,
    });

    const status = await getCardanoStatus("preprod");
    const report: ResearchReport = {
      id,
      ticker: company.ticker,
      companyName: company.name,
      title: String(title).trim(),
      category: cleanCategory(category),
      coveragePeriod:
        typeof coveragePeriod === "string" && coveragePeriod.trim()
          ? coveragePeriod.trim()
          : company.reportingPeriod,
      authorId: req.user!.id,
      authorName: req.user!.name,
      authorCredentialHex:
        typeof authorCredentialHex === "string" &&
        /^[0-9a-fA-F]{56}$/.test(authorCredentialHex)
          ? authorCredentialHex.toLowerCase()
          : "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      createdAt,
      rating: cleanRating,
      targetPriceUsd: Number(targetPriceUsd) || company.priceUsd,
      executiveSummary: String(executiveSummary).trim(),
      valuationThesis: String(valuationThesis).trim(),
      whatItInvestigates:
        typeof whatItInvestigates === "string" && whatItInvestigates.trim()
          ? whatItInvestigates.trim()
          : String(executiveSummary).trim(),
      questionsAnswered: Array.isArray(questionsAnswered)
        ? questionsAnswered.map((q) => String(q).trim()).filter(Boolean)
        : [
            `What drives ${company.name}'s revenue and cash flow?`,
            `What are the key business risks facing ${company.ticker}?`,
          ],
      sourcesUsed: Array.isArray(sourcesUsed)
        ? sourcesUsed.map((s) => String(s).trim()).filter(Boolean)
        : [company.dataSource],
      deliverables: Array.isArray(deliverables)
        ? deliverables.map((d) => String(d).trim()).filter(Boolean)
        : [
            "Written research report",
            "Canonical JSON + SHA-256 verification fingerprint",
          ],
      riskFactors: cleanRisks,
      attachmentName: parsedAttachment.name,
      attachmentMime: parsedAttachment.mime,
      attachmentTextPreview: parsedAttachment.preview,
      attachmentSha256Hex: parsedAttachment.sha256Hex,
      canonicalPayload,
      sha256Hex: sha256Hex(canonicalPayload),
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
      policyId:
        status.validators.find((v) => v.title.includes("research_registry.mint"))
          ?.hash ?? null,
      registryAddress: status.registryAddressPreview,
    };

    store.reports.unshift(report);
    pushNotification(store, {
      userId: req.user!.id,
      title: "Research fingerprint generated",
      message: `Prepared SHA-256 commitment for "${report.title}". Anchor it on Cardano when ready.`,
      category: "Research",
    });
    saveStore(store);
    res.status(201).json({ report });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to create report.",
    });
  }
});

app.post(
  "/api/reports/:id/anchor",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const store = getStore();
    const report = store.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: "Report not found" });
      return;
    }

    const targetNetwork = parseCardanoNetwork(
      req.body?.network ?? req.user!.defaultNetwork,
    );
    if (targetNetwork === "mainnet") {
      res.status(503).json({
        error:
          "Mainnet is read-only / unavailable. Switch to Cardano Preprod or Yaci DevKit to prepare or anchor commitments.",
      });
      return;
    }

    const { cardanoTxHash } = req.body ?? {};
    const cleanTxHash =
      typeof cardanoTxHash === "string" &&
      /^[0-9a-fA-F]{64}$/.test(cardanoTxHash.trim())
        ? cardanoTxHash.trim().toLowerCase()
        : null;

    const cardanoStatus = await getCardanoStatus(targetNetwork);
    if (cleanTxHash) {
      report.commitmentStatus = "Anchored";
      report.cardanoTxHash = cleanTxHash;
      for (const l of store.listings) {
        if (l.reportId === report.id) {
          l.commitmentStatus = "Anchored";
          l.cardanoTxHash = cleanTxHash;
        }
      }
    }
    report.registryAddress = cardanoStatus.registryAddressPreview;
    report.policyId =
      cardanoStatus.validators.find((v) =>
        v.title.includes("research_registry.mint"),
      )?.hash ?? report.policyId;

    store.transactions.unshift({
      id: newId("tx"),
      kind: "CommitmentAnchor",
      userId: req.user!.id,
      summary: `Research fingerprint ${cleanTxHash ? "anchored" : "prepared"} for ${report.ticker} (${report.sha256Hex.slice(0, 12)}…)`,
      amountAda: 2,
      sha256Hex: report.sha256Hex,
      cardanoTxHash: cleanTxHash,
      network: targetNetwork,
      status: cleanTxHash ? "ConfirmedOnChain" : "UnsignedTxPrepared",
      createdAt: new Date().toISOString(),
    });

    pushNotification(store, {
      userId: req.user!.id,
      title: cleanTxHash
        ? "Report anchored on Cardano"
        : "Anchor commitment prepared",
      message: cleanTxHash
        ? `${report.title} recorded on ${targetNetwork} (${cleanTxHash.slice(0, 12)}…).`
        : `${report.title} is prepared with SHA-256 ${report.sha256Hex.slice(0, 12)}…; submit a signed txHash to confirm on-chain.`,
      category: "Cardano",
    });

    saveStore(store);
    res.json({
      report,
      validatorAddress: cardanoStatus.registryAddressPreview,
      validatorHash: report.policyId,
      requiresWalletSubmission: !cleanTxHash,
    });
  },
);

app.post("/api/reports/:id/revoke", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  if (report.authorId !== req.user!.id && !report.authorId.startsWith("seed-")) {
    res
      .status(403)
      .json({ error: "Only the report author can revoke this commitment." });
    return;
  }
  report.commitmentStatus = "Revoked";
  for (const l of store.listings) {
    if (l.reportId === report.id) {
      l.commitmentStatus = "Revoked";
    }
  }
  store.transactions.unshift({
    id: newId("tx"),
    kind: "CommitmentRevoke",
    userId: req.user!.id,
    summary: `Revoked commitment for ${report.ticker} (${report.id}) while preserving immutable SHA-256`,
    amountAda: 0,
    sha256Hex: report.sha256Hex,
    cardanoTxHash: report.cardanoTxHash,
    network: req.user!.defaultNetwork,
    status: "Recorded",
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.json({ report });
});

// Independent cryptographic verification
app.post("/api/verify", (req, res) => {
  const store = getStore();
  const { reportId, rawPayload, expectedSha256Hex } = req.body ?? {};

  const report = reportId
    ? store.reports.find((r) => r.id === String(reportId))
    : undefined;

  const targetPayload =
    typeof rawPayload === "string" && rawPayload.length > 0
      ? rawPayload
      : report?.canonicalPayload;

  if (!targetPayload) {
    res.status(400).json({
      error: "Provide either a valid reportId or rawPayload text to verify.",
    });
    return;
  }

  const computedSha256Hex = sha256Hex(targetPayload);
  const referenceHash =
    typeof expectedSha256Hex === "string" && expectedSha256Hex.trim()
      ? expectedSha256Hex.trim().toLowerCase()
      : report?.sha256Hex ?? null;

  const verified = referenceHash ? computedSha256Hex === referenceHash : false;
  res.json({
    verified,
    computedSha256Hex,
    committedSha256Hex: referenceHash,
    reportId: report?.id ?? null,
    commitmentStatus: report?.commitmentStatus ?? null,
    cardanoTxHash: report?.cardanoTxHash ?? null,
  });
});

// AI Investment Research Assistant (server-side Gemini API across stocks, ETFs, funds, bonds & portfolios)
app.post("/api/ai/analyze", requireAuth, async (req: AuthedRequest, res) => {
  const store = getStore();
  const { ticker, prompt, saveAsReport, includePortfolio } = req.body ?? {};
  const cleanTicker = String(ticker ?? "").toUpperCase();
  const company = store.companies.find((c) => c.ticker === cleanTicker);
  const asset = store.investmentAssets.find((a) => a.ticker === cleanTicker);
  if (!company && !asset) {
    res.status(400).json({ error: "Select a valid company or investment asset first." });
    return;
  }
  const cleanPrompt = String(prompt ?? "").trim();
  if (!cleanPrompt) {
    res.status(400).json({ error: "Enter a research question or prompt." });
    return;
  }

  let portfolioSummary: string | null = null;
  if (includePortfolio) {
    const overview = buildPortfolioOverview(req.user!.id);
    portfolioSummary = `Total Value: $${overview.summary.totalInvestmentValueUsd.toFixed(2)}, Available Cash: $${overview.summary.availableCashUsd.toFixed(2)}, ROI: ${overview.summary.overallRoiPct}%, Holdings: ${overview.holdings.map((h) => `${h.ticker} (${h.quantity} units, $${h.currentHoldingValueUsd})`).join(", ") || "None"}`;
  }

  try {
    const analysis = await generateResearchWithGemini({
      company,
      asset,
      prompt: cleanPrompt,
      portfolioSummary,
    });

    const targetName = company?.name ?? asset?.name ?? cleanTicker;
    const reportingPeriod = company?.reportingPeriod ?? asset?.dataAsOfDate ?? "Latest Snapshot";
    const dataSource = company?.dataSource ?? asset?.dataSource ?? "InvestIQ Reference Dataset";

    let savedReport: ResearchReport | null = null;
    if (saveAsReport) {
      const id = newId("rep");
      const createdAt = new Date().toISOString();
      const canonicalPayload = canonicalReportPayload({
        id,
        ticker: cleanTicker,
        title: analysis.title,
        authorName: req.user!.name,
        rating: analysis.rating,
        targetPriceUsd: analysis.targetPriceUsd,
        executiveSummary: analysis.executiveSummary,
        valuationThesis: analysis.valuationThesis,
        riskFactors: analysis.riskFactors,
        createdAt,
      });
      const cardanoStatus = await getCardanoStatus(
        store.adminConfig.platformCardanoNetwork,
      );
      savedReport = {
        id,
        ticker: cleanTicker,
        companyName: targetName,
        title: analysis.title,
        category: "Equity Research",
        coveragePeriod: reportingPeriod,
        authorId: req.user!.id,
        authorName: req.user!.name,
        authorCredentialHex:
          "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        createdAt,
        rating: analysis.rating,
        targetPriceUsd: analysis.targetPriceUsd,
        executiveSummary: analysis.executiveSummary,
        valuationThesis: analysis.valuationThesis,
        whatItInvestigates: analysis.executiveSummary,
        questionsAnswered: [cleanPrompt],
        sourcesUsed: analysis.sourcesCited.length > 0 ? analysis.sourcesCited : [dataSource],
        deliverables: [
          "AI-assisted research brief",
          "Canonical JSON + SHA-256 fingerprint",
        ],
        riskFactors: analysis.riskFactors,
        attachmentName: null,
        attachmentMime: null,
        attachmentTextPreview: null,
        attachmentSha256Hex: null,
        canonicalPayload,
        sha256Hex: sha256Hex(canonicalPayload),
        commitmentStatus: "Prepared",
        cardanoTxHash: null,
        policyId:
          cardanoStatus.validators.find((v) =>
            v.title.includes("research_registry.mint"),
          )?.hash ?? null,
        registryAddress: cardanoStatus.registryAddressPreview,
      };
      store.reports.unshift(savedReport);
      pushNotification(store, {
        userId: req.user!.id,
        title: "AI research note saved",
        message: `Saved verifiable report for ${cleanTicker} (${savedReport.sha256Hex.slice(0, 12)}…).`,
        category: "Research",
      });
      saveStore(store);
    }

    res.json({ analysis, savedReport });
  } catch (err) {
    const statusCode =
      (err as { statusCode?: number }).statusCode ||
      (err as { status?: number }).status ||
      500;
    res.status(statusCode).json({
      error:
        err instanceof Error
          ? err.message
          : "Gemini research synthesis failed.",
    });
  }
});

// Premium Research Marketplace & Provider Publishing
app.get("/api/marketplace/listings", (req, res) => {
  const store = getStore();
  const viewer = extractAuthUser(req);
  const listings = store.listings.filter(
    (l) => l.published || (viewer && l.providerId === viewer.id),
  );
  res.json({ listings });
});

app.post(
  "/api/marketplace/listings",
  requireAuth,
  async (req: AuthedRequest, res) => {
    try {
      const store = getStore();
      const {
        title,
        ticker,
        category,
        executiveSummary,
        description,
        coveragePeriod,
        priceAda,
        deliveryTerms,
        deliveryWindowHours,
        sourcesUsed,
        questionsAnswered,
        attachment,
        providerAddress,
        published,
      } = req.body ?? {};

      const company = store.companies.find(
        (c) => c.ticker === String(ticker ?? "").toUpperCase(),
      );
      if (!company) {
        res.status(400).json({ error: "Select a supported company ticker." });
        return;
      }

      const cleanTitle = String(title ?? "").trim();
      const cleanExec = String(executiveSummary ?? "").trim();
      const cleanDesc = String(description ?? "").trim();
      const cleanCoverage = String(coveragePeriod ?? "").trim() || company.reportingPeriod;
      const numericAda = Number(priceAda);
      const windowHours = Math.max(1, Math.min(720, Number(deliveryWindowHours) || 24));

      if (!cleanTitle || !cleanExec || !cleanDesc) {
        res.status(400).json({
          error: "Report title, executive summary, and description are required.",
        });
        return;
      }
      if (!Number.isFinite(numericAda) || numericAda < 1 || numericAda > 100000) {
        res.status(400).json({ error: "Price must be between 1 and 100,000 ADA." });
        return;
      }

      const parsedAttachment = validateUploadAttachment(attachment);
      const reportId = newId("rep");
      const listingId = newId("listing");
      const createdAt = new Date().toISOString();
      const cleanCategoryVal = cleanCategory(category);

      const cleanQuestions = Array.isArray(questionsAnswered)
        ? questionsAnswered.map((q) => String(q).trim()).filter(Boolean)
        : [
            `What does ${company.name} report in ${cleanCoverage}?`,
            `What key risks affect ${company.ticker}?`,
          ];
      const cleanSources = Array.isArray(sourcesUsed)
        ? sourcesUsed.map((s) => String(s).trim()).filter(Boolean)
        : [company.dataSource];

      const canonicalPayload = canonicalReportPayload({
        id: reportId,
        ticker: company.ticker,
        title: cleanTitle,
        authorName: req.user!.name,
        rating: "Outperform",
        targetPriceUsd: company.priceUsd,
        executiveSummary: cleanExec,
        valuationThesis: cleanDesc,
        riskFactors: company.riskFactors,
        createdAt,
      });
      const digest = sha256Hex(canonicalPayload);
      const cardanoStatus = await getCardanoStatus("preprod");

      const report: ResearchReport = {
        id: reportId,
        ticker: company.ticker,
        companyName: company.name,
        title: cleanTitle,
        category: cleanCategoryVal,
        coveragePeriod: cleanCoverage,
        authorId: req.user!.id,
        authorName: req.user!.name,
        authorCredentialHex:
          "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        createdAt,
        rating: "Outperform",
        targetPriceUsd: company.priceUsd,
        executiveSummary: cleanExec,
        valuationThesis: cleanDesc,
        whatItInvestigates: cleanDesc,
        questionsAnswered: cleanQuestions,
        sourcesUsed: cleanSources,
        deliverables: [
          parsedAttachment.name
            ? `Uploaded research document (${parsedAttachment.name})`
            : "Full structured research dossier",
          "Canonical JSON + SHA-256 verification fingerprint",
        ],
        riskFactors: company.riskFactors,
        attachmentName: parsedAttachment.name,
        attachmentMime: parsedAttachment.mime,
        attachmentTextPreview: parsedAttachment.preview,
        attachmentSha256Hex: parsedAttachment.sha256Hex,
        canonicalPayload,
        sha256Hex: digest,
        commitmentStatus: "Prepared",
        cardanoTxHash: null,
        policyId:
          cardanoStatus.validators.find((v) =>
            v.title.includes("research_registry.mint"),
          )?.hash ?? null,
        registryAddress: cardanoStatus.registryAddressPreview,
      };

      const cleanAddr =
        typeof providerAddress === "string" &&
        /^addr(_test)?1[0-9a-z]+$/.test(providerAddress.trim())
          ? providerAddress.trim()
          : "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t";

      const listing: MarketplaceListing = {
        id: listingId,
        reportId,
        ticker: company.ticker,
        companyName: company.name,
        category: cleanCategoryVal,
        title: cleanTitle,
        providerId: req.user!.id,
        providerName: req.user!.name,
        providerAddress: cleanAddr,
        providerCredentialHex:
          "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        priceAda: Math.round(numericAda),
        priceLovelace: String(Math.round(numericAda) * 1_000_000),
        reportSha256Hex: digest,
        summary: cleanExec,
        whatItInvestigates: cleanDesc,
        questionsAnswered: cleanQuestions,
        sourcesUsed: cleanSources,
        deliverables: report.deliverables,
        coveragePeriod: cleanCoverage,
        publishedAt: createdAt,
        deliveryTerms:
          typeof deliveryTerms === "string" && deliveryTerms.trim()
            ? deliveryTerms.trim()
            : `Provider delivers within ${windowHours} hours with verifiable SHA-256 proof; buyer may claim refund after expiry.`,
        deliveryWindowHours: windowHours,
        published: published !== false,
        featured: false,
        commitmentStatus: "Prepared",
        cardanoTxHash: null,
      };

      store.reports.unshift(report);
      store.listings.unshift(listing);
      pushNotification(store, {
        userId: req.user!.id,
        title: listing.published
          ? "Research listing published"
          : "Research draft created",
        message: `Generated canonical SHA-256 (${digest.slice(0, 12)}…) for "${listing.title}".`,
        category: "Marketplace",
      });
      saveStore(store);

      res.status(201).json({ listing, report });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : "Failed to create marketplace listing.",
      });
    }
  },
);

app.patch(
  "/api/marketplace/listings/:id/publish",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    const listing = store.listings.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    if (listing.providerId !== req.user!.id) {
      res
        .status(403)
        .json({ error: "Only the listing provider can change publish status." });
      return;
    }
    listing.published = Boolean(req.body?.published);
    saveStore(store);
    res.json({ listing });
  },
);

// Marketplace Orders (Buyer + Provider)
app.get("/api/marketplace/orders", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const orders = store.orders.filter((o) => o.buyerId === req.user!.id);
  res.json({ orders });
});

app.get(
  "/api/marketplace/provider/orders",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    const orders = store.orders.filter(
      (o) =>
        o.providerId === req.user!.id ||
        (o.providerId.startsWith("seed-") && o.buyerId === req.user!.id),
    );
    res.json({ orders });
  },
);

app.post(
  "/api/marketplace/orders",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const store = getStore();
    const { listingId, buyerAddress, expirySeconds, lockTxHash, network } =
      req.body ?? {};

    const targetNetwork: CardanoNetworkId = parseCardanoNetwork(
      network ?? req.user!.defaultNetwork,
    );
    if (targetNetwork === "mainnet") {
      res.status(503).json({
        error:
          "Mainnet escrow transactions are disabled: Mainnet validators and endpoints are not deployed. Switch to Cardano Preprod or Yaci DevKit.",
      });
      return;
    }

    const listing = store.listings.find((l) => l.id === String(listingId));
    if (!listing || !listing.published) {
      res
        .status(404)
        .json({ error: "Published marketplace listing not found." });
      return;
    }

    const cleanBuyerAddress =
      typeof buyerAddress === "string" &&
      buyerAddress.trim().startsWith("addr_test1")
        ? buyerAddress.trim()
        : "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t";

    const cardanoStatus = await getCardanoStatus(targetNetwork);
    const escrowAddress =
      cardanoStatus.escrowAddressPreview ??
      "addr_test1wqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t";

    const ttlSeconds = Math.max(
      30,
      Number(expirySeconds) || listing.deliveryWindowHours * 3600,
    );
    const now = new Date().toISOString();
    const cleanLockTx =
      typeof lockTxHash === "string" &&
      /^[0-9a-fA-F]{64}$/.test(lockTxHash.trim())
        ? lockTxHash.trim().toLowerCase()
        : null;

    const order: EscrowOrder = {
      id: newId("ord"),
      listingId: listing.id,
      listingTitle: listing.title,
      ticker: listing.ticker,
      buyerId: req.user!.id,
      buyerName: req.user!.name,
      buyerAddress: cleanBuyerAddress,
      buyerCredentialHex:
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      providerId: listing.providerId,
      providerName: listing.providerName,
      providerAddress: listing.providerAddress,
      providerCredentialHex: listing.providerCredentialHex,
      priceAda: listing.priceAda,
      priceLovelace: listing.priceLovelace,
      reportSha256Hex: listing.reportSha256Hex,
      escrowAddress,
      network: targetNetwork,
      expiryPosix: Date.now() + ttlSeconds * 1000,
      state: "Locked",
      deliveryProofHash: null,
      deliveryNote: null,
      lockTxHash: cleanLockTx,
      deliveryTxHash: null,
      settlementTxHash: null,
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(order);
    store.transactions.unshift({
      id: newId("tx"),
      kind: "EscrowLock",
      userId: req.user!.id,
      summary: `Locked ${listing.priceAda} ADA (${targetNetwork}) in escrow for ${listing.ticker} research`,
      amountAda: listing.priceAda,
      sha256Hex: listing.reportSha256Hex,
      cardanoTxHash: cleanLockTx,
      network: targetNetwork,
      status: cleanLockTx ? "ConfirmedOnChain" : "UnsignedTxPrepared",
      createdAt: now,
    });

    pushNotification(store, {
      userId: req.user!.id,
      title: "Escrow order created",
      message: `Locked ${listing.priceAda} ADA (${targetNetwork}) for "${listing.title}".`,
      category: "Marketplace",
    });
    if (!listing.providerId.startsWith("seed-") && listing.providerId !== req.user!.id) {
      pushNotification(store, {
        userId: listing.providerId,
        title: "New escrow order received",
        message: `${req.user!.name} locked ${listing.priceAda} ADA for "${listing.title}". Submit delivery proof before expiry.`,
        category: "Marketplace",
      });
    }

    saveStore(store);
    res.status(201).json({ order });
  },
);

app.post(
  "/api/marketplace/orders/:id/deliver",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: "Escrow order not found." });
      return;
    }
    const isAuthorizedProvider =
      order.providerId === req.user!.id ||
      (order.providerId.startsWith("seed-") && order.buyerId === req.user!.id);
    if (!isAuthorizedProvider) {
      res
        .status(403)
        .json({ error: "Only the authorized research provider can submit delivery proof." });
      return;
    }
    if (order.state !== "Locked") {
      res.status(409).json({
        error: `Cannot mark delivered from state "${order.state}".`,
      });
      return;
    }

    const { proofSha256Hex, deliveryTxHash, deliveryNote } = req.body ?? {};
    const proof =
      typeof proofSha256Hex === "string" &&
      /^[0-9a-fA-F]{64}$/.test(proofSha256Hex.trim())
        ? proofSha256Hex.trim().toLowerCase()
        : order.reportSha256Hex;

    const cleanTx =
      typeof deliveryTxHash === "string" &&
      /^[0-9a-fA-F]{64}$/.test(deliveryTxHash.trim())
        ? deliveryTxHash.trim().toLowerCase()
        : null;

    order.state = "Delivered";
    order.deliveryProofHash = proof;
    order.deliveryNote =
      typeof deliveryNote === "string" && deliveryNote.trim()
        ? deliveryNote.trim()
        : "Report delivered with matching SHA-256 fingerprint.";
    order.deliveryTxHash = cleanTx;
    order.updatedAt = new Date().toISOString();

    store.transactions.unshift({
      id: newId("tx"),
      kind: "EscrowDeliver",
      userId: req.user!.id,
      summary: `Delivery proof recorded (${proof.slice(0, 12)}…) for ${order.ticker}`,
      amountAda: 0,
      sha256Hex: proof,
      cardanoTxHash: cleanTx,
      network: order.network,
      status: cleanTx ? "ConfirmedOnChain" : "Recorded",
      createdAt: order.updatedAt,
    });

    pushNotification(store, {
      userId: order.buyerId,
      title: "Research report delivered",
      message: `${order.providerName} submitted delivery proof for "${order.listingTitle}". Review and approve payment release.`,
      category: "Marketplace",
    });

    saveStore(store);
    res.json({ order });
  },
);

app.post(
  "/api/marketplace/orders/:id/approve",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    const order = store.orders.find(
      (o) => o.id === req.params.id && o.buyerId === req.user!.id,
    );
    if (!order) {
      res.status(404).json({ error: "Escrow order not found." });
      return;
    }
    if (order.state === "Released" || order.state === "Refunded") {
      res.status(409).json({
        error: `Double settlement blocked: escrow already settled (${order.state}).`,
      });
      return;
    }
    if (order.state !== "Delivered") {
      res.status(409).json({
        error:
          "Provider delivery proof is required before releasing escrow funds.",
      });
      return;
    }

    const { settlementTxHash } = req.body ?? {};
    const cleanTx =
      typeof settlementTxHash === "string" &&
      /^[0-9a-fA-F]{64}$/.test(settlementTxHash.trim())
        ? settlementTxHash.trim().toLowerCase()
        : null;

    order.state = "Released";
    order.settlementTxHash = cleanTx;
    order.updatedAt = new Date().toISOString();

    store.transactions.unshift({
      id: newId("tx"),
      kind: "EscrowRelease",
      userId: req.user!.id,
      summary: `Approved & released ${order.priceAda} ADA to ${order.providerName}`,
      amountAda: order.priceAda,
      sha256Hex: order.deliveryProofHash,
      cardanoTxHash: cleanTx,
      network: order.network,
      status: cleanTx ? "ConfirmedOnChain" : "Recorded",
      createdAt: order.updatedAt,
    });

    if (!order.providerId.startsWith("seed-") && order.providerId !== req.user!.id) {
      pushNotification(store, {
        userId: order.providerId,
        title: "Escrow payment released",
        message: `${order.buyerName} approved delivery and released ${order.priceAda} ADA for "${order.listingTitle}".`,
        category: "Marketplace",
      });
    }

    saveStore(store);
    res.json({ order });
  },
);

app.post(
  "/api/marketplace/orders/:id/refund",
  requireAuth,
  (req: AuthedRequest, res) => {
    const store = getStore();
    const order = store.orders.find(
      (o) => o.id === req.params.id && o.buyerId === req.user!.id,
    );
    if (!order) {
      res.status(404).json({ error: "Escrow order not found." });
      return;
    }
    if (order.state === "Released" || order.state === "Refunded") {
      res.status(409).json({
        error: `Double settlement blocked: escrow already settled (${order.state}).`,
      });
      return;
    }
    if (Date.now() < order.expiryPosix) {
      res.status(409).json({
        error: `Escrow refund locked until expiry (${new Date(order.expiryPosix).toISOString()}).`,
      });
      return;
    }

    const { settlementTxHash } = req.body ?? {};
    const cleanTx =
      typeof settlementTxHash === "string" &&
      /^[0-9a-fA-F]{64}$/.test(settlementTxHash.trim())
        ? settlementTxHash.trim().toLowerCase()
        : null;

    order.state = "Refunded";
    order.settlementTxHash = cleanTx;
    order.updatedAt = new Date().toISOString();

    store.transactions.unshift({
      id: newId("tx"),
      kind: "EscrowRefund",
      userId: req.user!.id,
      summary: `Claimed post-expiry refund of ${order.priceAda} ADA for ${order.ticker}`,
      amountAda: order.priceAda,
      sha256Hex: order.reportSha256Hex,
      cardanoTxHash: cleanTx,
      network: order.network,
      status: cleanTx ? "ConfirmedOnChain" : "Recorded",
      createdAt: order.updatedAt,
    });

    saveStore(store);
    res.json({ order });
  },
);

// Transaction History
app.get("/api/transactions", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const transactions = store.transactions.filter(
    (t) => t.userId === req.user!.id,
  );
  res.json({ transactions });
});

// Investment Discovery Catalogue, Live Market Quotes, Portfolio, Wallet Deposits & Withdrawals
app.get("/api/investments/quotes", async (req, res) => {
  const force = req.query.force === "1";
  const snapshot = await syncLiveMarketQuotes(force);
  const store = getStore();
  res.json({
    ...snapshot,
    platformNetwork: store.adminConfig.platformCardanoNetwork,
  });
});

app.get("/api/investments/catalogue", async (req, res) => {
  const marketSnap = await syncLiveMarketQuotes();
  const store = getStore();
  const q = String(req.query.q ?? "").trim().toLowerCase();
  const assetType = String(req.query.assetType ?? "").trim();
  const market = String(req.query.market ?? "").trim();
  const availability = String(req.query.availability ?? "").trim();
  const sort = String(req.query.sort ?? "default").trim();

  let assets = [...store.investmentAssets];
  if (assetType && assetType !== "All") {
    assets = assets.filter((a) => a.assetType === assetType);
  }
  if (market && market !== "All") {
    assets = assets.filter((a) => a.market === market);
  }
  if (availability === "Tradable") {
    assets = assets.filter((a) => a.tradableStatus === "WalletTradeAvailable");
  } else if (availability === "ResearchOnly") {
    assets = assets.filter((a) => a.tradableStatus === "ResearchOnly");
  }
  if (q) {
    assets = assets.filter(
      (a) =>
        a.ticker.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.sector.toLowerCase().includes(q) ||
        a.assetType.toLowerCase().includes(q),
    );
  }

  if (sort === "price_asc") {
    assets.sort((a, b) => a.priceUsd - b.priceUsd);
  } else if (sort === "price_desc") {
    assets.sort((a, b) => b.priceUsd - a.priceUsd);
  } else if (sort === "change_desc") {
    assets.sort((a, b) => b.changePct24h - a.changePct24h);
  } else if (sort === "change_asc") {
    assets.sort((a, b) => a.changePct24h - b.changePct24h);
  }

  res.json({
    assets,
    adaUsdPrice: marketSnap.adaUsdPrice,
    platformNetwork: store.adminConfig.platformCardanoNetwork,
    marketData: {
      source: marketSnap.source,
      asOf: marketSnap.asOf,
      isLive: marketSnap.isLive,
      liveTickerCount: marketSnap.liveTickerCount,
      totalTickerCount: marketSnap.totalTickerCount,
    },
  });
});

app.get("/api/investments/portfolio", requireAuth, async (req: AuthedRequest, res) => {
  await syncLiveMarketQuotes();
  res.json(buildPortfolioOverview(req.user!.id));
});

app.post("/api/investments/deposit-wallet", requireAuth, async (req: AuthedRequest, res) => {
  try {
    await syncLiveMarketQuotes();
    const { walletAddress, walletNetworkId, amountAda, txHash } = req.body ?? {};
    const result = depositFromConnectedWallet({
      userId: req.user!.id,
      walletAddress: String(walletAddress ?? ""),
      walletNetworkId:
        typeof walletNetworkId === "number" ? walletNetworkId : undefined,
      amountAda: Number(amountAda),
      txHash: typeof txHash === "string" ? txHash : null,
    });
    res.status(201).json({
      ...result,
      portfolio: buildPortfolioOverview(req.user!.id),
    });
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : "Failed to credit deposit from connected Cardano wallet.",
    });
  }
});

app.post("/api/investments/buy", requireAuth, async (req: AuthedRequest, res) => {
  try {
    await syncLiveMarketQuotes();
    const { ticker, quantity, amountUsd, walletAddress, walletNetworkId } =
      req.body ?? {};
    const result = await executeBuyOrder({
      userId: req.user!.id,
      ticker: String(ticker ?? ""),
      walletAddress: String(walletAddress ?? ""),
      walletNetworkId:
        typeof walletNetworkId === "number" ? walletNetworkId : undefined,
      quantity: quantity !== undefined ? Number(quantity) : undefined,
      amountUsd: amountUsd !== undefined ? Number(amountUsd) : undefined,
    });
    res.status(201).json({
      ...result,
      portfolio: buildPortfolioOverview(req.user!.id),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Buy order failed.",
    });
  }
});

app.post("/api/investments/sell", requireAuth, async (req: AuthedRequest, res) => {
  try {
    await syncLiveMarketQuotes();
    const { ticker, quantity } = req.body ?? {};
    const result = await executeSellOrder({
      userId: req.user!.id,
      ticker: String(ticker ?? ""),
      quantity: Number(quantity),
    });
    res.json({
      ...result,
      portfolio: buildPortfolioOverview(req.user!.id),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Sell order failed.",
    });
  }
});

app.post("/api/investments/simulate-settlement", requireAuth, async (req: AuthedRequest, res) => {
  await syncLiveMarketQuotes();
  const result = simulateSettlementForUser(req.user!.id);
  res.json({
    ...result,
    portfolio: buildPortfolioOverview(req.user!.id),
  });
});

app.post("/api/investments/withdraw", requireAuth, async (req: AuthedRequest, res) => {
  try {
    await syncLiveMarketQuotes();
    const { amountUsd, walletAddress, walletNetworkId, txHash } = req.body ?? {};
    const result = requestWalletWithdrawal({
      userId: req.user!.id,
      walletAddress: String(walletAddress ?? ""),
      walletNetworkId:
        typeof walletNetworkId === "number" ? walletNetworkId : undefined,
      amountUsd: Number(amountUsd),
      txHash: typeof txHash === "string" ? txHash : null,
    });
    res.status(201).json({
      ...result,
      portfolio: buildPortfolioOverview(req.user!.id),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Withdrawal failed.",
    });
  }
});

// Unknown Link & Investment Scam Verification (SSRF-hardened + rate-limited)
const linkCheckRateMap = new Map<string, { count: number; resetAt: number }>();

app.post("/api/verify-investment", async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const bucket = linkCheckRateMap.get(clientIp);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= 20) {
      res.status(429).json({
        error: "Rate limit exceeded for link verification checks. Please wait a minute and retry.",
      });
      return;
    }
    bucket.count += 1;
  } else {
    linkCheckRateMap.set(clientIp, { count: 1, resetAt: now + 60_000 });
  }

  try {
    const viewer = extractAuthUser(req);
    const { url, context } = req.body ?? {};
    const record = await verifyInvestmentLink({
      url: String(url ?? ""),
      context: typeof context === "string" ? context : undefined,
      userId: viewer?.id ?? null,
    });
    res.json({ report: record });
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : "Unable to verify submitted investment URL.",
    });
  }
});

app.get("/api/verify-investment/history", requireAuth, (req: AuthedRequest, res) => {
  const store = getStore();
  const checks = store.scamChecks.filter((c) => c.userId === req.user!.id);
  res.json({ checks });
});

// Protected Admin Portal Routes (INADMIN — separate session & strict auth)
app.get("/api/admin/status", (_req, res) => {
  res.json(getAdminSetupState());
});

app.post("/api/admin/bootstrap", (req, res) => {
  try {
    const { identifier, password } = req.body ?? {};
    const result = bootstrapAdminPassword({
      identifier: String(identifier ?? ""),
      password: String(password ?? ""),
    });
    res.status(201).json(result);
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode || 400;
    res.status(code).json({
      error: err instanceof Error ? err.message : "Failed to initialize admin credentials.",
    });
  }
});

app.post("/api/admin/login", (req, res) => {
  try {
    const { identifier, password } = req.body ?? {};
    const result = loginAdmin(req, {
      identifier: String(identifier ?? ""),
      password: String(password ?? ""),
    });
    res.json(result);
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode || 401;
    res.status(code).json({
      error: err instanceof Error ? err.message : "Admin authentication failed.",
    });
  }
});

app.post("/api/admin/change-password", requireAdminAuth, (req, res) => {
  try {
    const { currentPassword, newPassword, newIdentifier } = req.body ?? {};
    const result = rotateAdminPassword({
      currentPassword: String(currentPassword ?? ""),
      newPassword: String(newPassword ?? ""),
      newIdentifier:
        typeof newIdentifier === "string" && newIdentifier.trim()
          ? newIdentifier
          : undefined,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to update admin credentials.",
    });
  }
});

app.post("/api/admin/reset", requireAdminAuth, (req, res) => {
  try {
    const { currentPassword } = req.body ?? {};
    resetAdminPortal({ currentPassword: String(currentPassword ?? "") });
    res.json({ ok: true, status: getAdminSetupState() });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to reset admin portal.",
    });
  }
});

app.get("/api/admin/overview", requireAdminAuth, async (_req, res) => {
  const overview = await buildAdminOverview();
  res.json(overview);
});

app.get("/api/admin/users", requireAdminAuth, (req, res) => {
  const q = String(req.query.q ?? "");
  res.json({ users: buildAdminUsersList(q) });
});

app.patch("/api/admin/settings", requireAdminAuth, async (req, res) => {
  try {
    const { platformCardanoNetwork, marketDataNotice } = req.body ?? {};
    const nextConfig = updateAdminPlatformSettings({
      platformCardanoNetwork,
      marketDataNotice,
    });
    const cardanoStatus = await getCardanoStatus(
      nextConfig.platformCardanoNetwork,
    );
    res.json({ platformConfig: nextConfig, cardanoStatus });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to update platform settings.",
    });
  }
});

app.post("/api/admin/quotes/refresh", requireAdminAuth, async (_req, res) => {
  const snapshot = await syncLiveMarketQuotes(true);
  res.json(snapshot);
});

app.post("/api/admin/reports", requireAdminAuth, async (req, res) => {
  try {
    const store = getStore();
    const {
      ticker,
      title,
      category,
      coveragePeriod,
      rating,
      targetPriceUsd,
      executiveSummary,
      valuationThesis,
      riskFactors,
      attachment,
    } = req.body ?? {};

    const company = store.companies.find(
      (c) => c.ticker === String(ticker ?? "").toUpperCase(),
    );
    if (!company) {
      res.status(400).json({ error: "Valid company ticker is required." });
      return;
    }
    if (!title || !executiveSummary || !valuationThesis) {
      res.status(400).json({
        error: "Title, executiveSummary, and valuationThesis are required.",
      });
      return;
    }

    const parsedAttachment = validateUploadAttachment(attachment);
    const id = newId("rep");
    const createdAt = new Date().toISOString();
    const cleanRating: ResearchReport["rating"] =
      rating === "Underperform" || rating === "Neutral" ? rating : "Outperform";
    const cleanRisks = Array.isArray(riskFactors)
      ? riskFactors.map((r) => String(r).trim()).filter(Boolean)
      : company.riskFactors;

    const canonicalPayload = canonicalReportPayload({
      id,
      ticker: company.ticker,
      title: String(title).trim(),
      authorName: "InvestIQ Admin Research Desk",
      rating: cleanRating,
      targetPriceUsd: Number(targetPriceUsd) || company.priceUsd,
      executiveSummary: String(executiveSummary).trim(),
      valuationThesis: String(valuationThesis).trim(),
      riskFactors: cleanRisks,
      createdAt,
    });
    const cardanoStatus = await getCardanoStatus(
      store.adminConfig.platformCardanoNetwork,
    );
    const report: ResearchReport = {
      id,
      ticker: company.ticker,
      companyName: company.name,
      title: String(title).trim(),
      category: cleanCategory(category),
      coveragePeriod:
        typeof coveragePeriod === "string" && coveragePeriod.trim()
          ? coveragePeriod.trim()
          : company.reportingPeriod,
      authorId: "admin",
      authorName: "InvestIQ Admin Research Desk",
      authorCredentialHex:
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      createdAt,
      rating: cleanRating,
      targetPriceUsd: Number(targetPriceUsd) || company.priceUsd,
      executiveSummary: String(executiveSummary).trim(),
      valuationThesis: String(valuationThesis).trim(),
      whatItInvestigates: String(executiveSummary).trim(),
      questionsAnswered: [
        `What drives ${company.name}'s revenue and cash flow?`,
        `What are the key business risks facing ${company.ticker}?`,
      ],
      sourcesUsed: [company.dataSource],
      deliverables: [
        "Admin-published research dossier",
        "Canonical JSON + SHA-256 verification fingerprint",
      ],
      riskFactors: cleanRisks,
      attachmentName: parsedAttachment.name,
      attachmentMime: parsedAttachment.mime,
      attachmentTextPreview: parsedAttachment.preview,
      attachmentSha256Hex: parsedAttachment.sha256Hex,
      canonicalPayload,
      sha256Hex: sha256Hex(canonicalPayload),
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
      policyId:
        cardanoStatus.validators.find((v) =>
          v.title.includes("research_registry.mint"),
        )?.hash ?? null,
      registryAddress: cardanoStatus.registryAddressPreview,
    };
    store.reports.unshift(report);
    saveStore(store);
    res.status(201).json({ report });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to publish admin research note.",
    });
  }
});

app.post("/api/admin/reports/:id/anchor", requireAdminAuth, async (req, res) => {
  const store = getStore();
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: "Report not found." });
    return;
  }
  const targetNetwork = store.adminConfig.platformCardanoNetwork;
  const { cardanoTxHash } = req.body ?? {};
  const cleanTxHash =
    typeof cardanoTxHash === "string" &&
    /^[0-9a-fA-F]{64}$/.test(cardanoTxHash.trim())
      ? cardanoTxHash.trim().toLowerCase()
      : null;

  const cardanoStatus = await getCardanoStatus(targetNetwork);
  if (cleanTxHash) {
    report.commitmentStatus = "Anchored";
    report.cardanoTxHash = cleanTxHash;
  }
  report.registryAddress = cardanoStatus.registryAddressPreview;
  report.policyId =
    cardanoStatus.validators.find((v) =>
      v.title.includes("research_registry.mint"),
    )?.hash ?? report.policyId;

  store.transactions.unshift({
    id: newId("tx"),
    kind: "CommitmentAnchor",
    userId: "admin",
    summary: `Admin ${cleanTxHash ? "anchored" : "prepared"} SHA-256 commitment for ${report.ticker} (${report.sha256Hex.slice(0, 12)}…)`,
    amountAda: 2,
    sha256Hex: report.sha256Hex,
    cardanoTxHash: cleanTxHash,
    network: targetNetwork,
    status: cleanTxHash ? "ConfirmedOnChain" : "UnsignedTxPrepared",
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.json({ report });
});

app.post("/api/admin/reports/:id/revoke", requireAdminAuth, (req, res) => {
  const store = getStore();
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: "Report not found." });
    return;
  }
  report.commitmentStatus = "Revoked";
  store.transactions.unshift({
    id: newId("tx"),
    kind: "CommitmentRevoke",
    userId: "admin",
    summary: `Admin revoked commitment for ${report.ticker} (${report.id})`,
    amountAda: 0,
    sha256Hex: report.sha256Hex,
    cardanoTxHash: report.cardanoTxHash,
    network: store.adminConfig.platformCardanoNetwork,
    status: "Recorded",
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.json({ report });
});

// Cardano Infrastructure & Live Chain Inspection (Strict Network Isolation)
app.get("/api/cardano/status", async (req, res) => {
  const store = getStore();
  const network = req.query.network
    ? parseCardanoNetwork(req.query.network)
    : store.adminConfig.platformCardanoNetwork;
  const status = await getCardanoStatus(network);
  res.json(status);
});

app.get("/api/cardano/tx/:txHash", async (req, res) => {
  const txHash = String(req.params.txHash).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(txHash)) {
    res.status(400).json({ error: "Invalid 64-character hex Cardano txHash." });
    return;
  }
  const network = req.query.network
    ? parseCardanoNetwork(req.query.network)
    : getStore().adminConfig.platformCardanoNetwork;
  const result = await queryChainEndpoint(`txs/${txHash}`, network);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ source: result.source, tx: result.data });
});

app.get("/api/cardano/address/:address/utxos", async (req, res) => {
  const address = String(req.params.address).trim();
  if (!/^addr(_test)?1[0-9a-z]+$/.test(address)) {
    res.status(400).json({ error: "Invalid Cardano bech32 address." });
    return;
  }
  const network = req.query.network
    ? parseCardanoNetwork(req.query.network)
    : getStore().adminConfig.platformCardanoNetwork;
  if (network === "mainnet" && address.startsWith("addr_test1")) {
    res.status(400).json({
      error: "Testnet address (addr_test1...) cannot be queried on Mainnet.",
    });
    return;
  }
  if (network !== "mainnet" && address.startsWith("addr1")) {
    res.status(400).json({
      error: `Mainnet address (addr1...) does not belong to ${network}.`,
    });
    return;
  }

  const result = await queryChainEndpoint(
    `addresses/${address}/utxos`,
    network,
  );
  if (result.ok) {
    res.json({ source: result.source, utxos: result.data });
    return;
  }
  const kupo = await queryKupoUtxos(address, network);
  if (kupo.ok) {
    res.json({ source: kupo.source, utxos: kupo.data });
    return;
  }
  res.status(result.status).json({ error: result.error });
});

app.get("/api/cardano/protocol-params", async (req, res) => {
  const network = req.query.network
    ? parseCardanoNetwork(req.query.network)
    : getStore().adminConfig.platformCardanoNetwork;
  const result = await queryOgmiosProtocolParams(network);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ source: result.source, protocolParameters: result.data });
});

app.post("/api/cardano/submit", requireAuth, async (req, res) => {
  const signedTxCborHex = String(req.body?.signedTxCborHex ?? "")
    .trim()
    .toLowerCase();
  if (!/^[0-9a-f]+$/.test(signedTxCborHex) || signedTxCborHex.length % 2 !== 0) {
    res
      .status(400)
      .json({ error: "Valid even-length hex CBOR signedTxCborHex is required." });
    return;
  }
  const network = req.body?.network
    ? parseCardanoNetwork(req.body.network)
    : getStore().adminConfig.platformCardanoNetwork;
  const result = await submitCardanoTxCbor(signedTxCborHex, network);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ source: result.source, txHash: result.txHash });
});

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`InvestIQ server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
