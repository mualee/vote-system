import "server-only";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth } from "./admin";
import { ApiError } from "./errors";

async function verify(req: Request): Promise<DecodedIdToken | null> {
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  try {
    return await adminAuth().verifyIdToken(token);
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    // token ຜິດ/ໝົດອາຍຸ = ບໍ່ໄດ້ login. ຄວາມຜິດພາດອື່ນ (ເຊັ່ນ ເນັດ) ໃຫ້ເປັນ 500
    if (code.startsWith("auth/")) return null;
    throw e;
  }
}

export function isAdminUid(uid: string): boolean {
  return (process.env.ADMIN_UIDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(uid);
}

export async function requireAdmin(req: Request): Promise<string> {
  const token = await verify(req);
  if (!token) throw new ApiError(401, "unauthenticated", "ກະລຸນາເຂົ້າສູ່ລະບົບ");
  if (!isAdminUid(token.uid)) throw new ApiError(403, "forbidden", "ບັນຊີນີ້ບໍ່ມີສິດ admin");
  return token.uid;
}

/** uid ຂອງຜູ້ໂຫວດໃນໂໝດເປີດ */
export async function voterUid(req: Request): Promise<string | null> {
  return (await verify(req))?.uid ?? null;
}
