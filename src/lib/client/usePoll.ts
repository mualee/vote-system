import { useEffect, useEffectEvent } from "react";

/** ເອີ້ນ fn ທັນທີ ແລະ ທຸກ ms. ຢຸດພັກຕອນ tab ຖືກເຊື່ອງ, ບໍ່ຊ້ອນກັນຖ້າຄັ້ງກ່ອນຍັງບໍ່ແລ້ວ */
export function usePoll(fn: () => Promise<unknown>, ms: number, enabled = true) {
  const run = useEffectEvent(fn);
  useEffect(() => {
    if (!enabled) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        await run();
      } finally {
        busy = false;
      }
    };
    void tick();
    const timer = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ms, enabled]);
}
