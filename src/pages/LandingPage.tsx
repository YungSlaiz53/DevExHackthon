import { Moon, Sun } from "lucide-react";
import type { PageId } from "../types";

export function LandingPage({
  onNavigate,
  onBrandClick,
  isAuthenticated,
  theme,
  onToggleTheme,
}: {
  onNavigate: (page: PageId) => void;
  onBrandClick: () => void;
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
            onClick={onBrandClick}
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
              onClick={() => onNavigate("verify-investment")}
              className="hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              Verify an Investment
            </button>
            <button
              type="button"
              onClick={() => onNavigate("wallet")}
              className="hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors whitespace-nowrap shrink-0"
            >
              Cardano Wallet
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
              Company Research · Live Market ROI · Cardano Wallet Investing
            </p>
            <h1
              className="font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5] leading-[1.1]"
              style={{
                fontSize: "clamp(2.25rem, 4vw, 3.5rem)",
                textWrap: "balance",
              }}
            >
              Understand companies. Connect your wallet. Invest with live market clarity.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
              InvestIQ helps you study company financial disclosures in plain
              English, connect your Cardano CIP-30 wallet on Preprod or Mainnet,
              track live market stock &amp; ETF ROI updated every 10 seconds,
              and verify unfamiliar investment links before risking capital.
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
              Connect Lace, Eternl, Nami, Vespr, Flint, Typhon, Yoroi, NuFi,
              or Begin to fund positions strictly from your wallet and track
              real-time portfolio ROI.
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="space-y-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
              Research, live market investing, and scam verification in one workspace.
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
                  explore global stocks and fixed-income funds, and inspect live
                  10-second market quotes.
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
                  Wallet-Backed Investing
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Connect any Cardano CIP-30 wallet and track live ROI.
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                  Every account starts at $0.00 / 0.00 ADA. Connect your Cardano
                  wallet, fund positions on the active network, watch ROI% move
                  with live stock feeds, and withdraw settled proceeds back to
                  your wallet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("wallet")}
                className="w-fit rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] transition-colors whitespace-nowrap"
              >
                Connect Cardano Wallet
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
          </div>
        </section>

        {/* How InvestIQ Works */}
        <section className="space-y-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            A transparent workflow from wallet connection to live ROI tracking.
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "Step 1",
                title: "Connect Wallet",
                text: "Link Lace, Eternl, Nami, Vespr, Flint, Typhon, Yoroi, or other CIP-30 wallets matching the active network.",
              },
              {
                step: "Step 2",
                title: "Analyse",
                text: "Read plain-English financial breakdowns and structured AI analysis separating facts from scenarios.",
              },
              {
                step: "Step 3",
                title: "Verify & Invest",
                text: "Check unfamiliar investment links for warning signs and execute wallet-funded buys against live quotes.",
              },
              {
                step: "Step 4",
                title: "Track & Withdraw",
                text: "Watch live ROI% update every 10 seconds with market movement and withdraw settled funds back to your wallet.",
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

        {/* Final CTA */}
        <section className="rounded-xl bg-slate-900 dark:bg-[#111111] border border-slate-800 dark:border-[#8C6A22]/50 px-8 py-12 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white dark:text-[#F5F5F5]">
            Make your next investment decision better informed.
          </h2>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-300 dark:text-[#A7A7A7]">
            Create a personal InvestIQ account to analyse companies, connect
            your Cardano wallet, track live market ROI, and verify links.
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
          <span>InvestIQ · Company Research, Portfolio ROI &amp; Link Verification</span>
          <span>Live market quotes · Multi-wallet Cardano CIP-30 integration</span>
        </div>
      </footer>
    </div>
  );
}
