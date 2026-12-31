import "server-only";
import type { Database } from "firebase-admin/database";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { isId } from "../schema";
import { withDb } from "./admin";
import { requireAdmin } from "./auth";
import { ApiError, notFound } from "./errors";

type Handler<P> = (args: { req: NextRequest; params: P; db: Database }) => Promise<unknown>;

/** ຫໍ່ Route Handler: ກວດ id, ຈັດການ connection, ແປງ error ເປັນ JSON */
export function route<P extends Record<string, string> = Record<never, string>>(handler: Handler<P>) {
  return async (req: NextRequest, ctx: { params: Promise<P> }): Promise<Response> => {
    let res: Response;
    try {
      // Next ສົ່ງ undefined ໃຫ້ route ທີ່ບໍ່ມີ [param]
      const params = (await ctx.params) ?? ({} as P);
      if (!Object.values(params).every(isId)) throw notFound();
      const out = await withDb((db) => handler({ req, params, db }));
      res = out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) {
        res = NextResponse.json({ error: { code: e.code, message: e.message } }, { status: e.status });
      } else {
        console.error(e);
        res = NextResponse.json(
          { error: { code: "internal", message: "ລະບົບຂັດຂ້ອງ, ກະລຸນາລອງໃໝ່" } },
          { status: 500 },
        );
      }
    }
    if (!res.ok || !res.headers.has("Cache-Control")) res.headers.set("Cache-Control", "no-store");
    return res;
  };
}

/** Route Handler ທີ່ admin ເທົ່ານັ້ນເຂົ້າໄດ້ */
export function adminRoute<P extends Record<string, string> = Record<never, string>>(handler: Handler<P>) {
  return route<P>(async (args) => {
    await requireAdmin(args.req);
    return handler(args);
  });
}

export async function readBody<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.output<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError(400, "invalid", "ຂໍ້ມູນບໍ່ຖືກຕ້ອງ");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    // ຂໍ້ຄວາມທີ່ເຮົາຂຽນເອງເປັນພາສາລາວ; ຂໍ້ຄວາມມາດຕະຖານຂອງ zod ບໍ່ສົ່ງອອກ
    const message = parsed.error.issues[0]?.message ?? "";
    throw new ApiError(400, "invalid", /[\u0E80-\u0EFF]/.test(message) ? message : "ຂໍ້ມູນບໍ່ຖືກຕ້ອງ");
  }
  return parsed.data;
}
