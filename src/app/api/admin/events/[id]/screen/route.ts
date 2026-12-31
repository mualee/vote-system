import { screenSchema } from "@/lib/schema";
import { setScreen } from "@/lib/server/events";
import { adminRoute, readBody } from "@/lib/server/http";

export const runtime = "nodejs";

export const POST = adminRoute<{ id: string }>(async ({ req, db, params }) =>
  setScreen(db, params.id, (await readBody(req, screenSchema)).screen),
);
