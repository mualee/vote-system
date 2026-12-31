import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase, type Database } from "firebase-admin/database";

const usingEmulator = () =>
  Boolean(process.env.FIREBASE_DATABASE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = env("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  const databaseURL = env("NEXT_PUBLIC_FIREBASE_DATABASE_URL");
  if (usingEmulator()) {
    // ໂໝດ emulator ຍອມຮັບ token ທີ່ບໍ່ໄດ້ເຊັນ ຈຶ່ງຫ້າມໃຊ້ເທິງ production ເດັດຂາດ
    if (process.env.VERCEL) throw new Error("Firebase emulator variables must not be set on Vercel");
    return initializeApp({ projectId, databaseURL });
  }
  return initializeApp({
    credential: cert({
      projectId,
      clientEmail: env("FIREBASE_CLIENT_EMAIL"),
      privateKey: env("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n"),
    }),
    databaseURL,
  });
}

export const adminAuth = () => getAuth(app());
export const adminDb = (): Database => getDatabase(app());

let active = 0;

/**
 * ເປີດ connection ສະເພາະຕອນມີ request ກຳລັງເຮັດວຽກ.
 * ແຜນ Spark ຮັບໄດ້ 100 connections ແລະ Vercel ຢຸດ (freeze) instance ທີ່ຫວ່າງ:
 * ຖ້າປະ connection ໄວ້ ຈະກິນໂຄຕ້າ ແລະ request ຕໍ່ໄປອາດຄ້າງຢູ່ socket ທີ່ຕາຍແລ້ວ.
 */
export async function withDb<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  const db = adminDb();
  if (active++ === 0) db.goOnline();
  try {
    return await fn(db);
  } finally {
    if (--active === 0) db.goOffline();
  }
}

/** ອ່ານສະເພາະ key (REST shallow) ເພື່ອບໍ່ຕ້ອງດຶງ ballot ທັງໝົດ */
export async function shallowKeys(path: string): Promise<Set<string>> {
  const base = new URL(env("NEXT_PUBLIC_FIREBASE_DATABASE_URL"));
  const emulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  const url = new URL(`/${path}.json`, emulator ? `http://${emulator}` : base);
  url.searchParams.set("shallow", "true");
  const ns = base.searchParams.get("ns");
  if (emulator && ns) url.searchParams.set("ns", ns);
  const token = emulator ? "owner" : (await app().options.credential!.getAccessToken()).access_token;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!res.ok) throw new Error(`RTDB shallow read failed: ${res.status}`);
  return new Set(Object.keys((await res.json()) ?? {}));
}
