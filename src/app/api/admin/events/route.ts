import { settingsSchema } from "@/lib/schema";
import { createEvent, listEvents } from "@/lib/server/events";
import { adminRoute, readBody } from "@/lib/server/http";

export const runtime = "nodejs";

export const GET = adminRoute(async ({ db }) => ({ events: await listEvents(db) }));

export const POST = adminRoute(async ({ req, db }) => ({
  id: await createEvent(db, await readBody(req, settingsSchema)),
}));
