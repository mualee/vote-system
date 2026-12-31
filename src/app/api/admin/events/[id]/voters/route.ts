import { votersSchema } from "@/lib/schema";
import { adminRoute, readBody } from "@/lib/server/http";
import { addVoters, listVoters } from "@/lib/server/voters";

export const runtime = "nodejs";

type Params = { id: string };

export const GET = adminRoute<Params>(async ({ db, params }) => ({ voters: await listVoters(db, params.id) }));

export const POST = adminRoute<Params>(async ({ req, db, params }) =>
  addVoters(db, params.id, (await readBody(req, votersSchema)).names),
);
