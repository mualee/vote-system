"use client";
import { useEffect, useState } from "react";
import { QrCode } from "@/components/QrCode";
import { Button, Loading } from "@/components/ui";
import { scoreBoard, voteBoard } from "@/lib/scoring";
import { Board } from "./Board";
import { useLive } from "./useLive";

export function LiveApp({ id }: { id: string }) {
  const { event, counts, results, connected } = useLive(id);

  if (event === undefined) return <Loading>ກຳລັງເຊື່ອມຕໍ່…</Loading>;
  if (event === null) {
    return (
      <Center title="ງານຍັງບໍ່ເປີດ">
        ໜ້ານີ້ຈະສະແດງເອງເມື່ອງານເປີດ. ຖ້າລໍດົນ ໃຫ້ກວດລິ້ງຄືນ.
      </Center>
    );
  }

  const full = event.criteria.reduce((n, k) => n + k.max, 0);
  const voteUrl = `${window.location.origin}/vote/${id}`;
  const both = event.useScore && event.useVote;

  return (
    <main className="flex min-h-dvh flex-col gap-[2vh] p-[clamp(0.75rem,2vw,2.5rem)] text-white">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="min-w-0 flex-1 basis-80 text-[clamp(1.5rem,3.4vw,4rem)] leading-[1.5] font-bold">{event.title}</h1>
        <div className="flex items-center gap-4">
          <span role="status" className="inline-flex items-center gap-2 text-lg">
            <span aria-hidden className={`size-3 rounded-full ${connected ? "bg-green-400" : "animate-pulse bg-gold"}`} />
            {connected ? (event.status === "open" ? "ເວລາຈິງ" : "ປິດແລ້ວ") : "ກຳລັງເຊື່ອມຕໍ່ໃໝ່…"}
          </span>
          <FullscreenButton />
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-[2vw] lg:flex-row">
        {!event.showResults ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-3xl bg-brand-dark p-8 text-center">
            <p className="text-[clamp(2.25rem,6vw,7rem)] leading-[1.5] font-bold text-gold">ລໍຖ້າປະກາດຜົນ</p>
          </div>
        ) : !results ? (
          <div className="flex-1">
            <Loading />
          </div>
        ) : (
          <div className={`flex flex-1 flex-col gap-[2vw] ${both ? "xl:flex-row" : ""}`}>
            {event.useScore && (
              <Board title={`ຄະແນນ (ເຕັມ ${full})`} unit="ຄະແນນ" rows={scoreBoard(event, results, counts.ballots)} started={counts.ballots > 0} />
            )}
            {event.useVote && (
              <Board title="ໂຫວດ" unit="ໂຫວດ" rows={voteBoard(event, results, counts.ballots)} started={counts.ballots > 0} />
            )}
          </div>
        )}

        <aside className="flex shrink-0 flex-row items-center justify-center gap-6 lg:w-[clamp(13rem,18vw,24rem)] lg:flex-col">
          <div className="text-center">
            <p className="text-[clamp(1.1rem,1.6vw,2rem)]">ໃຫ້ແລ້ວ</p>
            <p className="text-[clamp(2.5rem,5vw,6rem)] leading-[1.4] font-bold text-gold tabular-nums">
              {counts.ballots}
              {event.access === "list" && <span className="text-[0.55em] text-white"> / {counts.voters}</span>}
            </p>
            <p className="text-[clamp(1.1rem,1.6vw,2rem)]">ຄົນ</p>
          </div>
          {event.status === "open" ? (
            <div className="w-40 text-center lg:w-full">
              <QrCode value={voteUrl} className="aspect-square w-full rounded-2xl" />
              <p className="mt-2 text-[clamp(1.1rem,1.5vw,1.9rem)] font-semibold">ສະແກນເພື່ອໃຫ້ຄະແນນ</p>
            </div>
          ) : (
            <p className="text-center text-[clamp(1.1rem,1.6vw,2rem)] font-semibold">ປິດໃຫ້ຄະແນນແລ້ວ</p>
          )}
        </aside>
      </div>
    </main>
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
