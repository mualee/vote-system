import "server-only";
import type { Database } from "firebase-admin/database";
import { parseCounts, parseEvent, screensOf } from "../event";
import type { SettingsParsed } from "../schema";
import { tally } from "../scoring";
import type { AdminEventDetail, AdminEventSummary, Ballot, EventView, Results, Screen } from "../types";
import { ApiError, notFound } from "./errors";
import { newId } from "./ids";
import { imageChanges } from "./images";
import { rateLimitPrefix } from "./rateLimit";

export async function getEvent(db: Database, id: string): Promise<EventView> {
  const event = parseEvent(id, (await db.ref(`events/${id}`).get()).val());
  if (!event) throw notFound();
  return event;
}

export async function hasBallots(db: Database, id: string): Promise<boolean> {
  return (await db.ref(`ballots/${id}`).orderByKey().limitToFirst(1).get()).exists();
}

/**
 * ຫຼັງປິດງານ ອາດຍັງມີ request ທີ່ກວດສະຖານະຜ່ານກ່ອນປິດ ແລະ ກຳລັງບັນທຶກຢູ່.
 * ລໍຖ້າໃຫ້ໝົດກ່ອນຈຶ່ງລ້າງ, ນັບໃໝ່ ຫຼື ປ່ຽນໂຄງສ້າງ.
 */
const SETTLE_MS = 3000;
async function settle(event: EventView) {
  const wait = event.closedAt + SETTLE_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, SETTLE_MS)));
}

export async function listEvents(db: Database): Promise<AdminEventSummary[]> {
  const [events, counts] = await Promise.all([db.ref("events").get(), db.ref("counts").get()]);
  const allCounts = (counts.val() ?? {}) as Record<string, unknown>;
  return Object.entries((events.val() ?? {}) as Record<string, unknown>)
    .map(([id, raw]) => parseEvent(id, raw))
    .filter((e) => e !== null)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((e) => ({
      id: e.id,
      title: e.title,
      status: e.status,
      access: e.access,
      candidates: e.candidates.length,
      counts: parseCounts(allCounts[e.id]),
    }));
}

export async function eventDetail(db: Database, id: string): Promise<AdminEventDetail> {
  const [event, counts, results, voted] = await Promise.all([
    getEvent(db, id),
    db.ref(`counts/${id}`).get(),
    db.ref(`results/${id}`).get(),
    hasBallots(db, id),
  ]);
  return {
    event,
    counts: parseCounts(counts.val()),
    results: (results.val() ?? {}) as Results,
    hasBallots: voted,
  };
}

function toRecord<T extends { id?: string }>(items: T[], known: Set<string>, prefix: string) {
  const out: Record<string, Omit<T, "id"> & { order: number }> = {};
  items.forEach(({ id, ...rest }, order) => {
    const key = id && known.has(id) && !(id in out) ? id : newId(prefix, 7);
    out[key] = { ...rest, order };
  });
  return out;
}

function assertUsable(s: Pick<SettingsParsed, "useScore" | "useVote">) {
  if (!s.useScore && !s.useVote) throw new ApiError(400, "invalid", "ຕ້ອງເລືອກຢ່າງໜ້ອຍ 1 ຮູບແບບ: ໃຫ້ຄະແນນ ຫຼື ໂຫວດ");
}

export async function createEvent(db: Database, s: SettingsParsed): Promise<string> {
  assertUsable(s);
  const id = newId("e", 9);
  await db.ref().update({
    ...(await imageChanges(db, [], s.candidates)),
    [`events/${id}`]: {
      ...s,
      voteTitle: s.voteTitle ?? "",
      candidates: toRecord(s.candidates, new Set(), "c"),
      criteria: toRecord(s.criteria, new Set(), "k"),
      status: "draft",
      createdAt: Date.now(),
    },
    [`counts/${id}`]: { ballots: 0, voters: 0 },
  });
  return id;
}

/** ສ່ວນທີ່ຫ້າມປ່ຽນເມື່ອມີຄົນໃຫ້ຄະແນນແລ້ວ (ຊື່ບໍ່ລວມຢູ່ໃນນີ້) */
function structure(s: Omit<SettingsParsed, "title" | "voteTitle" | "allowEdit" | "showResults">): string {
  return JSON.stringify([
    s.access,
    s.useScore,
    s.useVote,
    s.maxPicks,
    s.candidates.map((c) => c.id ?? null),
    s.criteria.map((k) => [k.id ?? null, k.max]),
  ]);
}

