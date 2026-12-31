"use client";
import { useEffect, useState } from "react";
import { QrCode } from "@/components/QrCode";
import { Button, Loading } from "@/components/ui";
import { scoreBoard, voteBoard } from "@/lib/scoring";
import type { Counts } from "@/lib/types";
import { Board } from "./Board";
import { useLive } from "./useLive";
import type { LiveView } from "./views";

const VIEW_LABELS: Record<LiveView, string> = { vote: "ໂຫວດ", score: "ຄະແນນ", qr: "QR" };

/** initialView = null: ສະແດງທຸກຢ່າງພ້ອມກັນ (ລິ້ງເກົ່າ ແລະ ລິ້ງຈາກໜ້າໃຫ້ຄະແນນ) */
export function LiveApp({ id, initialView }: { id: string; initialView: LiveView | null }) {
  const { event, counts, results, connected } = useLive(id);
  const [chosen, setChosen] = useState(initialView);

  if (event === undefined) return <Loading>ກຳລັງເຊື່ອມຕໍ່…</Loading>;
  if (event === null) {
    return (
      <Center title="ງານຍັງບໍ່ເປີດ">
        ໜ້ານີ້ຈະສະແດງເອງເມື່ອງານເປີດ. ຖ້າລໍດົນ ໃຫ້ກວດລິ້ງຄືນ.
      </Center>
    );
  }

  const views: LiveView[] = [...(event.useVote ? ["vote" as const] : []), ...(event.useScore ? ["score" as const] : []), "qr"];
  const view = chosen && views.includes(chosen) ? chosen : null;
  const full = event.criteria.reduce((n, k) => n + k.max, 0);
  const voteUrl = `${window.location.origin}/vote/${id}`;
  const showScore = event.useScore && view !== "vote";
  const showVote = event.useVote && view !== "score";
  const started = counts.ballots > 0;

  // ບໍ່ໂຫຼດໜ້າໃໝ່: ໂໝດເຕັມຈໍ ແລະ connection ຍັງຢູ່ຄືເກົ່າ
  function choose(next: LiveView) {
    setChosen(next);
    window.history.replaceState(null, "", `?view=${next}`);
  }

  return (
    <main className="flex min-h-dvh flex-col gap-[2vh] p-[clamp(0.75rem,2vw,2.5rem)] text-white">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="min-w-0 flex-1 basis-80 text-[clamp(1.5rem,3.4vw,4rem)] leading-[1.5] font-bold">{event.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span role="status" className="inline-flex items-center gap-2 text-lg">
            <span aria-hidden className={`size-3 rounded-full ${connected ? "bg-green-400" : "animate-pulse bg-gold"}`} />
            {connected ? (event.status === "open" ? "ເວລາຈິງ" : "ປິດແລ້ວ") : "ກຳລັງເຊື່ອມຕໍ່ໃໝ່…"}
          </span>
          <nav aria-label="ເລືອກສິ່ງທີ່ສະແດງ" className="flex gap-1 rounded-xl bg-brand-dark p-1">
            {views.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => choose(v)}
                className={`min-h-11 rounded-lg px-4 font-semibold ${view === v ? "bg-gold text-ink" : "hover:bg-white/15"}`}
              >
                {VIEW_LABELS[v]}
              </button>
            ))}
          </nav>
          <FullscreenButton />
        </div>
      </header>

      {view === "qr" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-[2vh] text-center">
          {event.status === "open" ? (
            <>
              <QrCode value={voteUrl} className="size-[min(88vw,52vh)] rounded-3xl" />
              <p className="text-[clamp(1.5rem,3.4vw,4rem)] leading-[1.5] font-bold text-gold">ສະແກນເພື່ອໃຫ້ຄະແນນ</p>
              <p className="text-[clamp(1rem,1.8vw,2.25rem)]">{voteUrl.replace(/^https?:\/\//, "")}</p>
            </>
          ) : (
            <p className="text-[clamp(2.25rem,6vw,7rem)] leading-[1.5] font-bold text-gold">ປິດໃຫ້ຄະແນນແລ້ວ</p>
          )}
          <BallotCount counts={counts} listed={event.access === "list"} inline />
        </div>
      ) : (
        <div className={`flex flex-1 flex-col gap-[2vw] ${view ? "" : "lg:flex-row"}`}>
          {!event.showResults ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-3xl bg-brand-dark p-8 text-center">
              <p className="text-[clamp(2.25rem,6vw,7rem)] leading-[1.5] font-bold text-gold">ລໍຖ້າປະກາດຜົນ</p>
            </div>
          ) : !results ? (
            <div className="flex-1">
              <Loading />
            </div>
          ) : (
            <div className={`flex flex-1 flex-col gap-[2vw] ${showScore && showVote ? "xl:flex-row" : ""}`}>
              {showScore && (
                <Board
                  title={`ຄະແນນ (ເຕັມ ${full})`}
                  unit="ສະເລ່ຍ"
                  rows={scoreBoard(event, results, counts.ballots)}
                  started={started}
                  showTotal
                />
              )}
              {showVote && <Board title="ໂຫວດ" unit="ໂຫວດ" rows={voteBoard(event, results, counts.ballots)} started={started} />}
            </div>
          )}

          {view ? (
            <BallotCount counts={counts} listed={event.access === "list"} inline />
          ) : (
            <aside className="flex shrink-0 flex-row items-center justify-center gap-6 lg:w-[clamp(13rem,18vw,24rem)] lg:flex-col">
              <BallotCount counts={counts} listed={event.access === "list"} />
              {event.status === "open" ? (
                <div className="w-40 text-center lg:w-full">
                  <QrCode value={voteUrl} className="aspect-square w-full rounded-2xl" />
                  <p className="mt-2 text-[clamp(1.1rem,1.5vw,1.9rem)] font-semibold">ສະແກນເພື່ອໃຫ້ຄະແນນ</p>
                </div>
              ) : (
                <p className="text-center text-[clamp(1.1rem,1.6vw,2rem)] font-semibold">ປິດໃຫ້ຄະແນນແລ້ວ</p>
              )}
            </aside>
          )}
        </div>
      )}
    </main>
  );
}

function BallotCount({ counts, listed, inline }: { counts: Counts; listed: boolean; inline?: boolean }) {
  const text = "text-[clamp(1.1rem,1.6vw,2rem)]";
  return (
    <div className={inline ? "flex items-baseline justify-center gap-3" : "text-center"}>
      <p className={text}>ໃຫ້ແລ້ວ</p>
      <p className={`leading-[1.4] font-bold text-gold tabular-nums ${inline ? "text-[clamp(1.75rem,3vw,3.5rem)]" : "text-[clamp(2.5rem,5vw,6rem)]"}`}>
        {counts.ballots}
        {listed && <span className="text-[0.55em] text-white"> / {counts.voters}</span>}
      </p>
      <p className={text}>ຄົນ</p>
    </div>
  );
}

function Center({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-6 text-center text-white">
      <h1 className="text-[clamp(2rem,5vw,5rem)] leading-[1.5] font-bold text-gold">{title}</h1>
      <p className="mt-2 text-xl">{children}</p>
    </main>
  );
}

function FullscreenButton() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  return (
    <Button
      variant="gold"
      onClick={() => {
        const change = on ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
        change?.catch(() => {});
      }}
    >
      {on ? "ອອກເຕັມຈໍ" : "ເຕັມຈໍ"}
    </Button>
  );
}
