import type { Ballot, EventSettings, Results } from "./types";

export interface BoardRow {
  id: string;
  name: string;
  detail: string;
  image: string;
  rank: number;
  /** ຄ່າທີ່ສະແດງ: ຄະແນນສະເລ່ຍ ຫຼື ຈຳນວນໂຫວດ */
  value: number;
  /** ຜົນລວມດິບຈາກທຸກຄົນ (ກ່ອນຫານ) */
  total: number;
  /** 0..1 ສຳລັບແຖບຄະແນນ */
  ratio: number;
}

/** ບໍ່ເກີນ 2 ຕຳແໜ່ງທົດສະນິຍົມ, ບໍ່ມີ 0 ຕໍ່ທ້າຍ */
export function formatScore(value: number): string {
  return String(Math.round((value + Number.EPSILON) * 100) / 100);
}

/**
 * ຮຽງອັນດັບ. key ເປັນຈຳນວນເຕັມ (ຜົນລວມດິບ) ຈຶ່ງປຽບທຽບຄວາມເທົ່າກັນໄດ້ແທ້ ບໍ່ມີບັນຫາທົດສະນິຍົມ.
 * ຄະແນນເທົ່າກັນ = ອັນດັບດຽວກັນ (1, 1, 3).
 */
function rank<T extends { key: number }>(rows: T[]): (T & { rank: number })[] {
  const ordered = rows.map((r, i) => ({ r, i })).sort((a, b) => b.r.key - a.r.key || a.i - b.i);
  let current = 0;
  return ordered.map(({ r }, i) => {
    if (i === 0 || ordered[i - 1].r.key !== r.key) current = i + 1;
    return { ...r, rank: current };
  });
}

type BoardEvent = Pick<EventSettings, "candidates" | "criteria">;

export function scoreBoard(event: BoardEvent, results: Results, ballots: number): BoardRow[] {
  const full = event.criteria.reduce((n, k) => n + k.max, 0);
  return rank(event.candidates.map((c) => ({ ...c, key: results[c.id]?.sum ?? 0 }))).map(({ key, ...c }) => {
    const value = ballots > 0 ? key / ballots : 0;
    return { ...c, value, total: key, ratio: full > 0 ? Math.min(1, value / full) : 0 };
  });
}

export function voteBoard(event: BoardEvent, results: Results, ballots: number): BoardRow[] {
  return rank(event.candidates.map((c) => ({ ...c, key: results[c.id]?.votes ?? 0 }))).map(({ key, ...c }) => ({
    ...c,
    value: key,
    total: key,
    ratio: ballots > 0 ? Math.min(1, key / ballots) : 0,
  }));
}

/** ຜົນລວມຂອງ ballot ເປັນ path (ພາຍໃຕ້ results/{eventId}) → ຈຳນວນ */
export function contributions(ballot: Ballot | null, sign: 1 | -1 = 1, into = new Map<string, number>()) {
  const add = (path: string, n: number) => into.set(path, (into.get(path) ?? 0) + sign * n);
  for (const [cid, byCriterion] of Object.entries(ballot?.scores ?? {})) {
    for (const [kid, n] of Object.entries(byCriterion)) {
      add(`${cid}/sum`, n);
      add(`${cid}/criteria/${kid}`, n);
    }
  }
  for (const cid of Object.keys(ballot?.picks ?? {})) add(`${cid}/votes`, 1);
  return into;
}

/** ຄິດຜົນທັງໝົດຄືນຈາກ ballots */
export function tally(ballots: Record<string, Ballot>): Results {
  const totals = new Map<string, number>();
  for (const b of Object.values(ballots)) contributions(b, 1, totals);
  const results: Results = {};
  for (const [path, n] of totals) {
    const [cid, field, kid] = path.split("/");
    const row = (results[cid] ??= {});
    if (field === "criteria") (row.criteria ??= {})[kid] = n;
    else row[field as "votes" | "sum"] = n;
  }
  return results;
}
