import { voterUid } from "@/lib/server/auth";
import { getEvent } from "@/lib/server/events";
import { route } from "@/lib/server/http";
import { hmac, readSession } from "@/lib/server/session";
import type { VoteState } from "@/lib/types";

export const runtime = "nodejs";

export const GET = route<{ id: string }>(async ({ req, db, params }): Promise<VoteState> => {
  const event = await getEvent(db, params.id);
  // ງານ draft ຍັງເປັນຄວາມລັບ: ບອກພຽງວ່າຍັງບໍ່ເປີດ
  if (event.status === "draft") return { status: "draft", event: null, me: null };

  const { title, access, useScore, useVote, voteTitle, maxPicks, allowEdit, showResults, candidates, criteria } = event;
  const state: VoteState = {
    status: event.status,
    event: { title, access, useScore, useVote, voteTitle, maxPicks, allowEdit, showResults, candidates, criteria },
    me: null,
  };

  const key = access === "list" ? readSession(req, event.id) : await voterUid(req);
  if (!key) return state;
  const [name, submitted] = await Promise.all([
    access === "list" ? db.ref(`voters/${event.id}/${key}/name`).get() : null,
    db.ref(`ballots/${event.id}/${key}/at`).get(),
  ]);
  if (name && !name.exists()) return state;
  // key ໃຊ້ແຍກ draft ໃນ localStorage ຕໍ່ຄົນ ໂດຍບໍ່ເປີດເຜີຍ voterId
  state.me = {
    key: hmac("draft", `${event.id}.${key}`).slice(0, 16),
    name: name ? String(name.val()) : "",
    submitted: submitted.exists(),
  };
  return state;
});
