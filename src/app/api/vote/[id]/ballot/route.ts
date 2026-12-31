import { ballotSchema } from "@/lib/schema";
import { voterUid } from "@/lib/server/auth";
import { assertOpen, submitBallot } from "@/lib/server/ballots";
import { ApiError } from "@/lib/server/errors";
import { getEvent } from "@/lib/server/events";
import { readBody, route } from "@/lib/server/http";
import { readSession } from "@/lib/server/session";

export const runtime = "nodejs";

export const POST = route<{ id: string }>(async ({ req, db, params }) => {
  const input = await readBody(req, ballotSchema);
  const event = await getEvent(db, params.id);
  assertOpen(event);
  const key = event.access === "list" ? readSession(req, event.id) : await voterUid(req);
  if (!key) throw new ApiError(401, "unauthenticated", "ກະລຸນາຢືນຢັນຕົວຕົນໃໝ່");
  await submitBallot(db, event, key, input);
});
