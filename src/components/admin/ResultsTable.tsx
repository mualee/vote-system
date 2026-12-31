import { formatScore, type BoardRow } from "@/lib/scoring";
import type { EventSettings, Results } from "@/lib/types";

/** ຖ້າສົ່ງ event ມານຳ ຈະສະແດງຄະແນນສະເລ່ຍແຍກຕາມເກນ */
export function ResultsTable({
  title,
  rows,
  event,
  results = {},
  ballots = 0,
}: {
  title: string;
  rows: BoardRow[];
  event?: EventSettings;
  results?: Results;
  ballots?: number;
}) {
  const criteria = event?.criteria ?? [];
  return (
    <div>
      <h2 className="mb-2 text-lg font-bold text-brand">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-muted">ຍັງບໍ່ມີຜູ້ເຂົ້າແຂ່ງ</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="border-b-2 border-brand text-sm text-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">ອັນດັບ</th>
                <th className="py-2 pr-3 font-semibold">ຜູ້ເຂົ້າແຂ່ງ</th>
                {criteria.map((k) => (
                  <th key={k.id} className="py-2 pr-3 text-right font-semibold">
                    {k.name} /{k.max}
                  </th>
                ))}
                {event && <th className="py-2 pr-3 text-right font-semibold">ຄະແນນລວມ</th>}
                <th className="py-2 text-right font-semibold">{event ? "ສະເລ່ຍ" : "ໂຫວດ"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <td className="py-2 pr-3 font-bold">{ballots > 0 || r.value > 0 ? r.rank : "–"}</td>
                  <td className="min-w-40 py-2 pr-3">
                    <span className="font-semibold">{r.name}</span>
                    {r.detail && <span className="block text-sm text-muted">{r.detail}</span>}
                  </td>
                  {criteria.map((k) => (
                    <td key={k.id} className="py-2 pr-3 text-right">
                      {formatScore(ballots ? (results[r.id]?.criteria?.[k.id] ?? 0) / ballots : 0)}
                    </td>
                  ))}
                  {event && <td className="py-2 pr-3 text-right font-semibold">{r.total}</td>}
                  <td className="py-2 text-right text-lg font-bold text-brand">{formatScore(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
