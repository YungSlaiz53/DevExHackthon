import { Moon, Sun } from "lucide-react";
import type { PageId } from "../types";

export function LandingPage({
  onNavigate,
  isAuthenticated,
  theme,
  onToggleTheme,
}: {
  onNavigate: (page: PageId) => void;
  isAuthenticated: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#080808] dark:text-[#F5F5F5] transition-colors">
      {/* Three-Zone Top Bar */}
      <header className="border-b border-slate-200 bg-white dark:border-[#8C6A22]/35 dark:bg-[#111111]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => onNavigate("landing")}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#E8CD82] whitespace-nowrap shrink-0"
          >
            InvestIQ
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-[#A7A7A7]">
            <button
              type="button"
              onClick={() => onNavigate("discover")}
              className="hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              Analyse Companies
            </button>
            <button
              type="button"
              onClick={() => onNavigate("investments")}
              className="hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              Discover Investments
            </button>
            <button
              type="button"
              onClick={() => onNavigate("marketplace")}
              className="hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              Buy Research
            </button>
            <button
              type="button"
              onClick={() => onNavigate("verify-investment")}
              className="hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              Verify an Investment
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle dark or light theme"
              className="rounded-md border border-slate-200 dark:border-[#8C6A22]/50 p-2 text-slate-600 dark:text-[#E8CD82] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors shrink-0"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                onNavigate(isAuthenticated ? "dashboard" : "auth")
              }
              className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? "Open Dashboard" : "Sign In"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-6 py-16 space-y-24">
        {/* Hero Section */}
        <section className="grid gap-12 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-wider uppercase text-teal-700 dark:text-[#D4AF37]">
              Company Research · Portfolio Tracking · Investment Verification
            </p>
            <h1
              className="font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5] leading-[1.1]"
              style={{
                fontSize: "clamp(2.25rem, 4vw, 3.5rem)",
                textWrap: "balance",
              }}
            >
              Understand companies. Verify opportunities. Invest with clarity.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              InvestIQ helps you study company financial reports in plain English,
              explore stocks, ETFs, index funds, and bonds, verify unfamiliar
              investment links for warning signs, and access verifiable analyst
              research in one place.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() =>
                  onNavigate(isAuthenticated ? "dashboard" : "auth")
                }
                className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
              >
                {isAuthenticated ? "Go to Workspace" : "Get Started"}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("investments")}
                className="rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-white dark:bg-[#171717] px-6 py-3 text-sm font-medium text-slate-800 dark:text-[#F5F5F5] hover:bg-slate-50 dark:hover:bg-[#111111] transition-colors whitespace-nowrap shrink-0"
              >
                Discover Investments
              </button>
            </div>
          </div>

          {/* Investor-Friendly Dashboard Preview */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-7 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#8C6A22]/30 pb-4">
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-[#D4AF37]">
                  Company Snapshot &amp; Financial Preview
                </div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Plain-English Fundamentals
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-[#E8CD82]">
                Company Financial Reports
              </span>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25">
              {[
                {
                  ticker: "AAPL",
                  company: "Apple Inc.",
                  highlight: "Revenue, profit, leadership & ownership in plain English",
                  metric: "$395.8B",
                },
                {
                  ticker: "MSFT",
                  company: "Microsoft Corporation",
                  highlight: "Cloud revenue trends, competitors & business risks",
                  metric: "$261.8B",
                },
                {
                  ticker: "NVDA",
                  company: "NVIDIA Corporation",
                  highlight: "Quarterly cash flow, debt & official financial disclosures",
                  metric: "$130.5B",
                },
              ].map((row) => (
                <div
                  key={row.ticker}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
                      {row.company}{" "}
                      <span className="font-mono text-xs text-slate-500 dark:text-[#E8CD82]">
                        ({row.ticker})
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-[#A7A7A7] truncate">
                      {row.highlight}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                      {row.metric}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                      Trailing Revenue
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-[#111111] border border-slate-200/70 dark:border-[#8C6A22]/30 p-4 text-xs leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              Every research report can record a verifiable digital fingerprint on
              Cardano so readers can confirm the document has not changed after
              publication.
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="space-y-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
              Research, portfolio simulation, and scam protection in one workspace.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-7 space-y-6">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-teal-700 dark:text-[#D4AF37]">
                  Analyse &amp; Discover
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Understand companies, ETFs, funds, and bonds clearly.
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                  Review financial performance, leadership, ownership, and risks,
                  explore global stocks and fixed-income funds, and track demo
                  portfolio holdings with transparent ROI calculation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("investments")}
                className="w-fit rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap"
              >
                Explore Investments
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-7 space-y-6">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-teal-700 dark:text-[#D4AF37]">
                  Verify Before Investing
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Check unfamiliar investment links for warning signs.
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                  Paste an investment website or promotional link to inspect
                  operator claims, brand impersonation indicators, regulatory
                  gaps, and suspicious return promises.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("verify-investment")}
                className="w-fit rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap"
              >
                Verify an Investment
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-7 space-y-6">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-teal-700 dark:text-[#D4AF37]">
                  Buy &amp; Provide Research
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Independent analyst reports backed by Cardano escrow.
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                  Purchase verified research reports or publish your own company
                  dossiers with SHA-256 integrity proofs and transparent ADA
                  escrow settlement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("marketplace")}
                className="w-fit rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap"
              >
                Browse Marketplace
              </button>
            </div>
          </div>
        </section>

        {/* How InvestIQ Works */}
        <section className="space-y-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            A transparent workflow for everyday and experienced investors.
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "Step 1",
                title: "Explore",
                text: "Search US and international stocks, ETFs, index funds, bonds, and company profiles.",
              },
              {
                step: "Step 2",
                title: "Understand",
                text: "Read plain-English financial breakdowns and structured AI analysis separating facts from scenarios.",
              },
              {
                step: "Step 3",
                title: "Verify",
                text: "Check unfamiliar investment links for suspicious warning signs and verify research report fingerprints.",
              },
              {
                step: "Step 4",
                title: "Track",
                text: "Monitor simulated portfolio holdings, cost basis, settled cash, and withdrawal rules cleanly.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/35 bg-white dark:bg-[#171717] p-6 space-y-2.5"
              >
                <div className="text-xs font-semibold text-teal-700 dark:text-[#D4AF37]">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust and Transparency */}
        <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-8 sm:p-10 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
              Honest boundaries between demo brokerage and blockchain records.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              InvestIQ clearly separates simulated demo portfolio execution from
              real regulated brokerage custody, and separates research report
              integrity verification on Cardano from financial advice.
            </p>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              Marketplace reports record canonical SHA-256 fingerprints on
              Cardano so buyers and readers can verify that documents match what
              was published.
            </p>
          </div>
          <div className="lg:col-span-5 rounded-lg border border-amber-300/70 dark:border-[#8C6A22] bg-amber-50 dark:bg-[#111111] p-6 space-y-2">
            <div className="text-xs font-semibold text-amber-900 dark:text-[#E8CD82]">
              Important Investor Notice
            </div>
            <p className="text-sm leading-relaxed text-amber-950 dark:text-[#A7A7A7]">
              InvestIQ provides educational research and demo portfolio
              simulation when live brokerage keys are not connected. Always
              review official company disclosures and verify operator
              registrations independently.
            </p>
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-xl bg-slate-900 dark:bg-[#111111] border border-slate-800 dark:border-[#8C6A22]/50 px-8 py-12 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white dark:text-[#F5F5F5]">
            Make your next investment decision better informed.
          </h2>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-300 dark:text-[#A7A7A7]">
            Create a personal InvestIQ account to analyse companies, track
            investments, verify links, and access independent research.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() =>
                onNavigate(isAuthenticated ? "dashboard" : "auth")
              }
              className="rounded-md bg-teal-600 dark:bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-white dark:text-[#080808] hover:bg-teal-500 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap"
            >
              {isAuthenticated ? "Open Workspace" : "Create Your Account"}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("verify-investment")}
              className="rounded-md border border-slate-600 dark:border-[#8C6A22]/60 px-6 py-3 text-sm font-medium text-white dark:text-[#E8CD82] hover:bg-slate-800 dark:hover:bg-[#171717] transition-colors whitespace-nowrap"
            >
              Verify an Investment Link
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-[#8C6A22]/35 bg-white dark:bg-[#111111] py-8">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500 dark:text-[#A7A7A7]">
          <span>InvestIQ · Investment Research, Portfolio &amp; Verification</span>
          <span>
            Educational research, demo brokerage simulation &amp; Preprod Cardano marketplace
          </span>
        </div>
      </footer>
    </div>
  );
}
