import { imageSchema } from "@/lib/schema";
import { adminRoute, readBody } from "@/lib/server/http";
import { saveImage } from "@/lib/server/images";

export const runtime = "nodejs";

export const POST = adminRoute(async ({ req, db }) => ({
  id: await saveImage(db, (await readBody(req, imageSchema)).data),
}));
