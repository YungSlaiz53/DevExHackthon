import { useState } from "react";
import { BarChart3, ShoppingBag, Upload, X } from "lucide-react";
import { apiRequest } from "../api";
import type { PageId, PrimaryActivity, UserAccount } from "../types";

const ACTIVITY_CARDS: {
  id: PrimaryActivity;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof BarChart3;
}[] = [
  {
    id: "Analyse",
    title: "Analyse",
    subtitle: "Understand companies & investments",
    description:
      "Research companies, understand financial reports in plain English, compare stocks, ETFs, and funds, and generate verifiable reports.",
    icon: BarChart3,
  },
  {
    id: "Buy",
    title: "Buy",
    subtitle: "Explore investments & research",
    description:
      "Track investments in your portfolio dashboard and purchase independent analyst reports through transparent Cardano escrow.",
    icon: ShoppingBag,
  },
  {
    id: "Provide",
    title: "Provide",
    subtitle: "Publish research & earn ADA",
    description:
      "Publish company research dossiers, set your ADA price, submit delivery proofs, and track escrow payouts.",
    icon: Upload,
  },
];

export function AuthPage({
  onAuthSuccess,
  onNavigate,
}: {
  onAuthSuccess: (user: UserAccount, token: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [step, setStep] = useState<"credentials" | "onboarding">("credentials");

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarName, setAvatarName] = useState<string | null>(null);

  const [pendingUser, setPendingUser] = useState<UserAccount | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [selectedActivity, setSelectedActivity] =
    useState<PrimaryActivity>("Analyse");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Please choose a PNG, JPEG, or WebP profile picture.");
      return;
    }
    if (file.size > 120_000) {
      setError("Profile picture must be 120 KB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        setAvatarName(file.name);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await apiRequest<{ user: UserAccount; token: string }>(
          "/api/auth/login",
          {
            method: "POST",
            body: { identifier: email, password },
          },
        );
        onAuthSuccess(res.user, res.token);
        onNavigate("dashboard");
      } else {
        const res = await apiRequest<{ user: UserAccount; token: string }>(
          "/api/auth/register",
          {
            method: "POST",
            body: {
              name,
              username,
              email,
              password,
              avatarUrl,
              primaryActivity: "Analyse",
            },
          },
        );
        setPendingUser(res.user);
        setPendingToken(res.token);
        setStep("onboarding");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleFinishOnboarding = async () => {
    if (!pendingUser || !pendingToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ user: UserAccount }>("/api/profile", {
        method: "PATCH",
        token: pendingToken,
        body: { primaryActivity: selectedActivity },
      });
      onAuthSuccess(res.user, pendingToken);
      onNavigate("dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save preference",
      );
    } finally {
      setLoading(false);
    }
  };

  if (step === "onboarding" && pendingUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#080808] text-slate-900 dark:text-[#F5F5F5] flex flex-col justify-center px-4 py-12">
        <div className="relative mx-auto w-full max-w-3xl rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-8 space-y-8">
          <button
            type="button"
            onClick={() => onNavigate("landing")}
            aria-label="Close and return to landing page"
            className="absolute right-5 top-5 rounded-md p-2 text-slate-500 dark:text-[#A7A7A7] hover:bg-slate-100 dark:hover:bg-[#111111] hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="space-y-2 pr-8">
            <div className="text-xs font-semibold text-teal-700 dark:text-[#D4AF37]">
              Step 2 of 2 · Welcome, {pendingUser.name}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
              How would you like to use InvestIQ first?
            </h1>
            <p className="text-sm text-slate-600 dark:text-[#A7A7A7]">
              Choose your primary focus to tailor your dashboard. Every feature
              stays unlocked—you can analyse companies, track investments, buy
              reports, or publish research anytime.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {ACTIVITY_CARDS.map((card) => {
              const Icon = card.icon;
              const selected = selectedActivity === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedActivity(card.id)}
                  className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                    selected
                      ? "border-teal-600 bg-teal-50/70 dark:border-[#D4AF37] dark:bg-[#111111]"
                      : "border-slate-200 dark:border-[#8C6A22]/30 bg-white dark:bg-[#111111]/60 hover:border-slate-300 dark:hover:border-[#8C6A22]"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Icon className="h-5 w-5 text-teal-700 dark:text-[#D4AF37]" />
                      <span className="text-xs font-medium text-teal-700 dark:text-[#E8CD82]">
                        {selected ? "Selected" : "Choose"}
                      </span>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-slate-900 dark:text-[#F5F5F5]">
                        {card.title}
                      </div>
                      <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                        {card.subtitle}
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A7A7A7]">
                      {card.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-[#8C6A22]/30 pt-5">
            <span className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Account: @{pendingUser.username}
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={handleFinishOnboarding}
              className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-6 py-2.5 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
            >
              {loading ? "Preparing Dashboard…" : "Continue to Dashboard"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080808] text-slate-900 dark:text-[#F5F5F5] flex flex-col justify-center px-4 py-12">
      <div className="relative mx-auto w-full max-w-md rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate("landing")}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#E8CD82]"
          >
            InvestIQ
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-md bg-slate-100 dark:bg-[#111111] p-1 border border-transparent dark:border-[#8C6A22]/30">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  mode === "login"
                    ? "bg-white dark:bg-[#D4AF37] text-slate-900 dark:text-[#080808] shadow-sm"
                    : "text-slate-600 dark:text-[#A7A7A7] hover:text-slate-900 dark:hover:text-[#F5F5F5]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  mode === "register"
                    ? "bg-white dark:bg-[#D4AF37] text-slate-900 dark:text-[#080808] shadow-sm"
                    : "text-slate-600 dark:text-[#A7A7A7] hover:text-slate-900 dark:hover:text-[#F5F5F5]"
                }`}
              >
                Create Account
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("landing")}
              aria-label="Close and return to landing page"
              className="rounded-md p-1.5 text-slate-500 dark:text-[#A7A7A7] hover:bg-slate-100 dark:hover:bg-[#111111] hover:text-slate-900 dark:hover:text-[#E8CD82] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-[#F5F5F5]">
            {mode === "login"
              ? "Welcome back to InvestIQ"
              : "Create your InvestIQ account"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            {mode === "login"
              ? "Sign in with your email address or username."
              : "Quick personal sign-up—no organization required."}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleCredentialsSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5] focus:border-teal-600 dark:focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="alex_rivera"
                  className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5] focus:border-teal-600 dark:focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              {mode === "login" ? "Email Address or Username" : "Email Address"}
            </label>
            <input
              type={mode === "login" ? "text" : "email"}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                mode === "login" ? "you@example.com or username" : "you@example.com"
              }
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5] focus:border-teal-600 dark:focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5] focus:border-teal-600 dark:focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          {mode === "register" && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                Profile Picture (Optional)
              </label>
              <div className="flex items-center gap-3">
                {avatarUrl && (
                  <img
                    src={avatarUrl}
                    alt="Profile preview"
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-full object-cover border border-slate-200 dark:border-[#8C6A22]"
                  />
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="block w-full text-xs text-slate-500 dark:text-[#A7A7A7] file:mr-3 file:rounded-md file:border file:border-slate-300 dark:file:border-[#8C6A22]/50 file:bg-slate-50 dark:file:bg-[#111111] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 dark:file:text-[#E8CD82]"
                />
              </div>
              {avatarName && (
                <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Selected: {avatarName}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50 transition-colors"
          >
            {loading
              ? "Please wait…"
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
