export type PrimaryActivity = "Analyse" | "Buy" | "Provide";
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

export type PageId =
  | "landing"
  | "auth"
  | "dashboard"
  | "discover"
  | "investments"
  | "asset-detail"
  | "portfolio"
  | "saved"
  | "research"
  | "assistant"
  | "marketplace"
  | "provider"
  | "my-reports"
  | "report"
  | "verify-investment"
  | "verify"
  | "wallet"
  | "transactions"
  | "notifications"
  | "settings"
  | "admin";

export interface UserAccount {
  id: string;
  email: string;
  username: string;
  name: string;
  avatarUrl: string | null;
  primaryActivity: PrimaryActivity;
  defaultNetwork: CardanoNetworkId;
  riskTolerance: "Conservative" | "Balanced" | "Growth";
  createdAt: string;
}

export interface QuarterlyMetric {
  period: string;
  revenueUsdM: number;
  ebitdaUsdM: number;
  freeCashFlowUsdM: number;
}

export interface Company {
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
}

export type AssetType =
  | "US Stock"
  | "International Stock"
  | "ETF"
  | "Index Fund"
  | "Bond / Fixed Income"
  | "Ecosystem Benchmark";

export interface InvestmentAsset {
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
  tradableStatus: "DemoBrokerageAvailable" | "ResearchOnly";
  supportsFractional: boolean;
  summary: string;
  keyHoldingsOrBusiness: string;
  dataSource: string;
  dataAsOfDate: string;
  priceDisclaimer: string;
}

export interface InvestmentAccount {
  userId: string;
  mode: "demo" | "brokerage";
  settledCashUsd: number;
  unsettledCashUsd: number;
  reservedCashUsd: number;
  realizedProfitLossUsd: number;
  totalDepositedUsd: number;
  updatedAt: string;
}

export interface InvestmentHolding {
  id: string;
  userId: string;
  ticker: string;
  name: string;
  assetType: AssetType;
  quantity: number;
  totalCostUsd: number;
  averagePurchasePriceUsd: number;
  updatedAt: string;
  currentPriceUsd: number;
  dailyChangePct: number;
  currentHoldingValueUsd: number;
  unrealizedProfitLossUsd: number;
  roiPct: number;
  market: string;
  dataAsOfDate: string;
}

export interface InvestmentTransaction {
  id: string;
  userId: string;
  kind:
    | "Buy"
    | "Sell"
    | "DemoDeposit"
    | "Withdrawal"
    | "AdaTransferNote"
    | "Settlement";
  ticker: string | null;
  assetName: string | null;
  quantity: number | null;
  unitPriceUsd: number | null;
  grossAmountUsd: number;
  feeUsd: number;
  netAmountUsd: number;
  paymentMethod: string;
  executionMode: "DemoSimulated" | "LiveBrokerage" | "CardanoPreprod";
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
}

export interface PortfolioSnapshot {
  id: string;
  userId: string;
  timestamp: string;
  totalPortfolioValueUsd: number;
  holdingsValueUsd: number;
  cashBalanceUsd: number;
  totalCostBasisUsd: number;
  note: string;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  amountUsd: number;
  feeUsd: number;
  netPayoutUsd: number;
  destinationType: "BankACH" | "BrokerageWire";
  destinationLabel: string;
  status: "Pending" | "Completed" | "Failed";
  estimatedSettlement: string;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioOverviewPayload {
  brokerageStatus: {
    mode: "demo" | "live";
    label: string;
    notice: string;
    supportsFractional: boolean;
    settlementWindowLabel: string;
  };
  account: InvestmentAccount;
  summary: {
    totalInvestmentValueUsd: number;
    totalHoldingsValueUsd: number;
    totalCostBasisUsd: number;
    availableCashUsd: number;
    unsettledCashUsd: number;
    reservedCashUsd: number;
    unrealizedProfitLossUsd: number;
    realizedProfitLossUsd: number;
    overallRoiPct: number;
  };
  holdings: InvestmentHolding[];
  allocation: {
    category: string;
    valueUsd: number;
    sharePct: number;
  }[];
  snapshots: PortfolioSnapshot[];
  transactions: InvestmentTransaction[];
  withdrawals: WithdrawalRequest[];
}

export type VerificationStatusText =
  | "Verified against available official records."
  | "Appears legitimate, but further checks are needed."
  | "Suspicious — important warning signs found."
  | "Unverified — insufficient reliable evidence.";

export interface ScamVerificationReport {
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
}

export interface ResearchReport {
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
}

export interface MarketplaceListing {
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
}

export interface EscrowOrder {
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
}

export interface LedgerTx {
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
}

export interface UserNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: "Research" | "Marketplace" | "Cardano" | "Account" | "Investments";
  read: boolean;
  createdAt: string;
}

export interface CardanoInfraStatus {
  network: CardanoNetworkId;
  networkOperational: boolean;
  networkReadOnly: boolean;
  networkNotice: string;
  demeterPorts: {
    service: string;
    portId: string;
    configured: boolean;
    sourceEnv: string;
  }[];
  mainnetStatus: {
    endpointsConfigured: boolean;
    validatorsDeployed: boolean;
    readOnly: boolean;
    notice: string;
  };
  yaciDevnet: {
    configured: boolean;
    indexerUrlSet: boolean;
  };
  blueprintReady: boolean;
  settingsDeployed: boolean;
  contractsLibrary: {
    aikenPackage: string;
    meshjsPackage: string;
    meshjsVersion: string;
  };
  validators: {
    title: string;
    hash: string;
    compiledBytes: number;
  }[];
  escrowAddressPreview: string | null;
  registryAddressPreview: string | null;
}

export interface WalletConnection {
  providerKey: string;
  providerName: string;
  networkId: number | null;
  address: string;
  lovelaceHex?: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  username: string;
  email: string;
  primaryActivity: PrimaryActivity;
  defaultNetwork: CardanoNetworkId;
  riskTolerance: "Conservative" | "Balanced" | "Growth";
  createdAt: string;
  settledCashUsd: number;
  unsettledCashUsd: number;
  holdingsCount: number;
  holdingsValueUsd: number;
  holdings: {
    ticker: string;
    name: string;
    quantity: number;
    valueUsd: number;
  }[];
  transactionsCount: number;
  withdrawalsCount: number;
  reportsCount: number;
  escrowOrdersCount: number;
  suspiciousChecksCount: number;
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    newRegistrations7d: number;
    totalInvestmentVolumeUsd: number;
    completedPurchasesCount: number;
    totalWithdrawalsUsd: number;
    totalWithdrawalsCount: number;
    activeHoldingsCount: number;
    aggregateHoldingsValueUsd: number;
    totalSettledCashUsd: number;
    totalUnsettledCashUsd: number;
    marketplaceReportsCount: number;
    marketplaceListingsCount: number;
    pendingTransactions: number;
    failedTransactions: number;
    flaggedScamLinks: number;
  };
  platformConfig: {
    platformCardanoNetwork: CardanoNetworkId;
    brokerageMode: "demo" | "live";
    liveBrokerageConfigured: boolean;
    marketDataNotice: string;
    geminiConfigured: boolean;
    updatedAt: string;
  };
  cardanoStatus: CardanoInfraStatus;
  assetBreakdown: {
    ticker: string;
    name: string;
    totalQuantity: number;
    totalValueUsd: number;
    holderCount: number;
  }[];
  recentTransactions: InvestmentTransaction[];
  recentWithdrawals: WithdrawalRequest[];
  recentScamChecks: ScamVerificationReport[];
}
