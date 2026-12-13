import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export type PrimaryActivity = "Analyse" | "Invest" | "Verify";
export type CardanoNetworkId = "preprod" | "mainnet" | "devnet";

export const RESEARCH_CATEGORIES = [
  "Company Fundamentals",
  "Equity Research",
  "Financial Performance",
  "Executive and Ownership Research",
  "Industry and Competitor Analysis",
  "Risk Analysis",
  "Market Outlook",
] as const;

export type ResearchCategory = (typeof RESEARCH_CATEGORIES)[number];

export type QuarterlyMetric = {
  period: string;
  revenueUsdM: number;
  ebitdaUsdM: number;
  freeCashFlowUsdM: number;
};

export type Company = {
  ticker: string;
  name: string;
  sector: string;
  exchange: string;
  priceUsd: number;
  changePct24h: number;
  marketCapUsdB: number;
  peRatio: number;
  evEbitda: number;
  fcfYieldPct: number;
  grossMarginPct: number;
  roePct: number;
  debtToEquity: number;
  dividendYieldPct: number;
  summary: string;
  whatItDoes: string;
  foundedInfo: string;
  leadership: { name: string; role: string }[];
  ownership: {
    sharesOutstanding: string;
    publicFloat: string;
    avgDailyVolume: string;
    majorShareholders: { holder: string; stakeNote: string }[];
  };
  financialSummary: {
    revenue: string;
    netIncome: string;
    totalDebt: string;
    freeCashFlow: string;
  };
  competitors: string[];
  riskFactors: string[];
  recentDevelopments: string[];
  publicFilings: { label: string; period: string; source: string }[];
  dataSource: string;
  reportingPeriod: string;
  dataAsOfDate: string;
  thesisHighlights: string[];
  quarterly: QuarterlyMetric[];
};

export type AssetType =
  | "US Stock"
  | "International Stock"
  | "ETF"
  | "Index Fund"
  | "Bond / Fixed Income"
  | "Ecosystem Benchmark";

export type InvestmentAsset = {
  ticker: string;
  name: string;
  assetType: AssetType;
  market: "US" | "International" | "Global" | "Fixed Income" | "Digital Asset Research";
  sector: string;
  exchange: string;
  priceUsd: number;
  changePct24h: number;
  dividendYieldPct: number;
  expenseRatioPct: number | null;
  riskLevel: "Low" | "Moderate" | "Elevated" | "High";
  tradableStatus: "WalletTradeAvailable" | "ResearchOnly";
  supportsFractional: boolean;
  summary: string;
  keyHoldingsOrBusiness: string;
  dataSource: string;
  dataAsOfDate: string;
  priceDisclaimer: string;
};

export type InvestmentAccount = {
  userId: string;
  mode: "wallet" | "brokerage";
  settledCashUsd: number;
  unsettledCashUsd: number;
  reservedCashUsd: number;
  realizedProfitLossUsd: number;
  totalDepositedUsd: number;
  settledBalanceAda: number;
  totalDepositedAda: number;
  connectedWalletAddress: string | null;
  connectedWalletNetwork: CardanoNetworkId | null;
  updatedAt: string;
};

export type InvestmentHolding = {
  id: string;
  userId: string;
  ticker: string;
  name: string;
  assetType: AssetType;
  quantity: number;
  totalCostUsd: number;
  averagePurchasePriceUsd: number;
  updatedAt: string;
};

export type InvestmentTransaction = {
  id: string;
  userId: string;
  kind:
    | "Buy"
    | "Sell"
    | "WalletDeposit"
    | "Withdrawal"
    | "Settlement";
  ticker: string | null;
  assetName: string | null;
  quantity: number | null;
  unitPriceUsd: number | null;
  grossAmountUsd: number;
  feeUsd: number;
  netAmountUsd: number;
  paymentMethod: string;
  executionMode: "CardanoPreprod" | "CardanoMainnet" | "CardanoDevnet" | "LiveBrokerage";
  status:
    | "Settled"
    | "PendingSettlement"
    | "Pending"
    | "Completed"
    | "Failed";
  settlesAt: string | null;
  referenceId: string;
  notes: string;
  createdAt: string;
};

export type PortfolioSnapshot = {
  id: string;
  userId: string;
  timestamp: string;
  totalPortfolioValueUsd: number;
  holdingsValueUsd: number;
  cashBalanceUsd: number;
  totalCostBasisUsd: number;
  note: string;
};

export type WithdrawalRequest = {
  id: string;
  userId: string;
  amountUsd: number;
  feeUsd: number;
  netPayoutUsd: number;
  amountAda: number;
  destinationType: "CardanoWallet";
  destinationNetwork: CardanoNetworkId;
  destinationAddress: string;
  destinationLabel: string;
  txHash: string | null;
  status: "Pending" | "Completed" | "Failed";
  estimatedSettlement: string;
  createdAt: string;
  updatedAt: string;
};

export type VerificationStatusText =
  | "Verified against available official records."
  | "Appears legitimate, but further checks are needed."
  | "Suspicious — important warning signs found."
  | "Unverified — insufficient reliable evidence.";

export type ScamCheckRecord = {
  id: string;
  userId: string | null;
  submittedUrl: string;
  submittedContext: string;
  claimedCompany: string;
  identifiedOperator: string;
  regulatoryStatus: string;
  availableEvidence: string[];
  suspiciousIndicators: string[];
  inconsistencies: string[];
  sourcesChecked: string[];
  status: VerificationStatusText;
  assessmentSummary: string;
  checkedAt: string;
};

export type PlatformAdminConfig = {
  adminIdentifier: string;
  adminPasswordHash: string | null;
  adminPasswordSalt: string | null;
  adminClaimed: boolean;
  platformCardanoNetwork: CardanoNetworkId;
  brokerageMode: "wallet" | "live";
  marketDataNotice: string;
  updatedAt: string;
};

export type ResearchReport = {
  id: string;
  ticker: string;
  companyName: string;
  title: string;
  category: ResearchCategory;
  coveragePeriod: string;
  authorId: string;
  authorName: string;
  authorCredentialHex: string;
  createdAt: string;
  rating: "Outperform" | "Neutral" | "Underperform";
  targetPriceUsd: number;
  executiveSummary: string;
  valuationThesis: string;
  whatItInvestigates: string;
  questionsAnswered: string[];
  sourcesUsed: string[];
  deliverables: string[];
  riskFactors: string[];
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentTextPreview: string | null;
  attachmentSha256Hex: string | null;
  canonicalPayload: string;
  sha256Hex: string;
  commitmentStatus: "Prepared" | "Anchored" | "Revoked";
  cardanoTxHash: string | null;
  policyId: string | null;
  registryAddress: string | null;
};

export type MarketplaceListing = {
  id: string;
  reportId: string;
  ticker: string;
  companyName: string;
  category: ResearchCategory;
  title: string;
  providerId: string;
  providerName: string;
  providerAddress: string;
  providerCredentialHex: string;
  priceAda: number;
  priceLovelace: string;
  reportSha256Hex: string;
  summary: string;
  whatItInvestigates: string;
  questionsAnswered: string[];
  sourcesUsed: string[];
  deliverables: string[];
  coveragePeriod: string;
  publishedAt: string;
  deliveryTerms: string;
  deliveryWindowHours: number;
  published: boolean;
  featured: boolean;
  commitmentStatus: "Prepared" | "Anchored" | "Revoked";
  cardanoTxHash: string | null;
};

