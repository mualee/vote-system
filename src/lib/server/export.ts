import "server-only";
import type { Database } from "firebase-admin/database";
import { toCsv, type Cell } from "../csv";
import { formatScore, scoreBoard, voteBoard } from "../scoring";
import type { Ballot } from "../types";
import { eventDetail } from "./events";

export async function resultsCsv(db: Database, eventId: string): Promise<string> {
  const { event, counts, results } = await eventDetail(db, eventId);
  const rows: Cell[][] = [
    ["ງານ", event.title],
    ["ຈຳນວນຄົນໃຫ້ແລ້ວ", counts.ballots],
  ];
  if (event.useScore) {
    const full = event.criteria.reduce((n, k) => n + k.max, 0);
    rows.push(
      [],
      ["ຜົນຄະແນນ"],
      [
        "ອັນດັບ",
        "ຜູ້ເຂົ້າແຂ່ງ",
        "ລາຍລະອຽດ",
        `ຄະແນນສະເລ່ຍ (ເຕັມ ${full})`,
        "ຄະແນນລວມ",
        ...event.criteria.map((k) => `${k.name} (ສະເລ່ຍ, ເຕັມ ${k.max})`),
      ],
    );
    for (const r of scoreBoard(event, results, counts.ballots)) {
      const average = (n: number) => Number(formatScore(counts.ballots ? n / counts.ballots : 0));
      rows.push([
        r.rank,
        r.name,
        r.detail,
        Number(formatScore(r.value)),
        results[r.id]?.sum ?? 0,
        ...event.criteria.map((k) => average(results[r.id]?.criteria?.[k.id] ?? 0)),
      ]);
    }
  }
  if (event.useVote) {
    rows.push([], [event.voteTitle ? `ຜົນໂຫວດ: ${event.voteTitle}` : "ຜົນໂຫວດ"], ["ອັນດັບ", "ຜູ້ເຂົ້າແຂ່ງ", "ລາຍລະອຽດ", "ຈຳນວນໂຫວດ"]);
    for (const r of voteBoard(event, results, counts.ballots)) rows.push([r.rank, r.name, r.detail, r.value]);
  }
  return toCsv(rows);
}

export async function ballotsCsv(db: Database, eventId: string): Promise<string> {
  const { event } = await eventDetail(db, eventId);
  const [ballots, voters] = await Promise.all([
    db.ref(`ballots/${eventId}`).get(),
    db.ref(`voters/${eventId}`).get(),
  ]);
  const names = (voters.val() ?? {}) as Record<string, { name: string }>;
  const header: Cell[] = ["ຜູ້ໃຫ້ຄະແນນ", "ເວລາ"];
  if (event.useScore) for (const c of event.candidates) for (const k of event.criteria) header.push(`${c.name} – ${k.name}`);
  if (event.useVote) for (const c of event.candidates) header.push(`ໂຫວດ: ${c.name}`);

  const rows = Object.entries((ballots.val() ?? {}) as Record<string, Ballot>)
    .sort((a, b) => a[1].at - b[1].at)
    .map(([key, b]) => {
      const time = new Date(b.at).toLocaleString("sv-SE", { timeZone: "Asia/Vientiane" });
      const row: Cell[] = [names[key]?.name ?? key, time];
      if (event.useScore) for (const c of event.candidates) for (const k of event.criteria) row.push(b.scores?.[c.id]?.[k.id] ?? "");
      if (event.useVote) for (const c of event.candidates) row.push(b.picks?.[c.id] ? 1 : 0);
      return row;
    });
  return toCsv([header, ...rows]);
}
