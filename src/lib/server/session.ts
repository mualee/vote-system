import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { env } from "./admin";

const MAX_AGE = 7 * 24 * 60 * 60;
const cookieName = (eventId: string) => `vs_${eventId}`;

export function hmac(purpose: string, data: string): string {
  const secret = env("SESSION_SECRET");
  if (secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(`${purpose}\0${data}`).digest("base64url");
}

export function signSession(eventId: string, voterId: string, expires: number): string {
  return `${voterId}.${expires}.${hmac("session", `${eventId}.${voterId}.${expires}`)}`;
}

/** ຄືນ voterId ຖ້າລາຍເຊັນຖືກຕ້ອງ ແລະ ເປັນຂອງງານນີ້ */
export function verifySession(eventId: string, value: string | undefined, now = Date.now()): string | null {
  const [voterId, expires, sig, extra] = (value ?? "").split(".");
  if (!voterId || !expires || !sig || extra !== undefined) return null;
  const expected = Buffer.from(hmac("session", `${eventId}.${voterId}.${expires}`));
  const actual = Buffer.from(sig);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return Number(expires) > now ? voterId : null;
}

export function readSession(req: NextRequest, eventId: string): string | null {
  return verifySession(eventId, req.cookies.get(cookieName(eventId))?.value);
}

const cookieOptions = (eventId: string) =>
  ({ httpOnly: true, secure: true, sameSite: "lax", path: `/api/vote/${eventId}` }) as const;

export function setSession(res: NextResponse, eventId: string, voterId: string) {
  const value = signSession(eventId, voterId, Date.now() + MAX_AGE * 1000);
  res.cookies.set(cookieName(eventId), value, { ...cookieOptions(eventId), maxAge: MAX_AGE });
}

export function clearSession(res: NextResponse, eventId: string) {
  res.cookies.set(cookieName(eventId), "", { ...cookieOptions(eventId), maxAge: 0 });
}
