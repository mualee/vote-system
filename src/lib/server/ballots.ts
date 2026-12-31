import "server-only";
import { ServerValue, type Database } from "firebase-admin/database";
import { parseEvent } from "../event";
import type { BallotInput } from "../schema";
import { contributions } from "../scoring";
import type { Ballot, EventView, Scores } from "../types";
import { ApiError } from "./errors";

const invalid = (message: string) => new ApiError(400, "invalid_ballot", message);
const sameKeys = (value: object, ids: string[]) =>
  Object.keys(value).length === ids.length && ids.every((id) => Object.hasOwn(value, id));

/** ກວດ ແລະ ສ້າງ ballot ໃໝ່ຈາກ id ຂອງງານເທົ່ານັ້ນ (ບໍ່ເຊື່ອ key ທີ່ client ສົ່ງມາ) */
export function buildBallot(event: EventView, input: BallotInput): Ballot {
  const ballot: Ballot = { at: Date.now() };
  const candidateIds = event.candidates.map((c) => c.id);

  if (event.useScore) {
    const criterionIds = event.criteria.map((k) => k.id);
    if (!sameKeys(input.scores, candidateIds)) throw invalid("ກະລຸນາໃຫ້ຄະແນນໃຫ້ຄົບທຸກຊ່ອງ");
    const scores: Scores = {};
    for (const cid of candidateIds) {
      const row = input.scores[cid];
      if (!sameKeys(row, criterionIds)) throw invalid("ກະລຸນາໃຫ້ຄະແນນໃຫ້ຄົບທຸກຊ່ອງ");
      scores[cid] = {};
      for (const { id, max } of event.criteria) {
        const n = row[id];
        if (!Number.isInteger(n) || n < 0 || n > max) throw invalid(`ຄະແນນຕ້ອງເປັນຈຳນວນເຕັມ 0–${max}`);
        scores[cid][id] = n;
      }
    }
    ballot.scores = scores;
  } else if (Object.keys(input.scores).length) {
    throw invalid("ງານນີ້ບໍ່ມີການໃຫ້ຄະແນນ");
  }

  if (event.useVote) {
    const picks = new Set(input.picks);
    if (picks.size !== input.picks.length) throw invalid("ເລືອກຜູ້ເຂົ້າແຂ່ງຊ້ຳກັນ");
    if (picks.size === 0) throw invalid("ກະລຸນາໂຫວດຢ່າງໜ້ອຍ 1");
    if (picks.size > event.maxPicks) throw invalid(`ໂຫວດໄດ້ສູງສຸດ ${event.maxPicks}`);
    if (![...picks].every((p) => candidateIds.includes(p))) throw invalid("ບໍ່ພົບຜູ້ເຂົ້າແຂ່ງທີ່ເລືອກ");
    ballot.picks = Object.fromEntries([...picks].map((p) => [p, true as const]));
  } else if (input.picks.length) {
    throw invalid("ງານນີ້ບໍ່ມີການໂຫວດ");
  }
  return ballot;
}

/** update ຄັ້ງດຽວແບບ multi-path: ບວກສ່ວນຕ່າງຈາກ prev ໄປ next */
async function applyDelta(db: Database, eventId: string, prev: Ballot | null, next: Ballot | null) {
  const delta = contributions(prev, -1);
  contributions(next, 1, delta);
  const update: Record<string, object> = {};
  for (const [path, n] of delta) {
    if (n !== 0) update[`results/${eventId}/${path}`] = ServerValue.increment(n);
  }
  const people = (next ? 1 : 0) - (prev ? 1 : 0);
  if (people !== 0) update[`counts/${eventId}/ballots`] = ServerValue.increment(people);
  if (Object.keys(update).length) await db.ref().update(update);
}

/** ລຶບ ballot ແລະ ຫັກຄະແນນ. ເອີ້ນຊ້ຳ ຫຼື ພ້ອມກັນໄດ້: ມີພຽງຜູ້ດຽວທີ່ໄດ້ ballot ໄປຫັກ */
export async function removeBallot(db: Database, eventId: string, key: string) {
  let prev: Ballot | null = null;
  await db.ref(`ballots/${eventId}/${key}`).transaction((cur: Ballot | null) => {
    prev = cur; // callback ຖືກເອີ້ນໄດ້ຫຼາຍຄັ້ງ: ຄ່າຂອງຄັ້ງສຸດທ້າຍຄືຄ່າທີ່ commit ແທ້
    return null;
  });
  await applyDelta(db, eventId, prev, null);
}

/** ຜູ້ໂຫວດຍັງມີສິດຢູ່ບໍ່ (ໂໝດ list ຕ້ອງຢູ່ໃນລາຍຊື່) */
export async function isListed(db: Database, eventId: string, voterId: string): Promise<boolean> {
  return (await db.ref(`voters/${eventId}/${voterId}/name`).get()).exists();
}

export const notListed = () => new ApiError(403, "not_listed", "ທ່ານບໍ່ຢູ່ໃນລາຍຊື່ຜູ້ມີສິດຂອງງານນີ້");
export const alreadySubmitted = () => new ApiError(409, "already_submitted", "ທ່ານໄດ້ສົ່ງຄະແນນແລ້ວ");

export function assertOpen(event: EventView) {
  if (event.status === "draft") throw new ApiError(409, "not_open", "ງານນີ້ຍັງບໍ່ເປີດ");
  if (event.status === "closed") throw new ApiError(409, "closed", "ງານນີ້ປິດແລ້ວ");
}

export async function submitBallot(db: Database, event: EventView, key: string, input: BallotInput) {
  assertOpen(event);
  if (event.access === "list" && !(await isListed(db, event.id, key))) throw notListed();
  const next = buildBallot(event, input);

  let prev: Ballot | null = null;
  const { committed } = await db.ref(`ballots/${event.id}/${key}`).transaction((cur: Ballot | null) => {
    prev = cur; // ອາດຖືກເອີ້ນດ້ວຍ null ກ່ອນ ແລ້ວເອີ້ນໃໝ່ດ້ວຍຄ່າແທ້
    if (cur && !event.allowEdit) return undefined;
    return next;
  });
  if (!committed) throw alreadySubmitted();
  await applyDelta(db, event.id, prev, next);

  // ຖ້າ admin ລຶບຄົນ ຫຼື ລຶບງານ ລະຫວ່າງທີ່ເຮົາກຳລັງບັນທຶກ ໃຫ້ຖອນຄືນ
  const [eventNow, listed] = await Promise.all([
    db.ref(`events/${event.id}`).get(),
    event.access === "list" ? isListed(db, event.id, key) : true,
  ]);
  if (!parseEvent(event.id, eventNow.val())) {
    await db.ref().update({
      [`ballots/${event.id}`]: null,
      [`results/${event.id}`]: null,
      [`counts/${event.id}`]: null,
    });
    throw new ApiError(404, "not_found", "ງານນີ້ຖືກລຶບແລ້ວ");
  }
  if (!listed) {
    await removeBallot(db, event.id, key);
    throw notListed();
  }
}
