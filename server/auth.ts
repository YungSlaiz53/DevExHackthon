import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import {
  getStore,
  newId,
  type PrimaryActivity,
  pushNotification,
  saveStore,
  type UserAccount,
} from "./store.js";

// Keep session signing secret strictly in memory if SESSION_SECRET is unset
const EPHEMERAL_SECRET = randomBytes(32).toString("hex");

function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SECRET;
}

export function validateSafeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 180_000) {
    throw new Error("Profile picture is too large (maximum 128 KB image).");
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Reject invalid URLs
  }
  throw new Error(
    "Profile picture must be an HTTPS image URL or a PNG/JPEG/WebP image upload.",
  );
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, "");
}

export function hashPassword(password: string, salt?: string): {
  hash: string;
  salt: string;
} {
  const usedSalt = salt ?? randomBytes(16).toString("hex");
  const derived = scryptSync(password, usedSalt, 64).toString("hex");
  return { hash: derived, salt: usedSalt };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string,
): boolean {
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

type TokenPayload = {
  sub: string;
  email: string;
  exp: number;
};

export function issueBearerToken(user: UserAccount): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyBearerToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8"),
    ) as TokenPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type PublicUser = Omit<UserAccount, "passwordHash" | "passwordSalt">;

export function sanitizeUser(user: UserAccount): PublicUser {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = user;
  return pub;
}

export interface AuthedRequest extends Request {
  user?: UserAccount;
}

export function extractAuthUser(req: Request): UserAccount | undefined {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return undefined;
  const payload = verifyBearerToken(header.slice(7).trim());
  if (!payload) return undefined;
  const store = getStore();
  return store.users.find((u) => u.id === payload.sub);
}

export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const user = extractAuthUser(req);
  if (!user) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  req.user = user;
  next();
}

export function registerAccount(input: {
  email: string;
  username: string;
  name: string;
  password: string;
  avatarUrl?: string | null;
  primaryActivity?: PrimaryActivity;
}): { user: UserAccount; token: string } {
  const email = input.email.trim().toLowerCase();
  const username = normalizeUsername(input.username);
  const name = input.name.trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    throw new Error(
      "Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.",
    );
  }
  if (input.password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }
  if (!name) {
    throw new Error("Full name is required.");
  }

  const safeAvatar = validateSafeAvatarUrl(input.avatarUrl);
  const store = getStore();
  if (store.users.some((u) => u.email === email)) {
    throw new Error("An account with this email already exists.");
  }
  if (store.users.some((u) => u.username === username)) {
    throw new Error("That username is already taken.");
  }

  const activity: PrimaryActivity =
    input.primaryActivity === "Invest" || input.primaryActivity === "Verify"
      ? input.primaryActivity
      : "Analyse";

  const { hash, salt } = hashPassword(input.password);
  const user: UserAccount = {
    id: newId("usr"),
    email,
    username,
    name,
    avatarUrl: safeAvatar,
    primaryActivity: activity,
    passwordHash: hash,
    passwordSalt: salt,
    defaultNetwork: store.adminConfig.platformCardanoNetwork,
    riskTolerance: "Balanced",
    createdAt: new Date().toISOString(),
  };

  store.users.push(user);
  store.watchlist[user.id] = ["NVDA", "MSFT", "AAPL"];
  store.recentReports[user.id] = [];
  pushNotification(store, {
    userId: user.id,
    title: "Welcome to InvestIQ",
    message:
      "Your account starts at $0.00. Connect any Cardano CIP-30 wallet on the active network to deposit ADA, track live market ROI every 10s, and withdraw back to your wallet.",
    category: "Account",
  });
  saveStore(store);

  return { user, token: issueBearerToken(user) };
}

export function loginAccount(input: {
  identifier: string;
  password: string;
}): { user: UserAccount; token: string } {
  const clean = input.identifier.trim().toLowerCase();
  const cleanUsername = normalizeUsername(clean);
  const store = getStore();
  const user = store.users.find(
    (u) => u.email === clean || u.username === cleanUsername,
  );
  if (!user || !verifyPassword(input.password, user.passwordHash, user.passwordSalt)) {
    throw new Error("Invalid email/username or password.");
  }
  return { user, token: issueBearerToken(user) };
}
