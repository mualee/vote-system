import { goOffline, goOnline, onValue, ref } from "firebase/database";
import { useEffect, useState } from "react";
import { liveDb } from "@/lib/client/liveDb";
import { parseCounts, parseEvent } from "@/lib/event";
import type { Counts, EventView, Results } from "@/lib/types";

const RETRY_MS = 5000;

/**
 * onValue ທີ່ຖືກ permission denied ຈະຢຸດຖາວອນ, ຈຶ່ງ subscribe ໃໝ່ເອງທຸກ 5 ວິນາທີ.
 * ຄືນຟັງຊັນສຳລັບຢຸດຟັງ.
 */
function listen(path: string, onData: (value: unknown) => void, onDenied: () => void): () => void {
  let stop = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    stop = onValue(
      ref(liveDb(), path),
      (snap) => onData(snap.val()),
      () => {
        onDenied();
        timer = setTimeout(start, RETRY_MS);
      },
    );
  };
  start();
  return () => {
    clearTimeout(timer);
    stop();
  };
}

export function useLive(id: string) {
  /** undefined = ກຳລັງໂຫຼດ, null = ຍັງບໍ່ເປີດ ຫຼື ບໍ່ມີ */
  const [event, setEvent] = useState<EventView | null | undefined>();
  const [counts, setCounts] = useState<Counts>({ ballots: 0, voters: 0 });
  const [results, setResults] = useState<Results | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const db = liveDb();
    goOnline(db);
    const stopInfo = onValue(ref(db, ".info/connected"), (s) => setConnected(s.val() === true));
    const stopEvent = listen(
      `events/${id}`,
      (value) => setEvent(parseEvent(id, value)),
      () => setEvent(null),
    );
    return () => {
      stopInfo();
      stopEvent();
      goOffline(db); // ຄືນ connection ທັນທີ (Spark ມີພຽງ 100)
    };
  }, [id]);

  const visible = Boolean(event);
  useEffect(() => {
    if (!visible) return;
    return listen(
      `counts/${id}`,
      (value) => setCounts(parseCounts(value)),
      () => {},
    );
  }, [id, visible]);

  // subscribe ໃໝ່ທຸກຄັ້ງທີ່ showResults ປ່ຽນເປັນ true
  const showResults = event?.showResults === true;
  useEffect(() => {
    if (!showResults) return;
    const stop = listen(
      `results/${id}`,
      (value) => setResults((value ?? {}) as Results),
      () => setResults(null),
    );
    return () => {
      stop();
      setResults(null);
    };
  }, [id, showResults]);

  return { event, counts, results, connected };
}
