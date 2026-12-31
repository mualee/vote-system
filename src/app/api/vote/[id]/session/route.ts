import { NextResponse } from "next/server";
import { codeSchema, isCodeShape, normalizeCode } from "@/lib/schema";
import { isListed } from "@/lib/server/ballots";
import { ApiError } from "@/lib/server/errors";
import { getEvent } from "@/lib/server/events";
import { readBody, route } from "@/lib/server/http";
import { assertNotLimited, clientIp, rateLimitKey, recordFailure } from "@/lib/server/rateLimit";
import { clearSession, setSession } from "@/lib/server/session";
import { voterIdByCode } from "@/lib/server/voters";

export const runtime = "nodejs";

type Params = { id: string };

export const POST = route<Params>(async ({ req, db, params }) => {
  const code = normalizeCode((await readBody(req, codeSchema)).code);
  const event = await getEvent(db, params.id);
  if (event.status === "draft") throw new ApiError(409, "not_open", "ງານນີ້ຍັງບໍ່ເປີດ");
  if (event.access !== "list") throw new ApiError(400, "no_code_needed", "ງານນີ້ບໍ່ໃຊ້ລະຫັດ");

  const limit = rateLimitKey(event.id, clientIp(req));
  await assertNotLimited(db, limit);
  const voterId = isCodeShape(code) ? await voterIdByCode(db, event.id, code) : null;
  if (!voterId || !(await isListed(db, event.id, voterId))) {
    await recordFailure(db, limit);
    throw new ApiError(401, "wrong_code", "ລະຫັດບໍ່ຖືກຕ້ອງ, ກະລຸນາກວດຄືນ");
  }
  const res = NextResponse.json({ ok: true });
  setSession(res, event.id, voterId);
  return res;
});

export const DELETE = route<Params>(async ({ params }) => {
  const res = NextResponse.json({ ok: true });
  clearSession(res, params.id);
  return res;
});
