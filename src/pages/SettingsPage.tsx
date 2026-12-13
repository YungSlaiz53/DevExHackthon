import { useState } from "react";
import { apiRequest } from "../api";
import type {
  CardanoInfraStatus,
  CardanoNetworkId,
  PrimaryActivity,
  UserAccount,
} from "../types";

export function SettingsPage({
  user,
  token,
  cardanoStatus,
  activeNetwork,
  theme,
  onToggleTheme,
  onProfileUpdated,
}: {
  user: UserAccount;
  token: string;
  cardanoStatus: CardanoInfraStatus | null;
  activeNetwork: CardanoNetworkId;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onProfileUpdated: (user: UserAccount) => void;
}) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [avatarUrl, setAvatarUrl] = useState<string>(user.avatarUrl ?? "");
  const [primaryActivity, setPrimaryActivity] = useState<PrimaryActivity>(
    user.primaryActivity,
  );
  const [riskTolerance, setRiskTolerance] = useState<
    UserAccount["riskTolerance"]
  >(user.riskTolerance);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Profile picture must be PNG, JPEG, or WebP.");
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
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      const res = await apiRequest<{ user: UserAccount }>("/api/profile", {
        method: "PATCH",
        token,
        body: {
          name,
          username,
          avatarUrl: avatarUrl.trim() || null,
          primaryActivity,
          riskTolerance,
        },
      });
      onProfileUpdated(res.user);
      setSavedNotice("Personal profile and preferences saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            Profile &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Update your personal account details, primary InvestIQ focus,
            display theme, and risk preference.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="rounded-md border border-slate-300 dark:border-[#8C6A22]/60 bg-white dark:bg-[#171717] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#E8CD82]"
        >
          Theme: {theme === "dark" ? "Black & Dark Gold" : "Light Mode"} (Switch)
        </button>
      </div>

      {/* Personal Profile Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
          Personal Profile
        </h2>

        <div className="flex flex-wrap items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-[#8C6A22]"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 dark:bg-[#D4AF37] text-lg font-bold text-white dark:text-[#080808]">
              {name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7]">
              Profile Picture (Optional · PNG, JPEG, or WebP)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarUpload}
                className="text-xs text-slate-500 dark:text-[#A7A7A7]"
              />
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl("")}
                  className="text-xs text-red-600 dark:text-red-400 underline"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Email
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-md border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] px-3 py-2 text-sm text-slate-500 dark:text-[#A7A7A7]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Primary InvestIQ Activity
            </label>
            <select
              value={primaryActivity}
              onChange={(e) =>
                setPrimaryActivity(e.target.value as PrimaryActivity)
              }
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
            >
              <option value="Analyse">Analyse — Research companies &amp; disclosures</option>
              <option value="Invest">Invest — Wallet investing &amp; live ROI</option>
              <option value="Verify">Verify — Inspect unfamiliar investment links</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Research Risk Preference
            </label>
            <select
              value={riskTolerance}
              onChange={(e) =>
                setRiskTolerance(e.target.value as UserAccount["riskTolerance"])
              }
              className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-sm text-slate-900 dark:text-[#F5F5F5]"
            >
              <option value="Conservative">Conservative</option>
              <option value="Balanced">Balanced</option>
              <option value="Growth">Growth</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
              Platform Cardano Network (Admin Controlled)
            </label>
            <input
              type="text"
              disabled
              value={`${activeNetwork.toUpperCase()} (Switched Only by Admin)`}
              className="w-full rounded-md border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] px-3 py-2 font-mono text-xs text-slate-600 dark:text-[#E8CD82]"
            />
          </div>
        </div>

        {savedNotice && (
          <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-3 text-xs text-emerald-900 dark:text-emerald-200">
            {savedNotice}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-xs text-red-900 dark:text-red-200"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save Profile"}
        </button>
      </form>

      {/* Read-only Network Summary */}
      <section className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Cardano Network Status (Admin Managed)
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            Switching between Preprod, Mainnet, and Yaci DevKit is restricted to
            platform administrators.
          </p>
        </div>

        <div className="grid gap-3 text-xs text-slate-600 dark:text-[#A7A7A7] sm:grid-cols-3">
          <div>
            Active Platform Network:{" "}
            <span className="font-mono font-semibold text-slate-900 dark:text-[#D4AF37]">
              {activeNetwork.toUpperCase()}
            </span>
          </div>
          <div>
            Smart Contract Blueprint:{" "}
            <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
              {cardanoStatus?.blueprintReady ? "Ready" : "Unavailable"}
            </span>
          </div>
          <div>
            Mainnet Mode:{" "}
            <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
              {activeNetwork === "mainnet"
                ? "Active (Admin Selected)"
                : "Available via Admin Switch"}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