export type EscrowOrder = {
  id: string;
  listingId: string;
  listingTitle: string;
  ticker: string;
  buyerId: string;
  buyerName: string;
  buyerAddress: string;
  buyerCredentialHex: string;
  providerId: string;
  providerName: string;
  providerAddress: string;
  providerCredentialHex: string;
  priceAda: number;
  priceLovelace: string;
  reportSha256Hex: string;
  escrowAddress: string;
  network: CardanoNetworkId;
  expiryPosix: number;
  state: "Locked" | "Delivered" | "Released" | "Refunded";
  deliveryProofHash: string | null;
  deliveryNote: string | null;
  lockTxHash: string | null;
  deliveryTxHash: string | null;
  settlementTxHash: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LedgerTx = {
  id: string;
  kind:
    | "CommitmentAnchor"
    | "CommitmentRevoke"
    | "EscrowLock"
    | "EscrowDeliver"
    | "EscrowRelease"
    | "EscrowRefund";
  userId: string;
  summary: string;
  amountAda: number;
  sha256Hex: string | null;
  cardanoTxHash: string | null;
  network: string;
  status: "ConfirmedOnChain" | "UnsignedTxPrepared" | "Recorded";
  createdAt: string;
};

export type UserNotification = {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: "Research" | "Marketplace" | "Cardano" | "Account" | "Investments";
  read: boolean;
  createdAt: string;
};

export type UserAccount = {
  id: string;
  email: string;
  username: string;
  name: string;
  avatarUrl: string | null;
  primaryActivity: PrimaryActivity;
  passwordHash: string;
  passwordSalt: string;
  defaultNetwork: CardanoNetworkId;
  riskTolerance: "Conservative" | "Balanced" | "Growth";
  createdAt: string;
};

export type InvestIQStore = {
  users: UserAccount[];
  companies: Company[];
  investmentAssets: InvestmentAsset[];
  investmentAccounts: Record<string, InvestmentAccount>;
  holdings: InvestmentHolding[];
  investmentTransactions: InvestmentTransaction[];
  portfolioSnapshots: PortfolioSnapshot[];
  withdrawals: WithdrawalRequest[];
  scamChecks: ScamCheckRecord[];
  adminConfig: PlatformAdminConfig;
  reports: ResearchReport[];
  listings: MarketplaceListing[];
  orders: EscrowOrder[];
  transactions: LedgerTx[];
  notifications: UserNotification[];
  watchlist: Record<string, string[]>;
  recentReports: Record<string, string[]>;
};

export function canonicalReportPayload(input: {
  id: string;
  ticker: string;
  title: string;
  authorName: string;
  rating: string;
  targetPriceUsd: number;
  executiveSummary: string;
  valuationThesis: string;
  riskFactors: string[];
  createdAt: string;
}): string {
  return JSON.stringify({
    schema: "investiq.report.v1",
    id: input.id,
    ticker: input.ticker,
    title: input.title,
    authorName: input.authorName,
    rating: input.rating,
    targetPriceUsd: input.targetPriceUsd,
    executiveSummary: input.executiveSummary,
    valuationThesis: input.valuationThesis,
    riskFactors: input.riskFactors,
    createdAt: input.createdAt,
  });
}

export function sha256Hex(payload: string): string {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

const SEED_COMPANIES: Company[] = [
  {
    ticker: "NVDA",
    name: "NVIDIA Corporation",
    sector: "Semiconductors",
    exchange: "NASDAQ",
    priceUsd: 138.45,
    changePct24h: 1.84,
    marketCapUsdB: 3392,
    peRatio: 46.2,
    evEbitda: 38.7,
    fcfYieldPct: 2.15,
    grossMarginPct: 75.1,
    roePct: 112.4,
    debtToEquity: 0.17,
    dividendYieldPct: 0.03,
    summary:
      "Accelerated computing and AI data-center architecture leader supplying GPUs, networking (InfiniBand/Spectrum-X), and CUDA software stacks globally.",
    whatItDoes:
      "NVIDIA designs graphics processing units (GPUs), high-speed data-center networking hardware, and CUDA software libraries used to train AI models, run enterprise inference, power gaming PCs, and run autonomous vehicle simulation.",
    foundedInfo: "Founded in 1993 by Jensen Huang, Chris Malachowsky, and Curtis Priem; headquartered in Santa Clara, California.",
    leadership: [
      { name: "Jensen Huang", role: "Co-Founder, President & CEO" },
      { name: "Colette Kress", role: "Executive Vice President & CFO" },
      { name: "Jay Puri", role: "EVP, Worldwide Field Operations" },
      { name: "Debora Shoquist", role: "EVP, Operations" },
    ],
    ownership: {
      sharesOutstanding: "24.53B shares",
      publicFloat: "23.51B shares (~95.8% publicly floated)",
      avgDailyVolume: "~214M shares / day (30-day average)",
      majorShareholders: [
        { holder: "The Vanguard Group, Inc.", stakeNote: "Largest institutional holder (~8.7% per institutional ownership disclosures)" },
        { holder: "BlackRock, Inc.", stakeNote: "Major institutional index holder (~7.4% per institutional ownership disclosures)" },
        { holder: "Jensen Huang (CEO & Founder)", stakeNote: "Largest individual insider (~3.5% direct & trust holdings per shareholder proxy statement)" },
      ],
    },
    financialSummary: {
      revenue: "$130.50B (4-quarter trailing total)",
      netIncome: "$72.88B (trailing GAAP net income)",
      totalDebt: "$8.46B (long-term debt on balance sheet)",
      freeCashFlow: "$60.73B (4-quarter operating cash flow less capex)",
    },
    competitors: ["Advanced Micro Devices (AMD)", "Broadcom (custom AI ASICs)", "Intel Corporation", "Hyperscaler internal silicon (Google TPU, AWS Trainium)"],
    riskFactors: [
      "Customer concentration among top cloud hyperscalers building custom internal chips.",
      "Export control restrictions limiting high-bandwidth processor shipments to restricted regions.",
      "Advanced packaging (CoWoS) and HBM3e memory supply bottlenecks affecting quarterly delivery timing.",
    ],
    recentDevelopments: [
      "Full-rack Blackwell NVL72 data-center systems began volume shipments to cloud providers.",
      "Expanded NIM enterprise microservices software partnerships for production AI inference.",
    ],
    publicFilings: [
      { label: "Annual Financial Report", period: "FY2025", source: "Official Company Disclosures" },
      { label: "Quarterly Financial Report", period: "Q4 FY2025", source: "Official Company Disclosures" },
      { label: "Annual Shareholder Proxy Statement", period: "2025 Annual Meeting", source: "Official Company Disclosures" },
    ],
    dataSource: "Official Company Financial Reports & Shareholder Disclosures",
    reportingPeriod: "FY2025 (4 Trailing Quarters)",
    dataAsOfDate: "2025-02-26",
    thesisHighlights: [
      "Blackwell rack-scale ramp extends data-center gross margin durability above 73%.",
      "Full-stack CUDA + NIM enterprise inference layer deepens switching costs.",
      "Sovereign AI infrastructure procurement broadens customer concentration beyond hyperscalers.",
    ],
    quarterly: [
      { period: "Q1 FY25", revenueUsdM: 26044, ebitdaUsdM: 17420, freeCashFlowUsdM: 14930 },
      { period: "Q2 FY25", revenueUsdM: 30040, ebitdaUsdM: 19810, freeCashFlowUsdM: 13490 },
      { period: "Q3 FY25", revenueUsdM: 35082, ebitdaUsdM: 23140, freeCashFlowUsdM: 16790 },
      { period: "Q4 FY25", revenueUsdM: 39331, ebitdaUsdM: 25610, freeCashFlowUsdM: 15520 },
    ],
  },
  {
    ticker: "MSFT",
    name: "Microsoft Corporation",
    sector: "Enterprise Cloud",
    exchange: "NASDAQ",
    priceUsd: 446.2,
    changePct24h: 0.62,
    marketCapUsdB: 3318,
    peRatio: 34.8,
    evEbitda: 24.6,
    fcfYieldPct: 2.41,
    grossMarginPct: 69.4,
    roePct: 36.1,
    debtToEquity: 0.29,
    dividendYieldPct: 0.74,
    summary:
      "Enterprise cloud infrastructure, productivity suite, and enterprise AI copilot platform generating recurring high-margin free cash flow.",
    whatItDoes:
      "Microsoft sells cloud computing (Azure), workplace software (Microsoft 365, Teams), developer tools (GitHub), enterprise databases, LinkedIn, and Windows/Xbox ecosystems globally.",
    foundedInfo: "Founded in 1975 by Bill Gates and Paul Allen; headquartered in Redmond, Washington.",
    leadership: [
      { name: "Satya Nadella", role: "Chairman & CEO" },
      { name: "Amy Hood", role: "Executive Vice President & CFO" },
      { name: "Brad Smith", role: "Vice Chair & President" },
      { name: "Judson Althoff", role: "EVP & Chief Commercial Officer" },
    ],
    ownership: {
      sharesOutstanding: "7.43B shares",
      publicFloat: "7.42B shares (~99.8% publicly floated)",
      avgDailyVolume: "~19.8M shares / day",
      majorShareholders: [
        { holder: "The Vanguard Group, Inc.", stakeNote: "Largest institutional shareholder (~9.1% per institutional disclosures)" },
        { holder: "BlackRock, Inc.", stakeNote: "Institutional index shareholder (~7.5% per institutional disclosures)" },
        { holder: "State Street Corporation", stakeNote: "Institutional shareholder (~4.0% per institutional disclosures)" },
      ],
    },
    financialSummary: {
      revenue: "$261.80B (4-quarter trailing total)",
      netIncome: "$92.75B (trailing GAAP net income)",
      totalDebt: "$44.90B (long-term debt excluding lease liabilities)",
      freeCashFlow: "$85.34B (trailing operating cash flow minus capex)",
    },
    competitors: ["Amazon Web Services (AWS)", "Google Cloud & Workspace", "Salesforce", "Oracle Cloud"],
    riskFactors: [
      "Elevated data-center capital expenditures weighing on near-term depreciation expense.",
      "Enterprise software IT budget consolidation slowing seat expansion.",
      "Antitrust and regulatory scrutiny over cloud bundling and AI partnerships.",
    ],
    recentDevelopments: [
      "Commercial remaining performance obligations crossed $298B driven by Azure cloud contracts.",
      "Expanded Copilot adoption across Fortune 500 Microsoft 365 tenants.",
    ],
    publicFilings: [
      { label: "Annual Financial Report", period: "FY2024", source: "Official Company Disclosures" },
      { label: "Quarterly Financial Report", period: "Q2 FY2025", source: "Official Company Disclosures" },
      { label: "Annual Shareholder Proxy Statement", period: "2024 Annual Meeting", source: "Official Company Disclosures" },
    ],
    dataSource: "Official Company Financial Reports & Shareholder Disclosures",
    reportingPeriod: "4 Trailing Quarters",
    dataAsOfDate: "2025-01-29",
    thesisHighlights: [
      "Azure AI services contribute accelerating net-new cloud consumption commitments.",
      "Commercial remaining performance obligations provide multi-year revenue visibility.",
      "Capex intensity for GPU clusters balanced by operating leverage in M365.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 61858, ebitdaUsdM: 33120, freeCashFlowUsdM: 20965 },
      { period: "Q2", revenueUsdM: 64727, ebitdaUsdM: 34400, freeCashFlowUsdM: 23322 },
      { period: "Q3", revenueUsdM: 65585, ebitdaUsdM: 36890, freeCashFlowUsdM: 19257 },
      { period: "Q4", revenueUsdM: 69632, ebitdaUsdM: 38940, freeCashFlowUsdM: 21800 },
    ],
  },
  {
    ticker: "ASML",
    name: "ASML Holding N.V.",
    sector: "Semiconductors",
    exchange: "NASDAQ",
    priceUsd: 742.1,
    changePct24h: -0.94,
    marketCapUsdB: 294,
    peRatio: 35.1,
    evEbitda: 28.4,
    fcfYieldPct: 2.86,
    grossMarginPct: 51.3,
    roePct: 48.9,
    debtToEquity: 0.31,
    dividendYieldPct: 0.92,
    summary:
      "Sole global supplier of Extreme Ultraviolet (EUV) and High-NA EUV lithography systems essential for sub-3nm semiconductor manufacturing.",
    whatItDoes:
      "ASML engineers the ultra-precise laser lithography machines that chipmakers (TSMC, Samsung, Intel) use to print microscopic circuits onto silicon wafers, alongside recurring upgrade and maintenance contracts.",
    foundedInfo: "Founded in 1984 as a joint venture between Philips and ASM International; headquartered in Veldhoven, Netherlands.",
    leadership: [
      { name: "Christophe Fouquet", role: "President & CEO" },
      { name: "Roger Dassen", role: "Executive Vice President & CFO" },
      { name: "Nils Verheijen", role: "Chair of Supervisory Board" },
    ],
    ownership: {
      sharesOutstanding: "393.4M shares",
      publicFloat: "393.0M shares (~99.9% publicly floated)",
      avgDailyVolume: "~1.4M shares / day (NASDAQ ADR)",
      majorShareholders: [
        { holder: "Capital Research & Management", stakeNote: "Major global institutional holder (~8%+ per institutional disclosures)" },
        { holder: "BlackRock, Inc.", stakeNote: "Major institutional holder (~7.9% per institutional disclosures)" },
        { holder: "The Vanguard Group, Inc.", stakeNote: "Institutional index holder (~3.8%)" },
      ],
    },
    financialSummary: {
      revenue: "$30.03B (4-quarter trailing USD equivalent)",
      netIncome: "$8.12B (trailing net profit)",
      totalDebt: "$4.95B (senior notes & credit obligations)",
      freeCashFlow: "$8.13B (trailing free cash flow)",
    },
    competitors: ["Nikon (DUV legacy lithography)", "Canon (nanoimprint & DUV)", "Applied Materials / Lam Research (adjacent wafer fab equipment)"],
    riskFactors: [
      "Dutch, US, and EU export-licensing rules limiting immersion DUV maintenance in China.",
      "Cyclical foundry and memory customer capex deferrals creating lumpy quarterly bookings.",
      "Early margin dilution while scaling EXE:5200 High-NA EUV assembly capacity.",
    ],
    recentDevelopments: [
      "Shipped first commercial High-NA EUV systems to leading logic and memory foundries.",
      "Strong Q4 net bookings signaled accelerating 2nm node preparation.",
    ],
    publicFilings: [
      { label: "International Annual Financial Report", period: "FY2024", source: "Official Company Disclosures / AFM" },
      { label: "Quarterly Financial Release", period: "Q4 2024", source: "ASML Investor Relations" },
    ],
    dataSource: "Company Annual Reports & Investor Releases",
    reportingPeriod: "4 Trailing Quarters",
    dataAsOfDate: "2025-01-29",
    thesisHighlights: [
      "High-NA EUV EXE:5200 adoption locks in 2nm foundry roadmap economics.",
      "Installed base service & upgrade revenue cushions cyclical wafer fab equipment pauses.",
      "Export-control normalization already reflected in conservative backlog guidance.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 5740, ebitdaUsdM: 1920, freeCashFlowUsdM: 1120 },
      { period: "Q2", revenueUsdM: 6760, ebitdaUsdM: 2340, freeCashFlowUsdM: 1580 },
      { period: "Q3", revenueUsdM: 8110, ebitdaUsdM: 2980, freeCashFlowUsdM: 2140 },
      { period: "Q4", revenueUsdM: 9420, ebitdaUsdM: 3610, freeCashFlowUsdM: 3290 },
    ],
  },
  {
    ticker: "AAPL",
    name: "Apple Inc.",
    sector: "Consumer Platforms",
    exchange: "NASDAQ",
    priceUsd: 242.85,
    changePct24h: 0.41,
    marketCapUsdB: 3684,
    peRatio: 33.9,
    evEbitda: 26.2,
    fcfYieldPct: 2.95,
    grossMarginPct: 46.2,
    roePct: 147.2,
    debtToEquity: 1.45,
    dividendYieldPct: 0.42,
    summary:
      "Global consumer hardware and services ecosystem with over 2.2 billion active devices and a high-margin recurring Services segment.",
    whatItDoes:
      "Apple designs consumer hardware (iPhone, Mac, iPad, Apple Watch, AirPods) powered by custom Apple Silicon chips, alongside a fast-growing Services division (App Store, iCloud, Apple Pay, AppleCare, and media subscriptions).",
    foundedInfo: "Founded in 1976 by Steve Jobs, Steve Wozniak, and Ronald Wayne; headquartered in Cupertino, California.",
    leadership: [
      { name: "Tim Cook", role: "Chief Executive Officer" },
      { name: "Kevan Parekh", role: "Senior Vice President & CFO" },
      { name: "Craig Federighi", role: "SVP, Software Engineering" },
      { name: "Arthur D. Levinson", role: "Chair of the Board" },
    ],
    ownership: {
      sharesOutstanding: "15.04B shares",
      publicFloat: "15.02B shares (~99.8% publicly floated)",
      avgDailyVolume: "~44M shares / day",
      majorShareholders: [
        { holder: "The Vanguard Group, Inc.", stakeNote: "Largest institutional holder (~8.9% per institutional disclosures)" },
        { holder: "BlackRock, Inc.", stakeNote: "Institutional holder (~7.1% per institutional disclosures)" },
        { holder: "Berkshire Hathaway Inc.", stakeNote: "Major long-term strategic shareholder (~2.0% remaining stake)" },
      ],
    },
    financialSummary: {
      revenue: "$395.76B (4-quarter trailing total)",
      netIncome: "$96.15B (trailing GAAP net income)",
      totalDebt: "$96.80B (term debt offset by cash & marketable securities)",
      freeCashFlow: "$98.30B (trailing free cash flow)",
    },
    competitors: ["Samsung Electronics", "Alphabet / Android ecosystem", "Huawei & Xiaomi", "Spotify / Cloud Storage providers"],
    riskFactors: [
      "Antitrust lawsuits in the US and EU Digital Markets Act targeting App Store fees and defaults.",
      "Manufacturing and demand exposure to Greater China.",
      "Longer smartphone upgrade cycles if AI hardware features fail to compel replacements.",
    ],
    recentDevelopments: [
      "Services segment crossed $100B annual revenue run-rate at ~74% gross margin.",
      "Expanded in-house cellular modem and M4 Apple Silicon lineup.",
    ],
    publicFilings: [
      { label: "Annual Financial Report", period: "FY2024", source: "Official Company Disclosures" },
      { label: "Quarterly Financial Report", period: "Q1 FY2025", source: "Official Company Disclosures" },
      { label: "Annual Shareholder Proxy Statement", period: "2025 Annual Meeting", source: "Official Company Disclosures" },
    ],
    dataSource: "Official Company Financial Reports & Shareholder Disclosures",
    reportingPeriod: "4 Trailing Quarters",
    dataAsOfDate: "2025-01-30",
    thesisHighlights: [
      "Services revenue mix above 26% drives structural gross margin expansion.",
      "On-device Apple Silicon neural architecture supports multi-year iPhone replacement cycle.",
      "Disciplined share repurchase program offsets modest hardware unit cyclicality.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 90753, ebitdaUsdM: 30730, freeCashFlowUsdM: 20694 },
      { period: "Q2", revenueUsdM: 85777, ebitdaUsdM: 28200, freeCashFlowUsdM: 26707 },
      { period: "Q3", revenueUsdM: 94930, ebitdaUsdM: 32540, freeCashFlowUsdM: 23903 },
      { period: "Q4", revenueUsdM: 124300, ebitdaUsdM: 45810, freeCashFlowUsdM: 26995 },
    ],
  },
  {
    ticker: "COIN",
    name: "Coinbase Global, Inc.",
    sector: "Digital Assets",
    exchange: "NASDAQ",
    priceUsd: 294.6,
    changePct24h: 3.12,
    marketCapUsdB: 73.8,
    peRatio: 31.4,
    evEbitda: 22.8,
    fcfYieldPct: 3.45,
    grossMarginPct: 86.4,
    roePct: 24.7,
    debtToEquity: 0.48,
    dividendYieldPct: 0.0,
    summary:
      "Regulated institutional digital asset exchange, custodian, and Base Layer-2 infrastructure provider serving retail and institutional allocators.",
    whatItDoes:
      "Coinbase operates a regulated cryptocurrency trading exchange, institutional custody vaults for major ETF issuers, USDC stablecoin revenue partnerships, and the Base Ethereum Layer-2 network.",
    foundedInfo: "Founded in 2012 by Brian Armstrong and Fred Ehrsam; operates remote-first (US incorporated).",
    leadership: [
      { name: "Brian Armstrong", role: "Co-Founder, Chairman & CEO" },
      { name: "Alesia Haas", role: "Chief Financial Officer" },
      { name: "Emilie Choi", role: "President & COO" },
    ],
    ownership: {
      sharesOutstanding: "250.5M Class A + Class B shares",
      publicFloat: "~206M Class A publicly floated shares",
      avgDailyVolume: "~8.4M shares / day",
      majorShareholders: [
        { holder: "Brian Armstrong (CEO)", stakeNote: "Majority voting control via Class B super-voting shares (~14% economic)" },
        { holder: "The Vanguard Group, Inc.", stakeNote: "Major Class A institutional holder (~8.2%)" },
        { holder: "BlackRock, Inc.", stakeNote: "Institutional Class A holder (~5.4%)" },
      ],
    },
    financialSummary: {
      revenue: "$6.56B (4-quarter trailing total)",
      netIncome: "$2.58B (trailing GAAP net income)",
      totalDebt: "$4.23B (convertible & senior notes)",
      freeCashFlow: "$2.55B (trailing free cash flow)",
    },
    competitors: ["Robinhood Crypto", "Kraken", "Binance International", "BitGo & Anchorage Digital (custody)"],
    riskFactors: [
      "Trading fee revenue remains tightly correlated to digital asset price volatility and volume.",
      "Interest-rate reductions directly lower USDC reserve interest revenue share.",
      "Regulatory rulemaking and enforcement disputes across US and international jurisdictions.",
    ],
    recentDevelopments: [
      "Serves as primary custodian for the majority of US spot Bitcoin and Ethereum ETFs.",
      "Base Layer-2 sequencer fee revenue scaled alongside retail on-chain adoption.",
    ],
    publicFilings: [
      { label: "Annual Financial Report", period: "FY2024", source: "Official Company Disclosures" },
      { label: "Annual Shareholder Proxy Statement", period: "2024 Proxy", source: "Official Company Disclosures" },
    ],
    dataSource: "Official Company Financial Reports & Shareholder Letter",
    reportingPeriod: "FY2024 (4 Quarters)",
    dataAsOfDate: "2025-02-13",
    thesisHighlights: [
      "Institutional custody & prime financing share benefits from spot ETF inflows.",
      "Subscription & services revenue (stablecoin interest, staking) diversifies trading cyclicality.",
      "Operating expense discipline delivers high incremental EBITDA margins in up-cycles.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 1638, ebitdaUsdM: 1014, freeCashFlowUsdM: 712 },
      { period: "Q2", revenueUsdM: 1450, ebitdaUsdM: 596, freeCashFlowUsdM: 485 },
      { period: "Q3", revenueUsdM: 1205, ebitdaUsdM: 449, freeCashFlowUsdM: 410 },
      { period: "Q4", revenueUsdM: 2272, ebitdaUsdM: 1290, freeCashFlowUsdM: 940 },
    ],
  },
  {
    ticker: "ADA-ECO",
    name: "Cardano DeFi & Enterprise Ecosystem",
    sector: "Cardano Infrastructure",
    exchange: "CARDANO",
    priceUsd: 1.08,
    changePct24h: 2.45,
    marketCapUsdB: 38.9,
    peRatio: 0.0,
    evEbitda: 0.0,
    fcfYieldPct: 0.0,
    grossMarginPct: 0.0,
    roePct: 0.0,
    debtToEquity: 0.0,
    dividendYieldPct: 3.1,
    summary:
      "Cardano eUTxO smart-contract ecosystem benchmark tracking Plutus V3 adoption, Aiken developer velocity, Hydra throughput, and institutional CIP-113 programmable assets.",
    whatItDoes:
      "Cardano is a proof-of-stake Layer-1 blockchain network using the Extended UTxO accounting model and Plutus V3 / Aiken smart contracts for decentralized finance, verifiable digital records, and decentralized governance (CIP-1694).",
    foundedInfo: "Launched in 2017 after peer-reviewed research led by IOHK (Input Output Global), Emurgo, and the Cardano Foundation.",
    leadership: [
      { name: "Intersect Members & Constitutional Committee", role: "On-Chain Decentralized Governance (Chang / Conway Era)" },
      { name: "Cardano Foundation", role: "Ecosystem Stewardship & Enterprise Standards" },
      { name: "Input Output (IOG)", role: "Core Protocol Research & Engineering" },
    ],
    ownership: {
      sharesOutstanding: "35.9B ADA circulating / 45B max supply (protocol token, not equity shares)",
      publicFloat: "Distributed across >1.3M staking addresses and ~3,000 active stake pools",
      avgDailyVolume: "On-chain settlement & CEX liquidity across ADA pairs",
      majorShareholders: [
        { holder: "Community Delegators & Stake Pools", stakeNote: "Majority of circulating ADA staked non-custodially via Ouroboros PoS" },
        { holder: "Cardano On-Chain Treasury", stakeNote: "Protocol-governed treasury funded by epoch monetary expansion & fees" },
      ],
    },
    financialSummary: {
      revenue: "Ecosystem benchmark TVL / protocol activity ($618M Q4 TVL benchmark)",
      netIncome: "N/A (decentralized protocol network, not a corporate issuer)",
      totalDebt: "None (protocol-level network)",
      freeCashFlow: "N/A (staking rewards paid in ADA via Ouroboros epochs)",
    },
    competitors: ["Ethereum L1 & Rollups", "Solana", "Polkadot", "Algorand"],
    riskFactors: [
      "DeFi liquidity fragmentation compared with larger EVM ecosystems.",
      "Lower developer count outside Haskell/Rust/Aiken ecosystems.",
      "Market volatility affecting ADA USD-denominated treasury and TVL metrics.",
    ],
    recentDevelopments: [
      "Plutus V3 and Conway governance hard fork activated on mainnet and Preprod.",
      "IOG released contracts-library and CIP-113 modular Aiken templates.",
    ],
    publicFilings: [
      { label: "CIP-1694 Governance Specification", period: "Conway Era", source: "Cardano Improvement Proposals" },
      { label: "IOG Contracts Library Blueprint", period: "2026", source: "input-output-hk/contracts-library" },
    ],
    dataSource: "Cardano Protocol Specifications & Ecosystem Benchmarks",
    reportingPeriod: "Conway / Plutus V3 Era",
    dataAsOfDate: "2026-02-01",
    thesisHighlights: [
      "Plutus V3 and Aiken v1.1 reduce script execution units and lower validator audit friction.",
      "contracts-library standardized modules accelerate institutional escrow, vesting, and DAO deployment.",
      "Conway-era decentralized governance enables protocol treasury allocation transparency.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 412, ebitdaUsdM: 198, freeCashFlowUsdM: 145 },
      { period: "Q2", revenueUsdM: 458, ebitdaUsdM: 225, freeCashFlowUsdM: 168 },
      { period: "Q3", revenueUsdM: 524, ebitdaUsdM: 262, freeCashFlowUsdM: 194 },
      { period: "Q4", revenueUsdM: 618, ebitdaUsdM: 315, freeCashFlowUsdM: 238 },
    ],
  },
  {
    ticker: "ARM",
    name: "Arm Holdings plc",
    sector: "Semiconductors",
    exchange: "NASDAQ",
    priceUsd: 149.3,
    changePct24h: 1.15,
    marketCapUsdB: 156.9,
    peRatio: 74.5,
    evEbitda: 61.2,
    fcfYieldPct: 1.12,
    grossMarginPct: 96.1,
    roePct: 18.4,
    debtToEquity: 0.05,
    dividendYieldPct: 0.0,
    summary:
      "Processor architecture licensor powering mobile computing, hyperscale custom CPUs, and edge AI compute subsystems through Armv9 royalties.",
    whatItDoes:
      "Arm does not manufacture silicon chips directly; it licenses energy-efficient CPU blueprints (such as Armv9) to companies like Apple, Qualcomm, NVIDIA, and Amazon, earning upfront license fees plus a royalty on every chip sold.",
    foundedInfo: "Founded in 1990 (spun out of Acorn Computers); headquartered in Cambridge, United Kingdom.",
    leadership: [
      { name: "Rene Haas", role: "Chief Executive Officer" },
      { name: "Jason Child", role: "Executive Vice President & CFO" },
      { name: "Masayoshi Son", role: "Chairman of the Board (SoftBank Group)" },
    ],
    ownership: {
      sharesOutstanding: "1.05B ordinary shares / ADS",
      publicFloat: "~108M publicly floated ADS (~10.3% float; low free float)",
      avgDailyVolume: "~5.6M ADS / day",
      majorShareholders: [
        { holder: "SoftBank Group Corp.", stakeNote: "Controlling majority shareholder (~88% ownership per ownership disclosures)" },
        { holder: "Baillie Gifford / Institutional Investors", stakeNote: "Minority public-float holders" },
      ],
    },
    financialSummary: {
      revenue: "$3.69B (4-quarter trailing total)",
      netIncome: "$0.79B (trailing net income)",
      totalDebt: "$0.21B (minimal debt load)",
      freeCashFlow: "$1.41B (trailing free cash flow)",
    },
    competitors: ["RISC-V open instruction set", "x86 architecture (Intel / AMD)"],
    riskFactors: [
      "Concentrated ownership by SoftBank (~88%) creates future secondary-offering overhang and limited public float.",
      "High valuation multiple (>60x EV/EBITDA) leaves limited margin for royalty growth slowdowns.",
      "Geopolitical and licensing disputes involving Arm China subsidiary operations.",
    ],
    recentDevelopments: [
      "Armv9 share of total royalty revenue expanded above 25% driven by flagship smartphones and cloud CPUs.",
      "Expanded Compute Subsystems (CSS) adoption among hyperscalers.",
    ],
    publicFilings: [
      { label: "International Annual Financial Report", period: "FY2024", source: "Official Company Disclosures" },
      { label: "Quarterly Shareholder Letter", period: "Q3 FY2025", source: "Arm Investor Relations" },
    ],
    dataSource: "Company Annual Reports & Quarterly Releases",
    reportingPeriod: "4 Trailing Quarters",
    dataAsOfDate: "2025-02-05",
    thesisHighlights: [
      "Armv9 royalty rates roughly double v8 on flagship mobile and cloud server silicon.",
      "Compute Subsystems (CSS) accelerate hyperscaler time-to-tapeout and expand per-chip take rate.",
      "96% gross margin profile converts top-line licensing growth into durable operating cash flow.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 928, ebitdaUsdM: 418, freeCashFlowUsdM: 365 },
      { period: "Q2", revenueUsdM: 939, ebitdaUsdM: 425, freeCashFlowUsdM: 340 },
      { period: "Q3", revenueUsdM: 844, ebitdaUsdM: 356, freeCashFlowUsdM: 288 },
      { period: "Q4", revenueUsdM: 983, ebitdaUsdM: 462, freeCashFlowUsdM: 412 },
    ],
  },
  {
    ticker: "BLK",
    name: "BlackRock, Inc.",
    sector: "Asset Management",
    exchange: "NYSE",
    priceUsd: 1028.4,
    changePct24h: -0.28,
    marketCapUsdB: 158.6,
    peRatio: 23.8,
    evEbitda: 18.1,
    fcfYieldPct: 4.12,
    grossMarginPct: 49.8,
    roePct: 15.6,
    debtToEquity: 0.28,
    dividendYieldPct: 2.02,
    summary:
      "Global asset manager and Aladdin risk-analytics platform overseeing $11.5T+ AUM across index ETFs, private credit, infrastructure, and tokenized funds.",
    whatItDoes:
      "BlackRock manages retirement, institutional, and retail investment funds (including iShares ETFs), sells portfolio risk software (Aladdin) to banks and pension funds, and invests in private infrastructure and tokenized treasury assets.",
    foundedInfo: "Founded in 1988 by Larry Fink, Robert Kapito, and six partners; headquartered in New York City.",
    leadership: [
      { name: "Laurence D. Fink", role: "Chairman & CEO" },
      { name: "Robert S. Kapito", role: "President" },
      { name: "Martin Small", role: "Chief Financial Officer & Global Head of Corporate Strategy" },
    ],
    ownership: {
      sharesOutstanding: "154.2M shares",
      publicFloat: "151.8M shares (~98.4% publicly floated)",
      avgDailyVolume: "~0.68M shares / day",
      majorShareholders: [
        { holder: "The Vanguard Group, Inc.", stakeNote: "Largest institutional holder (~9.0% per institutional disclosures)" },
        { holder: "BlackRock Institutional / Index Trusts", stakeNote: "Cross-held institutional index allocations (~6.5%)" },
        { holder: "State Street Corporation", stakeNote: "Institutional holder (~4.2%)" },
      ],
    },
    financialSummary: {
      revenue: "$20.41B (FY2024 total revenue)",
      netIncome: "$6.37B (FY2024 GAAP net income)",
      totalDebt: "$12.35B (long-term debt)",
      freeCashFlow: "$6.64B (trailing free cash flow)",
    },
    competitors: ["The Vanguard Group", "State Street Global Advisors", "Fidelity Investments", "Apollo / Blackstone (private markets)"],
    riskFactors: [
      "Equity and bond market downturns automatically reduce asset-based management fee revenue.",
      "Ongoing fee compression on broad passive equity ETFs.",
      "Integration execution risks from large acquisitions (GIP infrastructure, HPS private credit).",
    ],
    recentDevelopments: [
      "Completed Global Infrastructure Partners (GIP) acquisition to scale private-markets fee base.",
      "Tokenized treasury fund BUIDL surpassed institutional settlement milestones.",
    ],
    publicFilings: [
      { label: "Annual Financial Report", period: "FY2024", source: "Official Company Disclosures" },
      { label: "Annual Shareholder Proxy Statement", period: "2024 Annual Meeting", source: "Official Company Disclosures" },
    ],
    dataSource: "Official Company Financial Reports & Earnings Releases",
    reportingPeriod: "FY2024 (4 Quarters)",
    dataAsOfDate: "2025-01-15",
    thesisHighlights: [
      "Aladdin technology services & private markets expansion lift recurring fee-rate stability.",
      "Tokenized treasury fund BUIDL establishes institutional settlement rails on public blockchains.",
      "Consistent 4%+ free cash flow yield funds dividend growth and strategic M&A.",
    ],
    quarterly: [
      { period: "Q1", revenueUsdM: 4728, ebitdaUsdM: 1940, freeCashFlowUsdM: 1480 },
      { period: "Q2", revenueUsdM: 4805, ebitdaUsdM: 2010, freeCashFlowUsdM: 1560 },
      { period: "Q3", revenueUsdM: 5197, ebitdaUsdM: 2215, freeCashFlowUsdM: 1710 },
      { period: "Q4", revenueUsdM: 5677, ebitdaUsdM: 2440, freeCashFlowUsdM: 1890 },
    ],
  },
];

const SEED_INVESTMENT_ASSETS: InvestmentAsset[] = [
  {
    ticker: "AAPL",
    name: "Apple Inc.",
    assetType: "US Stock",
    market: "US",
    sector: "Consumer Platforms",
    exchange: "NASDAQ",
    priceUsd: 242.85,
    changePct24h: 0.41,
    dividendYieldPct: 0.42,
    expenseRatioPct: null,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Global consumer technology & recurring services leader with strong free cash flow generation.",
    keyHoldingsOrBusiness: "iPhone, Mac, Services (App Store, iCloud, Apple Pay), and Wearables.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-01-30",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "MSFT",
    name: "Microsoft Corporation",
    assetType: "US Stock",
    market: "US",
    sector: "Enterprise Cloud",
    exchange: "NASDAQ",
    priceUsd: 446.2,
    changePct24h: 0.62,
    dividendYieldPct: 0.74,
    expenseRatioPct: null,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Enterprise cloud infrastructure (Azure), workplace productivity software, and AI platforms.",
    keyHoldingsOrBusiness: "Azure Cloud, Microsoft 365, LinkedIn, GitHub, Windows.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-01-29",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "NVDA",
    name: "NVIDIA Corporation",
    assetType: "US Stock",
    market: "US",
    sector: "Semiconductors",
    exchange: "NASDAQ",
    priceUsd: 138.45,
    changePct24h: 1.84,
    dividendYieldPct: 0.03,
    expenseRatioPct: null,
    riskLevel: "Elevated",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Accelerated computing and AI data-center GPU leader.",
    keyHoldingsOrBusiness: "Data-center GPUs, CUDA software, InfiniBand & Spectrum-X networking.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-26",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "GOOGL",
    name: "Alphabet Inc.",
    assetType: "US Stock",
    market: "US",
    sector: "Digital Platforms",
    exchange: "NASDAQ",
    priceUsd: 192.4,
    changePct24h: 0.78,
    dividendYieldPct: 0.41,
    expenseRatioPct: null,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Global search, YouTube, Android, and Google Cloud services provider.",
    keyHoldingsOrBusiness: "Google Search, YouTube advertising & subscriptions, Google Cloud Platform.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-15",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "COIN",
    name: "Coinbase Global, Inc.",
    assetType: "US Stock",
    market: "US",
    sector: "Digital Assets",
    exchange: "NASDAQ",
    priceUsd: 294.6,
    changePct24h: 3.12,
    dividendYieldPct: 0.0,
    expenseRatioPct: null,
    riskLevel: "High",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Regulated digital asset exchange, institutional custodian, and infrastructure provider.",
    keyHoldingsOrBusiness: "Spot trading exchange, institutional ETF custody, USDC reserve revenue.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-13",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "BLK",
    name: "BlackRock, Inc.",
    assetType: "US Stock",
    market: "US",
    sector: "Asset Management",
    exchange: "NYSE",
    priceUsd: 1028.4,
    changePct24h: -0.28,
    dividendYieldPct: 2.02,
    expenseRatioPct: null,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Global asset manager behind iShares ETFs, Aladdin analytics, and infrastructure funds.",
    keyHoldingsOrBusiness: "Index ETFs, institutional mandates, Aladdin risk platform.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-01-15",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "ASML",
    name: "ASML Holding N.V.",
    assetType: "International Stock",
    market: "International",
    sector: "Semiconductors",
    exchange: "NASDAQ / Euronext",
    priceUsd: 742.1,
    changePct24h: -0.94,
    dividendYieldPct: 0.92,
    expenseRatioPct: null,
    riskLevel: "Elevated",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Netherlands-based sole supplier of EUV lithography systems for advanced chip foundries.",
    keyHoldingsOrBusiness: "EUV & High-NA EUV lithography machines and installed-base servicing.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-01-29",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "ARM",
    name: "Arm Holdings plc",
    assetType: "International Stock",
    market: "International",
    sector: "Semiconductors",
    exchange: "NASDAQ (UK HQ)",
    priceUsd: 149.3,
    changePct24h: 1.15,
    dividendYieldPct: 0.0,
    expenseRatioPct: null,
    riskLevel: "High",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "UK-headquartered processor architecture licensor powering smartphones and cloud servers.",
    keyHoldingsOrBusiness: "Armv9 architecture licenses and per-chip royalty streams.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-05",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "TSM",
    name: "Taiwan Semiconductor Manufacturing Co.",
    assetType: "International Stock",
    market: "International",
    sector: "Semiconductors",
    exchange: "NYSE ADR / TWSE",
    priceUsd: 204.6,
    changePct24h: 1.42,
    dividendYieldPct: 1.38,
    expenseRatioPct: null,
    riskLevel: "Elevated",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "World's largest dedicated semiconductor foundry manufacturing leading-edge 3nm and 2nm chips.",
    keyHoldingsOrBusiness: "Wafer fabrication for Apple, NVIDIA, AMD, Qualcomm, and hyperscalers.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-10",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "SAP",
    name: "SAP SE",
    assetType: "International Stock",
    market: "International",
    sector: "Enterprise Cloud",
    exchange: "NYSE ADR / XETRA",
    priceUsd: 281.5,
    changePct24h: 0.35,
    dividendYieldPct: 0.89,
    expenseRatioPct: null,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Germany-headquartered enterprise resource planning (ERP) and business cloud platform.",
    keyHoldingsOrBusiness: "S/4HANA Cloud ERP, supply-chain software, and procurement networks.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-10",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "SPY",
    name: "SPDR S&P 500 ETF Trust",
    assetType: "ETF",
    market: "US",
    sector: "Broad Equity ETF",
    exchange: "NYSE Arca",
    priceUsd: 604.2,
    changePct24h: 0.34,
    dividendYieldPct: 1.24,
    expenseRatioPct: 0.09,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Exchange-traded fund tracking the 500 largest publicly listed U.S. companies.",
    keyHoldingsOrBusiness: "Apple, Microsoft, NVIDIA, Amazon, Alphabet, Meta, Berkshire Hathaway.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "QQQ",
    name: "Invesco QQQ Trust",
    assetType: "ETF",
    market: "US",
    sector: "Large-Cap Growth ETF",
    exchange: "NASDAQ",
    priceUsd: 528.75,
    changePct24h: 0.81,
    dividendYieldPct: 0.56,
    expenseRatioPct: 0.2,
    riskLevel: "Elevated",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "ETF tracking the Nasdaq-100 index of large non-financial growth companies.",
    keyHoldingsOrBusiness: "Large-cap technology, semiconductors, cloud software, and consumer platforms.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "VTI",
    name: "Vanguard Total Stock Market ETF",
    assetType: "ETF",
    market: "US",
    sector: "Broad Equity ETF",
    exchange: "NYSE Arca",
    priceUsd: 298.4,
    changePct24h: 0.29,
    dividendYieldPct: 1.32,
    expenseRatioPct: 0.03,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Low-cost ETF providing exposure across large-, mid-, and small-cap U.S. equities.",
    keyHoldingsOrBusiness: "Diversified basket of >3,600 U.S. publicly listed companies.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "VOO",
    name: "Vanguard S&P 500 Index Fund ETF",
    assetType: "Index Fund",
    market: "US",
    sector: "Index Tracking",
    exchange: "NYSE Arca",
    priceUsd: 554.9,
    changePct24h: 0.35,
    dividendYieldPct: 1.28,
    expenseRatioPct: 0.03,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Ultra-low-cost index-tracking fund mirroring the S&P 500 benchmark.",
    keyHoldingsOrBusiness: "Market-cap weighted exposure to 500 leading U.S. corporations.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "VT",
    name: "Vanguard Total World Stock Index ETF",
    assetType: "Index Fund",
    market: "Global",
    sector: "Global Index Tracking",
    exchange: "NYSE Arca",
    priceUsd: 121.65,
    changePct24h: 0.18,
    dividendYieldPct: 1.79,
    expenseRatioPct: 0.07,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Global index fund covering developed and emerging equity markets worldwide.",
    keyHoldingsOrBusiness: "~9,800 global stocks across North America, Europe, and Asia-Pacific.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "BND",
    name: "Vanguard Total Bond Market ETF",
    assetType: "Bond / Fixed Income",
    market: "Fixed Income",
    sector: "Investment-Grade Bonds",
    exchange: "NASDAQ",
    priceUsd: 72.45,
    changePct24h: 0.08,
    dividendYieldPct: 4.35,
    expenseRatioPct: 0.03,
    riskLevel: "Low",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Broad U.S. investment-grade bond fund holding Treasuries, agency MBS, and corporate debt.",
    keyHoldingsOrBusiness: "U.S. Treasury bonds, government-backed mortgages, investment-grade corporate notes.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "TLT",
    name: "iShares 20+ Year Treasury Bond ETF",
    assetType: "Bond / Fixed Income",
    market: "Fixed Income",
    sector: "Long-Duration Treasuries",
    exchange: "NASDAQ",
    priceUsd: 89.1,
    changePct24h: -0.22,
    dividendYieldPct: 4.48,
    expenseRatioPct: 0.15,
    riskLevel: "Moderate",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Tracks long-term U.S. Treasury securities with maturities exceeding 20 years.",
    keyHoldingsOrBusiness: "Long-dated U.S. government Treasury bonds sensitive to interest-rate shifts.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "SHY",
    name: "iShares 1-3 Year Treasury Bond ETF",
    assetType: "Bond / Fixed Income",
    market: "Fixed Income",
    sector: "Short-Term Treasuries",
    exchange: "NASDAQ",
    priceUsd: 82.15,
    changePct24h: 0.02,
    dividendYieldPct: 4.18,
    expenseRatioPct: 0.15,
    riskLevel: "Low",
    tradableStatus: "WalletTradeAvailable",
    supportsFractional: true,
    summary: "Conservative short-duration U.S. Treasury fund with low price volatility.",
    keyHoldingsOrBusiness: "1- to 3-year U.S. Treasury notes.",
    dataSource: "Live Market Quote Feed",
    dataAsOfDate: "2025-02-14",
    priceDisclaimer: "Live market quote synced every 10 seconds; purchases require a connected Cardano wallet on the active network.",
  },
  {
    ticker: "ADA-ECO",
    name: "Cardano Ecosystem Research Benchmark",
    assetType: "Ecosystem Benchmark",
    market: "Digital Asset Research",
    sector: "Cardano Infrastructure",
    exchange: "CARDANO",
    priceUsd: 1.08,
    changePct24h: 2.45,
    dividendYieldPct: 3.1,
    expenseRatioPct: null,
    riskLevel: "High",
    tradableStatus: "ResearchOnly",
    supportsFractional: false,
    summary: "Research benchmark covering Cardano Plutus V3 infrastructure and decentralized governance.",
    keyHoldingsOrBusiness: "Protocol benchmark only—use the Cardano Wallet page for test-network ADA escrow.",
    dataSource: "Cardano Protocol Specifications & Reference Benchmarks",
    dataAsOfDate: "2026-02-01",
    priceDisclaimer: "Research only: not purchasable via brokerage cash order execution.",
  },
];

function buildSeedReports(): ResearchReport[] {
  const baseDate = "2026-12-10T14:30:00.000Z";
  const r1Meta = {
    id: "rep-nvda-q4-2026",
    ticker: "NVDA",
    title: "NVIDIA Blackwell Rack-Scale Economics & Sovereign AI Margin Analysis",
    authorName: "InvestIQ Quantitative Desk",
    rating: "Outperform" as const,
    targetPriceUsd: 165,
    executiveSummary:
      "NVIDIA's transition to full-rack NVL72 systems anchors 73%+ gross margins while expanding addressable hyperscale and sovereign AI infrastructure spend.",
    valuationThesis:
      "At 38.7x EV/EBITDA against 40%+ revenue CAGR and $60B+ trailing FCF run-rate, free cash flow conversion supports premium multiple retention.",
    riskFactors: [
      "Hyperscaler custom ASIC substitution in internal inference workloads",
      "Export licensing restrictions tightening high-bandwidth silicon shipments",
      "CoWoS packaging and HBM3e supply constraints delaying rack deliveries",
    ],
    createdAt: baseDate,
  };
  const p1 = canonicalReportPayload(r1Meta);

  const r2Meta = {
    id: "rep-asml-euv-2026",
    ticker: "ASML",
    title: "ASML High-NA EUV Order Backlog & Foundry Capex Cycle Deep Dive",
    authorName: "InvestIQ Semiconductor Research",
    rating: "Outperform" as const,
    targetPriceUsd: 860,
    executiveSummary:
      "High-NA EUV tool qualification at leading logic foundries establishes a decade-long monopoly moat as transistor density moves below 2nm.",
    valuationThesis:
      "Installed-base service revenues compound at 14% annually, cushioning quarterly booking volatility while sustaining ~49% ROE.",
    riskFactors: [
      "Memory DRAM capex digestion delaying Low-NA EUV shipments",
      "Geopolitical export restrictions on China DUV immersion maintenance",
      "Margin dilution during early EXE:5200 field ramp",
    ],
    createdAt: "2026-12-09T18:15:00.000Z",
  };
  const p2 = canonicalReportPayload(r2Meta);

  const r3Meta = {
    id: "rep-ada-plutusv3-2026",
    ticker: "ADA-ECO",
    title: "Cardano Plutus V3, Aiken & ContractsLibrary Institutional Readiness",
    authorName: "Cardano Protocol Research Lab",
    rating: "Outperform" as const,
    targetPriceUsd: 1.45,
    executiveSummary:
      "Standardized Aiken contract primitives and CIP-113 programmable security rules reduce smart-contract audit overhead for regulated financial workflows.",
    valuationThesis:
      "Deterministic fee predictability and eUTxO parallel verification lower execution risk for institutional escrow and RWA settlement.",
    riskFactors: [
      "Liquidity fragmentation across Cardano DEXs compared with EVM rollups",
      "Developer onboarding friction outside TypeScript/Rust ecosystems",
      "Governance proposal latency during protocol parameter updates",
    ],
    createdAt: "2026-12-08T11:00:00.000Z",
  };
  const p3 = canonicalReportPayload(r3Meta);

  const r4Meta = {
    id: "rep-aapl-services-2026",
    ticker: "AAPL",
    title: "Apple Services Margin Mix, Capital Return & Regulatory Exposure",
    authorName: "Clara Vance Equity Research",
    rating: "Neutral" as const,
    targetPriceUsd: 252,
    executiveSummary:
      "Apple's recurring Services segment offsets slower smartphone hardware replacement cycles while funding disciplined share repurchases.",
    valuationThesis:
      "At ~26x EV/EBITDA and $98B trailing free cash flow, stability depends on sustaining Services growth amid US and EU App Store scrutiny.",
    riskFactors: [
      "EU Digital Markets Act and DOJ App Store fee pressures",
      "Supply-chain concentration and competitive pressure in China",
      "Hardware replacement cadence if consumer discretionary spending weakens",
    ],
    createdAt: "2026-12-07T09:20:00.000Z",
  };
  const p4 = canonicalReportPayload(r4Meta);

  return [
    {
      ...r1Meta,
      companyName: "NVIDIA Corporation",
      category: "Equity Research",
      coveragePeriod: "Q1–Q4 FY2025",
      authorId: "seed-provider-1",
      authorCredentialHex:
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      whatItInvestigates:
        "Investigates how NVIDIA's shift from standalone GPUs to full-rack Blackwell servers impacts gross margins, hyperscaler customer concentration, and packaging bottlenecks.",
      questionsAnswered: [
        "Can NVIDIA sustain data-center margins above 70% during the Blackwell ramp?",
        "How exposed is revenue to top hyperscaler custom chips?",
        "What portion of free cash flow is repeatable across sovereign AI orders?",
      ],
      sourcesUsed: [
        "NVIDIA FY2025 Annual Financial Report & Q4 Quarterly Disclosures",
        "Supply-chain CoWoS capacity disclosures",
      ],
      deliverables: [
        "Full written dossier & risk breakdown",
        "4-quarter financial performance summary",
        "Canonical JSON + SHA-256 verification fingerprint",
      ],
      attachmentName: null,
      attachmentMime: null,
      attachmentTextPreview: null,
      attachmentSha256Hex: null,
      canonicalPayload: p1,
      sha256Hex: sha256Hex(p1),
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
      policyId: null,
      registryAddress: null,
    },
    {
      ...r2Meta,
      companyName: "ASML Holding N.V.",
      category: "Industry and Competitor Analysis",
      coveragePeriod: "FY2025–FY2028 Outlook",
      authorId: "seed-provider-2",
      authorCredentialHex:
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      whatItInvestigates:
        "Examines foundry adoption of High-NA EUV lithography, recurring installed-base servicing revenue, and geopolitical export restrictions.",
      questionsAnswered: [
        "Why do TSMC, Intel, and Samsung depend on ASML's High-NA tools below 2nm?",
        "How resilient is installed-base service revenue during memory capex downturns?",
        "What export licensing constraints remain in China?",
      ],
      sourcesUsed: [
        "ASML International Annual Financial Report",
        "Quarterly order-backlog & gross margin disclosures",
      ],
      deliverables: [
        "Lithography competitive landscape report",
        "Customer capex & margin bridge analysis",
        "Canonical SHA-256 verifiable report payload",
      ],
      attachmentName: null,
      attachmentMime: null,
      attachmentTextPreview: null,
      attachmentSha256Hex: null,
      canonicalPayload: p2,
      sha256Hex: sha256Hex(p2),
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
      policyId: null,
      registryAddress: null,
    },
    {
      ...r3Meta,
      companyName: "Cardano DeFi & Enterprise Ecosystem",
      category: "Company Fundamentals",
      coveragePeriod: "Conway / Plutus V3 Era",
      authorId: "seed-provider-3",
      authorCredentialHex:
        "cccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
      whatItInvestigates:
        "Evaluates Plutus V3 script efficiency, standardized contracts-library escrow patterns, and decentralized governance for institutional workflows.",
      questionsAnswered: [
        "How do Aiken and Plutus V3 lower smart-contract execution cost and risk?",
        "How do pause-capable protocol settings and escrow refunds protect marketplace buyers?",
        "What adoption gaps remain relative to EVM chains?",
      ],
      sourcesUsed: [
        "Cardano Improvement Proposals (CIP-113, CIP-1694)",
        "input-output-hk/contracts-library specifications",
      ],
      deliverables: [
        "Plain-English Cardano ecosystem overview",
        "Risk & governance assessment",
        "Canonical SHA-256 verification payload",
      ],
      attachmentName: null,
      attachmentMime: null,
      attachmentTextPreview: null,
      attachmentSha256Hex: null,
      canonicalPayload: p3,
      sha256Hex: sha256Hex(p3),
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
      policyId: null,
      registryAddress: null,
    },
    {
      ...r4Meta,
      companyName: "Apple Inc.",
      category: "Risk Analysis",
      coveragePeriod: "FY2024–Q1 FY2025",
      authorId: "seed-provider-4",
      authorCredentialHex:
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      whatItInvestigates:
        "Breaks down how Apple's high-margin Services business balances slower iPhone unit growth and regulatory risk in the US and Europe.",
      questionsAnswered: [
        "How much of Apple's gross profit now comes from recurring Services?",
        "What could EU Digital Markets Act rulings change about App Store economics?",
        "How sustainable is Apple's capital return program given its debt load?",
      ],
      sourcesUsed: [
        "Apple FY2024 Annual Financial Report & Q1 FY2025 Quarterly Report",
        "DOJ & European Commission public competition disclosures",
      ],
      deliverables: [
        "Services vs hardware profit breakdown",
        "Regulatory risk checklist in plain English",
        "Canonical SHA-256 verification payload",
      ],
      attachmentName: null,
      attachmentMime: null,
      attachmentTextPreview: null,
      attachmentSha256Hex: null,
      canonicalPayload: p4,
      sha256Hex: sha256Hex(p4),
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
      policyId: null,
      registryAddress: null,
    },
  ];
}

function buildSeedListings(reports: ResearchReport[]): MarketplaceListing[] {
  return [
    {
      id: "listing-nvda-blackwell",
      reportId: reports[0]!.id,
      ticker: "NVDA",
      companyName: "NVIDIA Corporation",
      category: "Equity Research",
      title: "NVIDIA Blackwell Rack-Scale Economics & AI Margin Dossier",
      providerId: "seed-provider-1",
      providerName: "InvestIQ Quantitative Desk",
      providerAddress:
        "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t",
      providerCredentialHex:
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      priceAda: 45,
      priceLovelace: "45000000",
      reportSha256Hex: reports[0]!.sha256Hex,
      summary:
        "Plain-English breakdown of NVIDIA's shift to full-rack Blackwell data-center systems, cloud customer concentration, and supply-chain risks.",
      whatItInvestigates: reports[0]!.whatItInvestigates,
      questionsAnswered: reports[0]!.questionsAnswered,
      sourcesUsed: reports[0]!.sourcesUsed,
      deliverables: reports[0]!.deliverables,
      coveragePeriod: reports[0]!.coveragePeriod,
      publishedAt: reports[0]!.createdAt,
      deliveryTerms: "Report unlocked upon delivery attestation; escrow refunds if delivery expires.",
      deliveryWindowHours: 24,
      published: true,
      featured: true,
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
    },
    {
      id: "listing-asml-highna",
      reportId: reports[1]!.id,
      ticker: "ASML",
      companyName: "ASML Holding N.V.",
      category: "Industry and Competitor Analysis",
      title: "ASML High-NA EUV Foundry Adoption & Capex Cycle Report",
      providerId: "seed-provider-2",
      providerName: "InvestIQ Semiconductor Research",
      providerAddress:
        "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t",
      providerCredentialHex:
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      priceAda: 60,
      priceLovelace: "60000000",
      reportSha256Hex: reports[1]!.sha256Hex,
      summary:
        "Explains why leading chipmakers depend on ASML's High-NA EUV tools, how service contracts smooth cycles, and key export-rule risks.",
      whatItInvestigates: reports[1]!.whatItInvestigates,
      questionsAnswered: reports[1]!.questionsAnswered,
      sourcesUsed: reports[1]!.sourcesUsed,
      deliverables: reports[1]!.deliverables,
      coveragePeriod: reports[1]!.coveragePeriod,
      publishedAt: reports[1]!.createdAt,
      deliveryTerms: "Digital report + SHA-256 fingerprint verified within 48 hours.",
      deliveryWindowHours: 48,
      published: true,
      featured: true,
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
    },
    {
      id: "listing-ada-cip113",
      reportId: reports[2]!.id,
      ticker: "ADA-ECO",
      companyName: "Cardano DeFi & Enterprise Ecosystem",
      category: "Company Fundamentals",
      title: "Cardano Plutus V3 & Institutional Adoption Assessment",
      providerId: "seed-provider-3",
      providerName: "Cardano Protocol Research Lab",
      providerAddress:
        "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t",
      providerCredentialHex:
        "cccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
      priceAda: 25,
      priceLovelace: "25000000",
      reportSha256Hex: reports[2]!.sha256Hex,
      summary:
        "Clear overview of Cardano's Plutus V3 upgrades, decentralized governance, DeFi liquidity risks, and real-world financial settlement readiness.",
      whatItInvestigates: reports[2]!.whatItInvestigates,
      questionsAnswered: reports[2]!.questionsAnswered,
      sourcesUsed: reports[2]!.sourcesUsed,
      deliverables: reports[2]!.deliverables,
      coveragePeriod: reports[2]!.coveragePeriod,
      publishedAt: reports[2]!.createdAt,
      deliveryTerms: "Immediate digital access + SHA-256 commitment check within 12 hours.",
      deliveryWindowHours: 12,
      published: true,
      featured: false,
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
    },
    {
      id: "listing-aapl-risks",
      reportId: reports[3]!.id,
      ticker: "AAPL",
      companyName: "Apple Inc.",
      category: "Risk Analysis",
      title: "Apple Services Economics & Antitrust Risk Breakdown",
      providerId: "seed-provider-4",
      providerName: "Clara Vance Equity Research",
      providerAddress:
        "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t",
      providerCredentialHex:
        "dddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      priceAda: 35,
      priceLovelace: "35000000",
      reportSha256Hex: reports[3]!.sha256Hex,
      summary:
        "Explains Apple's reliance on Services profit margins and breaks down regulatory threats in Europe and the United States in plain language.",
      whatItInvestigates: reports[3]!.whatItInvestigates,
      questionsAnswered: reports[3]!.questionsAnswered,
      sourcesUsed: reports[3]!.sourcesUsed,
      deliverables: reports[3]!.deliverables,
      coveragePeriod: reports[3]!.coveragePeriod,
      publishedAt: reports[3]!.createdAt,
      deliveryTerms: "Full research report delivered via verified SHA-256 proof within 24 hours.",
      deliveryWindowHours: 24,
      published: true,
      featured: false,
      commitmentStatus: "Prepared",
      cardanoTxHash: null,
    },
  ];
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "investiq-store.json");

function defaultAdminConfig(): PlatformAdminConfig {
  const envNet = process.env.CARDANO_NETWORK;
  const platformCardanoNetwork: CardanoNetworkId =
    envNet === "mainnet" || envNet === "devnet" ? envNet : "preprod";
  const hasBrokerKeys = Boolean(
    process.env.BROKERAGE_API_URL?.trim() &&
      process.env.BROKERAGE_API_KEY?.trim(),
  );
  return {
    adminIdentifier: process.env.ADMIN_IDENTIFIER?.trim() || "INADMIN",
    adminPasswordHash: null,
    adminPasswordSalt: null,
    adminClaimed: false,
    platformCardanoNetwork,
    brokerageMode: hasBrokerKeys ? "live" : "wallet",
    marketDataNotice:
      "Live market quotes synced every 10 seconds. Purchases and withdrawals require a connected Cardano wallet on the active Admin-selected network.",
    updatedAt: new Date().toISOString(),
  };
}

function createInitialStore(): InvestIQStore {
  const reports = buildSeedReports();
  const listings = buildSeedListings(reports);
  return {
    users: [],
    companies: SEED_COMPANIES,
    investmentAssets: SEED_INVESTMENT_ASSETS,
    investmentAccounts: {},
    holdings: [],
    investmentTransactions: [],
    portfolioSnapshots: [],
    withdrawals: [],
    scamChecks: [],
    adminConfig: defaultAdminConfig(),
    reports,
    listings,
    orders: [],
    transactions: [],
    notifications: [],
    watchlist: {},
    recentReports: {},
  };
}

function normalizeStore(raw: Partial<InvestIQStore>): InvestIQStore {
  const seed = createInitialStore();
  const seedCompanyMap = new Map(seed.companies.map((c) => [c.ticker, c]));
  const companies = (Array.isArray(raw.companies) && raw.companies.length > 0
    ? raw.companies
    : seed.companies
  ).map((c) => {
    const template = seedCompanyMap.get(c.ticker);
    // Refresh template wording for filings/disclosures so old stores don't keep legacy jargon
    return template
      ? {
          ...template,
          ...c,
          ownership: template.ownership,
          publicFilings: template.publicFilings,
          dataSource: template.dataSource,
        }
      : c;
  });

  const seedAssetMap = new Map(
    seed.investmentAssets.map((a) => [a.ticker, a]),
  );
  const rawAssets = Array.isArray(raw.investmentAssets)
    ? raw.investmentAssets
    : [];
  const assetMap = new Map<string, InvestmentAsset>();
  for (const asset of seed.investmentAssets) {
    assetMap.set(asset.ticker, asset);
  }
  for (const item of rawAssets) {
    const tpl = seedAssetMap.get(item.ticker);
    const normalizedStatus: InvestmentAsset["tradableStatus"] =
      item.tradableStatus === "ResearchOnly" ? "ResearchOnly" : "WalletTradeAvailable";
    assetMap.set(
      item.ticker,
      tpl
        ? { ...tpl, ...item, tradableStatus: normalizedStatus }
        : { ...item, tradableStatus: normalizedStatus },
    );
  }
  const investmentAssets = Array.from(assetMap.values());

  const users = (Array.isArray(raw.users) ? raw.users : []).map((u) => {
    const legacy = u as Omit<UserAccount, "primaryActivity"> & {
      role?: string;
      primaryActivity?: string;
    };
    const mappedActivity: PrimaryActivity =
      legacy.primaryActivity === "Invest" || legacy.primaryActivity === "Buy" || legacy.role === "InstitutionalBuyer"
        ? "Invest"
        : legacy.primaryActivity === "Verify"
          ? "Verify"
          : "Analyse";
    const net: CardanoNetworkId =
      u.defaultNetwork === "mainnet" || u.defaultNetwork === "devnet"
        ? u.defaultNetwork
        : "preprod";
    return {
      ...u,
      username:
        u.username ||
        u.email
          .split("@")[0]!
          .toLowerCase()
          .replace(/[^a-z0-9._]/g, ""),
      avatarUrl: u.avatarUrl ?? null,
      primaryActivity: mappedActivity,
      defaultNetwork: net,
    };
  });

  const seedReportMap = new Map(seed.reports.map((r) => [r.id, r]));
  const reports = (Array.isArray(raw.reports) && raw.reports.length > 0
    ? raw.reports
    : seed.reports
  ).map((r) => {
    const tpl = seedReportMap.get(r.id);
    return {
      ...(tpl ?? {}),
      ...r,
      category: r.category ?? tpl?.category ?? "Equity Research",
      coveragePeriod: r.coveragePeriod ?? tpl?.coveragePeriod ?? "Latest 4 Quarters",
      whatItInvestigates:
        r.whatItInvestigates ?? tpl?.whatItInvestigates ?? r.executiveSummary,
      questionsAnswered:
        Array.isArray(r.questionsAnswered) && r.questionsAnswered.length > 0
          ? r.questionsAnswered
          : (tpl?.questionsAnswered ?? [
              "What are the primary drivers of revenue and cash flow?",
              "What key business risks should readers watch?",
            ]),
      sourcesUsed:
        tpl?.sourcesUsed ??
        (Array.isArray(r.sourcesUsed) && r.sourcesUsed.length > 0
          ? r.sourcesUsed
          : ["Official Company Financial Reports"]),
      deliverables:
        Array.isArray(r.deliverables) && r.deliverables.length > 0
          ? r.deliverables
          : (tpl?.deliverables ?? [
              "Full research note",
              "Canonical JSON + SHA-256 verification fingerprint",
            ]),
      attachmentName: r.attachmentName ?? null,
      attachmentMime: r.attachmentMime ?? null,
      attachmentTextPreview: r.attachmentTextPreview ?? null,
      attachmentSha256Hex: r.attachmentSha256Hex ?? null,
    } as ResearchReport;
  });

  const seedListingMap = new Map(seed.listings.map((l) => [l.id, l]));
  const listings = (Array.isArray(raw.listings) && raw.listings.length > 0
    ? raw.listings
    : seed.listings
  ).map((l) => {
    const tpl = seedListingMap.get(l.id);
    return {
      ...(tpl ?? {}),
      ...l,
      companyName: l.companyName ?? tpl?.companyName ?? l.ticker,
      category: l.category ?? tpl?.category ?? "Equity Research",
      whatItInvestigates: l.whatItInvestigates ?? tpl?.whatItInvestigates ?? l.summary,
      questionsAnswered:
        Array.isArray(l.questionsAnswered) && l.questionsAnswered.length > 0
          ? l.questionsAnswered
          : (tpl?.questionsAnswered ?? []),
      sourcesUsed:
        tpl?.sourcesUsed ??
        (Array.isArray(l.sourcesUsed) && l.sourcesUsed.length > 0
          ? l.sourcesUsed
          : []),
      deliverables:
        Array.isArray(l.deliverables) && l.deliverables.length > 0
          ? l.deliverables
          : (tpl?.deliverables ?? []),
      coveragePeriod: l.coveragePeriod ?? tpl?.coveragePeriod ?? "Latest 4 Quarters",
      publishedAt: l.publishedAt ?? tpl?.publishedAt ?? new Date().toISOString(),
      deliveryTerms:
        l.deliveryTerms ??
        tpl?.deliveryTerms ??
        "Protected by Cardano marketplace escrow until delivery proof is approved.",
      published: typeof l.published === "boolean" ? l.published : true,
      featured: typeof l.featured === "boolean" ? l.featured : Boolean(tpl?.featured),
      commitmentStatus: l.commitmentStatus ?? "Prepared",
      cardanoTxHash: l.cardanoTxHash ?? null,
    } as MarketplaceListing;
  });

  const orders = (Array.isArray(raw.orders) ? raw.orders : []).map((o) => ({
    ...o,
    providerId: o.providerId ?? "seed-provider-1",
    network: o.network ?? "preprod",
    deliveryNote: o.deliveryNote ?? null,
  }));

  const rawClaimed = Boolean(
    raw.adminConfig?.adminClaimed && raw.adminConfig?.adminPasswordHash,
  );
  const rawIdentifier = raw.adminConfig?.adminIdentifier?.trim();
  const envId = process.env.ADMIN_IDENTIFIER?.trim();
  const normalizedIdentifier =
    rawClaimed && rawIdentifier
      ? rawIdentifier
      : envId ||
        (rawIdentifier && rawIdentifier !== "ADMIN01" ? rawIdentifier : "INADMIN");

  const adminConfig: PlatformAdminConfig = {
    ...seed.adminConfig,
    ...(raw.adminConfig ?? {}),
    adminIdentifier: normalizedIdentifier,
    brokerageMode: seed.adminConfig.brokerageMode,
  };

  const normalizedAccounts: Record<string, InvestmentAccount> = {};
  if (raw.investmentAccounts && typeof raw.investmentAccounts === "object") {
    for (const [uid, acc] of Object.entries(raw.investmentAccounts)) {
      normalizedAccounts[uid] = {
        ...acc,
        mode: acc.mode === "brokerage" ? "brokerage" : "wallet",
        settledBalanceAda: typeof acc.settledBalanceAda === "number" ? acc.settledBalanceAda : 0,
        totalDepositedAda: typeof acc.totalDepositedAda === "number" ? acc.totalDepositedAda : 0,
        connectedWalletAddress: acc.connectedWalletAddress ?? null,
        connectedWalletNetwork: acc.connectedWalletNetwork ?? null,
      };
    }
  }

  return {
    users,
    companies,
    investmentAssets,
    investmentAccounts: normalizedAccounts,
    holdings: Array.isArray(raw.holdings) ? raw.holdings : [],
    investmentTransactions: Array.isArray(raw.investmentTransactions)
      ? raw.investmentTransactions
      : [],
    portfolioSnapshots: Array.isArray(raw.portfolioSnapshots)
      ? raw.portfolioSnapshots
      : [],
    withdrawals: Array.isArray(raw.withdrawals) ? raw.withdrawals : [],
    scamChecks: Array.isArray(raw.scamChecks) ? raw.scamChecks : [],
    adminConfig,
    reports,
    listings,
    orders,
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    watchlist: raw.watchlist && typeof raw.watchlist === "object" ? raw.watchlist : {},
    recentReports:
      raw.recentReports && typeof raw.recentReports === "object"
        ? raw.recentReports
        : {},
  };
}

let cachedStore: InvestIQStore | null = null;

export function getStore(): InvestIQStore {
  if (cachedStore) return cachedStore;
  if (existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(STORE_PATH, "utf-8")) as Partial<InvestIQStore>;
      if (Array.isArray(parsed.companies) && Array.isArray(parsed.reports)) {
        cachedStore = normalizeStore(parsed);
        return cachedStore;
      }
    } catch {
      // Re-initialize cleanly if store file is corrupt
    }
  }
  cachedStore = createInitialStore();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: InvestIQStore): void {
  cachedStore = store;
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(STORE_PATH, `${JSON.stringify(store, null, 2)}\n`, "utf-8");
}

export function newId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

export function pushNotification(
  store: InvestIQStore,
  input: {
    userId: string;
    title: string;
    message: string;
    category: UserNotification["category"];
  },
): void {
  store.notifications.unshift({
    id: newId("ntf"),
    userId: input.userId,
    title: input.title,
    message: input.message,
    category: input.category,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 200) {
    store.notifications = store.notifications.slice(0, 200);
  }
}
