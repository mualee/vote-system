import { settingsPatchSchema } from "@/lib/schema";
import { deleteEvent, eventDetail, updateEvent } from "@/lib/server/events";
import { adminRoute, readBody } from "@/lib/server/http";

export const runtime = "nodejs";

type Params = { id: string };

export const GET = adminRoute<Params>(({ db, params }) => eventDetail(db, params.id));

export const PATCH = adminRoute<Params>(async ({ req, db, params }) =>
  updateEvent(db, params.id, await readBody(req, settingsPatchSchema)),
);

export const DELETE = adminRoute<Params>(({ db, params }) => deleteEvent(db, params.id));
