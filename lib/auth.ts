import crypto from "node:crypto";
import { cookies } from "next/headers";
import { findUserByUsername } from "./csv/users";
import type { SessionUser } from "./types";

export const SESSION_COOKIE = "mfs_session";
const SALT = "metal-frame-stations-static-salt-v1";
const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-in-production";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export function hashPassword(password: string): string {
  return crypto.scryptSync(password, SALT, 64).toString("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  const candidate = hashPassword(password);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
}

export function createSessionToken(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + SESSION_TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || sign(payload) !== signature) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return {
      user_id: data.user_id,
      username: data.username,
      full_name: data.full_name,
      role: data.role,
      assigned_station_ids: data.assigned_station_ids ?? [],
    };
  } catch {
    return null;
  }
}

export function authenticate(username: string, password: string): SessionUser {
  const user = findUserByUsername(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new Error("Invalid username or password.");
  }
  return {
    user_id: user.user_id,
    username: user.username,
    full_name: user.full_name,
    role: user.role,
    assigned_station_ids: user.assigned_station_ids ? user.assigned_station_ids.split(",").filter(Boolean) : [],
  };
}

/** Server Action / Route Handler only — reads the verified session from the request cookie jar. */
export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** True if the given station is within this user's scope (empty scope = all stations). */
export function canAccessStation(user: SessionUser, stationId: string): boolean {
  return user.role === "admin" || user.assigned_station_ids.length === 0 || user.assigned_station_ids.includes(stationId);
}