export async function updateEvent(db: Database, id: string, patch: Partial<SettingsParsed>) {
  const event = await getEvent(db, id);
  const next = { ...event, ...patch };
  assertUsable(next);

  if (structure(next) !== structure(event)) {
    if (event.status === "open") {
      throw new ApiError(409, "event_open", "ກະລຸນາປິດງານກ່ອນ ຈຶ່ງປ່ຽນຮູບແບບ, ຜູ້ເຂົ້າແຂ່ງ ຫຼື ເກນຄະແນນໄດ້");
    }
    await settle(event);
    if (await hasBallots(db, id)) {
      throw new ApiError(409, "locked", "ມີຄົນໃຫ້ຄະແນນແລ້ວ. ຕ້ອງລ້າງຄະແນນກ່ອນ ຈຶ່ງປ່ຽນໄດ້ (ແກ້ຊື່ໄດ້)");
    }
  }

  const { candidates, criteria, ...rest } = patch;
  const update: Record<string, unknown> = { ...rest };
  if (candidates) update.candidates = toRecord(candidates, new Set(event.candidates.map((c) => c.id)), "c");
  if (criteria) update.criteria = toRecord(criteria, new Set(event.criteria.map((k) => k.id)), "k");
  const images = candidates ? await imageChanges(db, event.candidates, candidates) : {};
  const paths = Object.fromEntries(Object.entries(update).map(([key, value]) => [`events/${id}/${key}`, value]));
  if (Object.keys(paths).length) await db.ref().update({ ...paths, ...images });
}

export async function setStatus(db: Database, id: string, status: "open" | "closed") {
  const event = await getEvent(db, id);
  if (event.status === status) return;
  if (status === "closed") {
    if (event.status !== "open") throw new ApiError(409, "not_open", "ງານນີ້ຍັງບໍ່ໄດ້ເປີດ");
    await db.ref(`events/${id}`).update({ status, closedAt: Date.now() });
    return;
  }
  const refuse = (message: string) => new ApiError(400, "not_ready", message);
  if (event.candidates.length === 0) throw refuse("ຕ້ອງມີຜູ້ເຂົ້າແຂ່ງກ່ອນເປີດງານ");
  if (event.useScore && event.criteria.length === 0) throw refuse("ຕ້ອງມີເກນຄະແນນຢ່າງໜ້ອຍ 1 ຂໍ້ກ່ອນເປີດງານ");
  if (event.useVote && event.maxPicks > event.candidates.length) {
    throw refuse("ຈຳນວນທີ່ໂຫວດໄດ້ຕໍ່ຄົນ ຫຼາຍກວ່າຈຳນວນຜູ້ເຂົ້າແຂ່ງ");
  }
  if (event.access === "list" && !(await db.ref(`voters/${id}`).orderByKey().limitToFirst(1).get()).exists()) {
    throw refuse("ຕ້ອງເພີ່ມລາຍຊື່ຜູ້ມີສິດກ່ອນເປີດງານ");
  }
  await db.ref(`events/${id}`).update({ status });
}

export async function setScreen(db: Database, id: string, screen: Screen) {
  const event = await getEvent(db, id);
  if (!screensOf(event).includes(screen)) throw new ApiError(400, "invalid", "ງານນີ້ບໍ່ໄດ້ໃຊ້ຮູບແບບນີ້");
  await db.ref(`events/${id}`).update({ screen });
}

async function closedEvent(db: Database, id: string, action: string): Promise<EventView> {
  const event = await getEvent(db, id);
  if (event.status === "open") throw new ApiError(409, "event_open", `ກະລຸນາປິດງານກ່ອນ ຈຶ່ງ${action}ໄດ້`);
  await settle(event);
  return event;
}

export async function clearBallots(db: Database, id: string) {
  await closedEvent(db, id, "ລ້າງຄະແນນ");
  await db.ref().update({ [`ballots/${id}`]: null, [`results/${id}`]: null, [`counts/${id}/ballots`]: 0 });
}

/** ຄິດ results ແລະ counts ຄືນຈາກ ballots ທັງໝົດ */
export async function recount(db: Database, id: string) {
  await closedEvent(db, id, "ນັບຄະແນນໃໝ່");
  const [ballots, voters] = await Promise.all([db.ref(`ballots/${id}`).get(), db.ref(`voters/${id}`).get()]);
  const all = (ballots.val() ?? {}) as Record<string, Ballot>;
  await db.ref().update({
    [`results/${id}`]: tally(all),
    [`counts/${id}`]: { ballots: Object.keys(all).length, voters: voters.numChildren() },
  });
}

export async function deleteEvent(db: Database, id: string) {
  const event = await getEvent(db, id);
  const prefix = rateLimitPrefix(id);
  const limits = await db.ref("rateLimits").orderByKey().startAt(prefix).endAt(`${prefix}\uf8ff`).get();
  const update: Record<string, null> = await imageChanges(db, event.candidates, []);
  for (const root of ["events", "counts", "results", "voters", "codes", "ballots"]) update[`${root}/${id}`] = null;
  for (const key of Object.keys(limits.val() ?? {})) update[`rateLimits/${key}`] = null;
  await db.ref().update(update);
}
