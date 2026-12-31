import { recount } from "@/lib/server/events";
import { adminRoute } from "@/lib/server/http";

export const runtime = "nodejs";

export const POST = adminRoute<{ id: string }>(({ db, params }) => recount(db, params.id));
