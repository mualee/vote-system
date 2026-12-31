import { SCREENS, type Candidate, type Counts, type Criterion, type EventView, type Screen } from "./types";

type Raw = Record<string, unknown>;

function sorted(value: unknown): [string, Raw][] {
  if (!value || typeof value !== "object") return [];
  return (Object.entries(value) as [string, Raw][])
    .filter(([, v]) => v && typeof v === "object")
    .sort((a, b) => Number(a[1].order ?? 0) - Number(b[1].order ?? 0) || (a[0] < b[0] ? -1 : 1));
}

/** ແປງຂໍ້ມູນດິບຈາກ RTDB. ຄືນ null ຖ້າບໍ່ແມ່ນງານທີ່ສົມບູນ */
export function parseEvent(id: string, raw: unknown): EventView | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Raw;
  if (typeof e.title !== "string") return null;
  if (e.status !== "draft" && e.status !== "open" && e.status !== "closed") return null;
  return {
    id,
    title: e.title,
    status: e.status,
    screen: SCREENS.find((s) => s === e.screen) ?? "all",
    access: e.access === "open" ? "open" : "list",
    useScore: e.useScore === true,
    useVote: e.useVote === true,
    voteTitle: String(e.voteTitle ?? ""),
    maxPicks: Number(e.maxPicks ?? 1),
    allowEdit: e.allowEdit === true,
    showResults: e.showResults === true,
    createdAt: Number(e.createdAt ?? 0),
    closedAt: Number(e.closedAt ?? 0),
    candidates: sorted(e.candidates).map(
      ([cid, c]): Candidate => ({ id: cid, name: String(c.name ?? ""), detail: String(c.detail ?? ""), image: String(c.image ?? "") }),
    ),
    criteria: sorted(e.criteria).map(
      ([kid, k]): Criterion => ({ id: kid, name: String(k.name ?? ""), max: Number(k.max ?? 0) }),
    ),
  };
}

export function voteHeading(event: { voteTitle: string }): string {
  return event.voteTitle ? `ໂຫວດ: ${event.voteTitle}` : "ໂຫວດ";
}

/** ມຸມມອງທີ່ງານນີ້ໃຊ້ໄດ້ */
export function screensOf(event: Pick<EventView, "useVote" | "useScore">): Screen[] {
  return SCREENS.filter((s) => (s !== "vote" || event.useVote) && (s !== "score" || event.useScore));
}

/** ມຸມມອງທີ່ສະແດງຢູ່ແທ້: ກັບໄປ "all" ຖ້າຮູບແບບນັ້ນຖືກປິດພາຍຫຼັງ */
export function currentScreen(event: EventView): Screen {
  return screensOf(event).includes(event.screen) ? event.screen : "all";
}

export function parseCounts(raw: unknown): Counts {
  const c = (raw ?? {}) as Partial<Counts>;
  return { ballots: Number(c.ballots ?? 0), voters: Number(c.voters ?? 0) };
}
