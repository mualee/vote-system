import { CandidatePhoto } from "@/components/CandidatePhoto";
import { formatScore, type BoardRow } from "@/lib/scoring";

export function Board({
  title,
  unit,
  rows,
  started,
  showTotal,
}: {
  title: string;
  unit: string;
  rows: BoardRow[];
  started: boolean;
  /** ສະແດງຜົນລວມດິບລຸ່ມຄະແນນສະເລ່ຍ */
  showTotal?: boolean;
}) {
  // ຮຽງ DOM ຕາມ id ຄົງທີ່ ແລ້ວຍ້າຍດ້ວຍ transform: ແຖວຈຶ່ງເລື່ອນໄປຫາອັນດັບໃໝ່ຢ່າງລຽບງ່າຍ
  const position = new Map(rows.map((r, i) => [r.id, i]));
  const stable = [...rows].sort((a, b) => (a.id < b.id ? -1 : 1));
  return (
    <section aria-label={title} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <h2 className="mb-2 text-[clamp(1.25rem,2.2vw,2.5rem)] font-bold text-gold">{title}</h2>
      <ol className="relative flex-1" style={{ minHeight: `calc(${rows.length} * clamp(4.5rem, 7.5vh, 7rem))` }}>
        {stable.map((r) => {
          const i = position.get(r.id) ?? 0;
          const first = started && r.rank === 1 && r.value > 0;
          return (
            <li
              key={r.id}
              aria-posinset={i + 1}
              aria-setsize={rows.length}
              className="absolute inset-x-0 top-0 max-h-40 py-1 transition-transform duration-700 ease-in-out [container-type:size]"
              style={{ height: `${100 / rows.length}%`, transform: `translateY(${i * 100}%)` }}
            >
              <div
                className={`relative flex h-full items-center gap-[clamp(0.5rem,1.2vw,1.5rem)] overflow-hidden rounded-2xl px-[clamp(0.5rem,1.5vw,2rem)] ${first ? "bg-gold text-ink" : "bg-brand-dark text-white"}`}
              >
                <div
                  aria-hidden
                  className={`absolute inset-y-0 left-0 transition-[width] duration-700 ease-out ${first ? "bg-gold-dark/70" : "bg-white/15"}`}
                  style={{ width: `${r.ratio * 100}%` }}
                />
                <span className="relative w-[1.4em] shrink-0 text-center text-[min(48cqh,8cqw,3.5rem)] font-bold tabular-nums">
                  {started ? r.rank : "–"}
                </span>
                <CandidatePhoto image={r.image} name="" className="relative size-[min(78cqh,14cqw)]" />
                <span className="relative min-w-0 flex-1">
                  <span className="line-clamp-2 text-[clamp(1.05rem,min(31cqh,5.5cqw),2.75rem)] leading-[1.5] font-bold">{r.name}</span>
                </span>
                <span className="relative shrink-0 text-right font-bold tabular-nums">
                  <span className={`block ${showTotal ? "text-[min(42cqh,9.5cqw,3.75rem)] leading-[1.3]" : "text-[min(56cqh,11cqw,4.25rem)] leading-[1.5]"}`}>
                    {formatScore(r.value)}
                    <span className="ml-2 text-[0.4em] font-semibold opacity-80">{unit}</span>
                  </span>
                  {showTotal && (
                    <span className="block text-[min(23cqh,4.8cqw,2rem)] leading-[1.5] font-semibold"><span className="@max-[40rem]:hidden">ຄະແນນ</span>ລວມ {r.total}</span>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
