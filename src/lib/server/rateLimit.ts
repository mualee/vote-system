import "server-only";
import type { Database } from "firebase-admin/database";
import { ApiError } from "./errors";
import { hmac } from "./session";

/** ນັບສະເພາະຄັ້ງທີ່ຜິດ. ຕັ້ງໄວ້ສູງພໍໃຫ້ຄົນທັງຫ້ອງທີ່ໃຊ້ Wi-Fi ດຽວກັນພິມຜິດໄດ້ */
export const MAX_FAILURES = 30;
const WINDOW_MS = 10 * 60 * 1000;

interface Entry {
  count: number;
  resetAt: number;
}

/** ເທິງ Vercel, header ເຫຼົ່ານີ້ຖືກຂຽນທັບໂດຍ platform ຜູ້ໃຊ້ປອມບໍ່ໄດ້ */
export function clientIp(req: Request): string {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

export const rateLimitPrefix = (eventId: string) => `${eventId}:`;
export function rateLimitKey(eventId: string, ip: string): string {
  return rateLimitPrefix(eventId) + hmac("ip", ip).slice(0, 32);
}

const tooMany = () => new ApiError(429, "rate_limited", "ລອງລະຫັດຜິດຫຼາຍເກີນໄປ, ກະລຸນາລໍຖ້າ 10 ນາທີ ແລ້ວລອງໃໝ່");

export async function assertNotLimited(db: Database, key: string) {
  const entry = (await db.ref(`rateLimits/${key}`).get()).val() as Entry | null;
  if (entry && entry.resetAt > Date.now() && entry.count >= MAX_FAILURES) throw tooMany();
}

export async function recordFailure(db: Database, key: string) {
  const { snapshot } = await db.ref(`rateLimits/${key}`).transaction((cur: Entry | null): Entry => {
    const now = Date.now();
    return cur && cur.resetAt > now
      ? { count: cur.count + 1, resetAt: cur.resetAt }
      : { count: 1, resetAt: now + WINDOW_MS };
  });
  if ((snapshot.val() as Entry).count > MAX_FAILURES) throw tooMany();
}
