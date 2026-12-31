import "server-only";
import { randomInt } from "node:crypto";
import { ServerValue, type Database } from "firebase-admin/database";
import { CODE_ALPHABET, CODE_LENGTH, LIMITS } from "../schema";
import type { VoterRow } from "../types";
import { shallowKeys } from "./admin";
import { removeBallot } from "./ballots";
import { ApiError } from "./errors";
import { getEvent } from "./events";
import { newId } from "./ids";

interface Voter {
  name: string;
  code: string;
  order?: number;
}

export function newCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export async function listVoters(db: Database, eventId: string): Promise<VoterRow[]> {
  await getEvent(db, eventId);
  const [voters, voted] = await Promise.all([
    db.ref(`voters/${eventId}`).get(),
    shallowKeys(`ballots/${eventId}`),
  ]);
  return Object.entries((voters.val() ?? {}) as Record<string, Voter>)
    .sort((a, b) => (a[1].order ?? 0) - (b[1].order ?? 0))
    .map(([id, v]) => ({ id, name: v.name, code: v.code, voted: voted.has(id) }));
}

export async function addVoters(db: Database, eventId: string, names: string[]) {
  await getEvent(db, eventId);
  const existing = Object.values(((await db.ref(`voters/${eventId}`).get()).val() ?? {}) as Record<string, Voter>);
  if (existing.length + names.length > LIMITS.voters) {
    throw new ApiError(400, "too_many", `ລາຍຊື່ສູງສຸດ ${LIMITS.voters} ຄົນຕໍ່ງານ`);
  }
  const used = new Set(existing.map((v) => v.code));
  let order = existing.reduce((n, v) => Math.max(n, v.order ?? 0), 0);
  const update: Record<string, unknown> = {
    [`counts/${eventId}/voters`]: ServerValue.increment(names.length),
  };
  for (const name of names) {
    let code = newCode();
    while (used.has(code)) code = newCode();
    used.add(code);
    const voterId = newId("v", 13);
    update[`voters/${eventId}/${voterId}`] = { name, code, order: ++order };
    update[`codes/${eventId}/${code}`] = voterId;
  }
  await db.ref().update(update);
}

export async function removeVoter(db: Database, eventId: string, voterId: string) {
  await getEvent(db, eventId);
  let prev: Voter | null = null;
  await db.ref(`voters/${eventId}/${voterId}`).transaction((cur: Voter | null) => {
    prev = cur;
    return null;
  });
  const removed = prev as Voter | null;
  if (removed) {
    await db.ref().update({
      [`codes/${eventId}/${removed.code}`]: null,
      [`counts/${eventId}/voters`]: ServerValue.increment(-1),
    });
  }
  // ລຶບຊື່ກ່ອນ ballot: request ທີ່ກຳລັງສົ່ງຢູ່ຈະກວດລາຍຊື່ຄືນ ແລະ ຖອນ ballot ຂອງຕົນເອງ
  await removeBallot(db, eventId, voterId);
}

export async function voterIdByCode(db: Database, eventId: string, code: string): Promise<string | null> {
  const value = (await db.ref(`codes/${eventId}/${code}`).get()).val();
  return typeof value === "string" ? value : null;
}
