import { GoogleGenAI, Type } from "@google/genai";
import type { Company, InvestmentAsset } from "./store.js";

export type AiAnalysisResult = {
  title: string;
  rating: "Outperform" | "Neutral" | "Underperform";
  targetPriceUsd: number;
  executiveSummary: string;
  valuationThesis: string;
  reportedFacts: string[];
  calculatedMetrics: string[];
  analystInterpretation: string[];
  hypotheticalScenarios: string[];
  unknownOrUnverified: string[];
  sourcesCited: string[];
  riskFactors: string[];
  disclaimer: string;
};

export async function generateResearchWithGemini(input: {
  company?: Company;
  asset?: InvestmentAsset;
  prompt: string;
  portfolioSummary?: string | null;
}): Promise<AiAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to run AI investment analysis.",
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const targetName = input.company?.name ?? input.asset?.name ?? "Selected Asset";
  const targetTicker = input.company?.ticker ?? input.asset?.ticker ?? "ASSET";
  const referencePrice = input.company?.priceUsd ?? input.asset?.priceUsd ?? 100;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const systemInstruction =
    "You are an approachable, clear-spoken financial research analyst at InvestIQ. " +
    "Write in plain English so everyday investors understand the company, ETF, index fund, bond, or portfolio topic without confusing jargon. " +
    "Ground all figures strictly in the supplied company/investment data. " +
    "You MUST cleanly separate: (1) reportedFacts, (2) calculatedMetrics, (3) analystInterpretation, (4) hypotheticalScenarios (clearly non-predictive illustrative scenarios only), and (5) unknownOrUnverified items. " +
    "Never promise returns, never fabricate live quotes or filings, and never give personalized buy/sell guarantees.";

  const contextLines: string[] = [];
  if (input.company) {
    contextLines.push(
      `Company: ${input.company.name} (${input.company.ticker})`,
      `What it does: ${input.company.whatItDoes}`,
      `Leadership: ${JSON.stringify(input.company.leadership)}`,
      `Ownership & Shares: ${JSON.stringify(input.company.ownership)}`,
      `Financial Summary (${input.company.reportingPeriod}, source: ${input.company.dataSource}, as of ${input.company.dataAsOfDate}): ${JSON.stringify(input.company.financialSummary)}`,
      `Price: $${input.company.priceUsd} | Market Cap: $${input.company.marketCapUsdB}B`,
      `Multiples: P/E=${input.company.peRatio}x, EV/EBITDA=${input.company.evEbitda}x, FCF Yield=${input.company.fcfYieldPct}%, Gross Margin=${input.company.grossMarginPct}%, ROE=${input.company.roePct}%`,
      `Quarterly Results: ${JSON.stringify(input.company.quarterly)}`,
      `Competitors: ${input.company.competitors.join(", ")}`,
      `Known Risks: ${input.company.riskFactors.join("; ")}`,
      `Sources: ${input.company.publicFilings.map((f) => `${f.label} (${f.period}, ${f.source})`).join("; ")}`,
    );
  }
  if (input.asset) {
    contextLines.push(
      `Investment Product: ${input.asset.name} (${input.asset.ticker}) · Type: ${input.asset.assetType} · Market: ${input.asset.market}`,
      `Summary: ${input.asset.summary}`,
      `Holdings / Business: ${input.asset.keyHoldingsOrBusiness}`,
      `Reference Snapshot Price: $${input.asset.priceUsd} (${input.asset.changePct24h}% 24h) | Yield: ${input.asset.dividendYieldPct}% | Expense Ratio: ${input.asset.expenseRatioPct ?? "N/A"}% | Risk Level: ${input.asset.riskLevel}`,
      `Source: ${input.asset.dataSource} (As of ${input.asset.dataAsOfDate})`,
    );
  }
  if (input.portfolioSummary) {
    contextLines.push(`User Portfolio Snapshot (if relevant): ${input.portfolioSummary}`);
  }
  contextLines.push(`User Question: ${input.prompt}`);

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: contextLines.join("\n"),
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          rating: { type: Type.STRING },
          targetPriceUsd: { type: Type.NUMBER },
          executiveSummary: { type: Type.STRING },
          valuationThesis: { type: Type.STRING },
          reportedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          calculatedMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
          analystInterpretation: { type: Type.ARRAY, items: { type: Type.STRING } },
          hypotheticalScenarios: { type: Type.ARRAY, items: { type: Type.STRING } },
          unknownOrUnverified: { type: Type.ARRAY, items: { type: Type.STRING } },
          sourcesCited: { type: Type.ARRAY, items: { type: Type.STRING } },
          riskFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          "title",
          "rating",
          "targetPriceUsd",
          "executiveSummary",
          "valuationThesis",
          "reportedFacts",
          "calculatedMetrics",
          "analystInterpretation",
          "hypotheticalScenarios",
          "unknownOrUnverified",
          "sourcesCited",
          "riskFactors",
        ],
      },
    },
  });

  const raw = (response.text ?? "").trim();
  if (!raw) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(raw) as Partial<AiAnalysisResult>;
  const rating: AiAnalysisResult["rating"] =
    parsed.rating === "Underperform" || parsed.rating === "Neutral"
      ? parsed.rating
      : "Outperform";

  const fallbackSource =
    input.company?.dataSource ??
    input.asset?.dataSource ??
    "InvestIQ Reference Dataset";

  return {
    title: parsed.title || `${targetName} (${targetTicker}) Investment Research Brief`,
    rating,
    targetPriceUsd: Number(parsed.targetPriceUsd) || referencePrice,
    executiveSummary:
      parsed.executiveSummary ||
      input.company?.whatItDoes ||
      input.asset?.summary ||
      "",
    valuationThesis:
      parsed.valuationThesis ||
      `Educational analysis grounded in ${fallbackSource}.`,
    reportedFacts:
      Array.isArray(parsed.reportedFacts) && parsed.reportedFacts.length > 0
        ? parsed.reportedFacts.slice(0, 6).map(String)
        : [
            `Reference price snapshot: $${referencePrice.toFixed(2)}`,
            `Data source: ${fallbackSource}`,
          ],
    calculatedMetrics:
      Array.isArray(parsed.calculatedMetrics) && parsed.calculatedMetrics.length > 0
        ? parsed.calculatedMetrics.slice(0, 5).map(String)
        : input.company
          ? [
              `P/E multiple: ${input.company.peRatio}x · EV/EBITDA: ${input.company.evEbitda}x`,
              `Gross margin: ${input.company.grossMarginPct}% · ROE: ${input.company.roePct}%`,
            ]
          : [
              `Reference 24h change: ${input.asset?.changePct24h ?? 0}% · Dividend yield: ${input.asset?.dividendYieldPct ?? 0}%`,
            ],
    analystInterpretation:
      Array.isArray(parsed.analystInterpretation) && parsed.analystInterpretation.length > 0
        ? parsed.analystInterpretation.slice(0, 5).map(String)
        : ["Interpretation reflects supplied reference disclosures and product structure."],
    hypotheticalScenarios:
      Array.isArray(parsed.hypotheticalScenarios) && parsed.hypotheticalScenarios.length > 0
        ? parsed.hypotheticalScenarios.slice(0, 4).map(String)
        : ["Hypothetical scenario (non-predictive): Earnings or interest-rate shifts could cause valuation multiples to expand or compress."],
    unknownOrUnverified:
      Array.isArray(parsed.unknownOrUnverified) && parsed.unknownOrUnverified.length > 0
        ? parsed.unknownOrUnverified.slice(0, 4).map(String)
        : ["Live real-time exchange order book and future quarterly earnings are not verified in delayed reference snapshots."],
    sourcesCited:
      Array.isArray(parsed.sourcesCited) && parsed.sourcesCited.length > 0
        ? parsed.sourcesCited.slice(0, 5).map(String)
        : input.company
          ? input.company.publicFilings.map((f) => `${f.label} (${f.period})`)
          : [fallbackSource],
    riskFactors:
      Array.isArray(parsed.riskFactors) && parsed.riskFactors.length > 0
        ? parsed.riskFactors.slice(0, 5).map(String)
        : input.company?.riskFactors ?? [
            `Market volatility and product-specific risk (${input.asset?.riskLevel ?? "Moderate"} profile).`,
          ],
    disclaimer:
      "Educational research synthesis only. InvestIQ does not provide personalized investment advice or guarantee investment returns.",
  };
}
