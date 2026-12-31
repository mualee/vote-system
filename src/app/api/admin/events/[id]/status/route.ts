import { statusSchema } from "@/lib/schema";
import { setStatus } from "@/lib/server/events";
import { adminRoute, readBody } from "@/lib/server/http";

export const runtime = "nodejs";

export const POST = adminRoute<{ id: string }>(async ({ req, db, params }) =>
  setStatus(db, params.id, (await readBody(req, statusSchema)).status),
);
