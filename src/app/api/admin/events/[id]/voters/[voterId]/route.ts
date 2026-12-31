import { adminRoute } from "@/lib/server/http";
import { removeVoter } from "@/lib/server/voters";

export const runtime = "nodejs";

export const DELETE = adminRoute<{ id: string; voterId: string }>(({ db, params }) =>
  removeVoter(db, params.id, params.voterId),
);
