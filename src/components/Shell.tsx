import { useState } from "react";
import {
  Bell,
  Bookmark,
  Briefcase,
  Compass,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Sun,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import type {
  CardanoNetworkId,
  PageId,
  UserAccount,
  WalletConnection,
} from "../types";

// Exact 13-item navigation requested for regular users (Admin dashboard is strictly separate)
const NAV_ITEMS: {
  id: PageId;
  label: string;
  section: "Workspace" | "Investments" | "Research & Ledger" | "Account";
  icon: typeof LayoutDashboard;
}[] = [
  { id: "dashboard", label: "Overview", section: "Workspace", icon: LayoutDashboard },
  { id: "discover", label: "Analyse Companies", section: "Workspace", icon: Search },
  { id: "investments", label: "Discover Investments", section: "Investments", icon: Compass },
  { id: "portfolio", label: "My Investments", section: "Investments", icon: Briefcase },
  { id: "marketplace", label: "Buy Research", section: "Research & Ledger", icon: ShoppingBag },
  { id: "provider", label: "Provide Research", section: "Research & Ledger", icon: Upload },
  { id: "my-reports", label: "My Reports", section: "Research & Ledger", icon: FileText },
  { id: "verify-investment", label: "Verify an Investment", section: "Research & Ledger", icon: ShieldAlert },
  { id: "saved", label: "Saved Companies", section: "Workspace", icon: Bookmark },
  { id: "wallet", label: "Wallet", section: "Account", icon: Wallet },
  { id: "transactions", label: "Transactions", section: "Account", icon: History },
  { id: "notifications", label: "Messages / Notifications", section: "Account", icon: Bell },
  { id: "settings", label: "Profile and Settings", section: "Account", icon: Settings },
];

const SECONDARY_LABELS: Partial<Record<PageId, string>> = {
  research: "Company Analysis",
  assistant: "AI Investment Analyst",
  "asset-detail": "Investment Details",
  report: "Report Details",
  verify: "Document Verification",
};

export function WorkspaceShell({
  activePage,
  onNavigate,
  user,
  wallet,
  network,
  theme,
  onToggleTheme,
  unreadNotifications,
  onSignOut,
  children,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  user: UserAccount | null;
  wallet: WalletConnection | null;
  network: CardanoNetworkId;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  unreadNotifications: number;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLabel =
    NAV_ITEMS.find((item) => item.id === activePage)?.label ??
    SECONDARY_LABELS[activePage] ??
    "InvestIQ";

  const sections: Array<
    "Workspace" | "Investments" | "Research & Ledger" | "Account"
  > = ["Workspace", "Investments", "Research & Ledger", "Account"];

  const networkText =
    network === "mainnet"
      ? "MAINNET (Read-only)"
      : network === "devnet"
        ? "YACI DEVKIT"
        : "PREPROD";

  const isNavActive = (itemId: PageId) => {
    if (activePage === itemId) return true;
    if (
      itemId === "discover" &&
      (activePage === "research" || activePage === "assistant")
    ) {
      return true;
    }
    if (itemId === "investments" && activePage === "asset-detail") return true;
    if (itemId === "my-reports" && activePage === "report") return true;
    if (itemId === "verify-investment" && activePage === "verify") return true;
    return false;
  };

  const renderNav = () => (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      {sections.map((section) => (
        <div key={section} className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#8C6A22]">
            {section}
          </div>
          {NAV_ITEMS.filter((i) => i.section === section).map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-slate-900 text-white dark:bg-[#D4AF37] dark:text-[#080808]"
                    : "text-slate-600 dark:text-[#A7A7A7] hover:bg-slate-100 dark:hover:bg-[#171717] hover:text-slate-900 dark:hover:text-[#F5F5F5]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === "notifications" && unreadNotifications > 0 && (
                  <span className="font-mono text-xs tabular-nums opacity-85 shrink-0">
                    ({unreadNotifications})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#080808] dark:text-[#F5F5F5]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 dark:border-[#8C6A22]/35 bg-white dark:bg-[#111111] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-[#8C6A22]/35 px-5">
          <button
            type="button"
            onClick={() => onNavigate("landing")}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#E8CD82] whitespace-nowrap"
          >
            InvestIQ
          </button>
          <span className="font-mono text-[11px] font-medium text-teal-700 dark:text-[#D4AF37]">
            {network.toUpperCase()}
          </span>
        </div>

        {renderNav()}

        <div className="border-t border-slate-200 dark:border-[#8C6A22]/35 px-5 py-4 text-xs text-slate-500 dark:text-[#A7A7A7] space-y-1">
          <div className="font-medium text-slate-800 dark:text-[#F5F5F5]">
            Platform Network: <span className="font-mono dark:text-[#E8CD82]">{networkText}</span>
          </div>
          <div className="truncate font-mono text-[11px]">
            Wallet:{" "}
            {wallet
              ? `${wallet.address.slice(0, 14)}…`
              : "Not connected"}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white dark:bg-[#111111] border-r border-slate-200 dark:border-[#8C6A22]/35">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-[#8C6A22]/35 px-5">
              <span className="text-lg font-bold text-slate-900 dark:text-[#E8CD82]">
                InvestIQ
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-2 text-slate-600 dark:text-[#A7A7A7] hover:bg-slate-100 dark:hover:bg-[#171717]"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-[#8C6A22]/35 bg-white dark:bg-[#111111] px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-slate-600 dark:text-[#A7A7A7] hover:bg-slate-100 dark:hover:bg-[#171717] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-[#A7A7A7] truncate">
              <span>InvestIQ</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-[#F5F5F5] truncate">
                {currentLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark theme"
              className="rounded-md border border-slate-200 dark:border-[#8C6A22]/50 p-2 text-slate-700 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate("wallet")}
              className="hidden rounded-md border border-slate-200 dark:border-[#8C6A22]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#171717] sm:inline-flex whitespace-nowrap shrink-0"
            >
              {wallet
                ? `${network.toUpperCase()} · ${wallet.address.slice(0, 10)}…`
                : `Network: ${network.toUpperCase()}`}
            </button>

            {user ? (
              <div className="flex items-center gap-3">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-7 w-7 rounded-full object-cover border border-slate-200 dark:border-[#8C6A22]"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 dark:bg-[#D4AF37] text-xs font-semibold text-white dark:text-[#080808]">
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span className="hidden text-sm font-medium text-slate-700 dark:text-[#F5F5F5] md:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="rounded-md bg-slate-900 dark:bg-[#171717] dark:border dark:border-[#8C6A22]/50 px-3.5 py-1.5 text-xs font-medium text-white dark:text-[#E8CD82] hover:bg-slate-800 dark:hover:bg-[#8C6A22]/20 whitespace-nowrap shrink-0"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("auth")}
                className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-1.5 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
