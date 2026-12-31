import type { EventSettings } from "@/lib/types";

/** ຄະແນນເປັນ string ເພື່ອແຍກ "ຍັງບໍ່ໃຫ້" ອອກຈາກ 0 */
export interface Draft {
  scores: Record<string, Record<string, string>>;
  picks: string[];
}

const storageKey = (eventId: string, voter: string) => `vote-draft:${eventId}:${voter}`;

export function parseScore(text: string | undefined, max: number): number | null {
  if (!text || !/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n <= max ? n : null;
}

/** ຮັບສະເພາະຕົວເລກ, ລວມທັງຕົວເລກລາວ ໐–໙ */
export function cleanDigits(text: string): string {
  return text
    .replace(/[\u0ED0-\u0ED9]/g, (d) => String(d.charCodeAt(0) - 0x0ed0))
    .replace(/\D/g, "")
    .slice(0, 4);
}

/** ເກັບສະເພາະສ່ວນທີ່ຍັງກົງກັບງານປັດຈຸບັນ */
export function sanitizeDraft(event: EventSettings, raw: unknown): Draft {
  const draft: Draft = { scores: {}, picks: [] };
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Draft>;
  if (event.useScore) {
    for (const c of event.candidates) {
      for (const k of event.criteria) {
        const text = r.scores?.[c.id]?.[k.id];
        if (typeof text === "string" && parseScore(text, k.max) !== null) (draft.scores[c.id] ??= {})[k.id] = text;
      }
    }
  }
  if (event.useVote && Array.isArray(r.picks)) {
    const ids = new Set(event.candidates.map((c) => c.id));
    draft.picks = [...new Set(r.picks)].filter((p) => ids.has(p)).slice(0, event.maxPicks);
  }
  return draft;
}

// localStorage ອາດຖືກປິດ (ໂໝດລັບ) ຫຼື ເຕັມ: ໃຫ້ຄະແນນຕໍ່ໄດ້ໂດຍບໍ່ມີ draft
export function loadDraft(event: EventSettings, eventId: string, voter: string): Draft {
  try {
    return sanitizeDraft(event, JSON.parse(localStorage.getItem(storageKey(eventId, voter)) ?? "null"));
  } catch {
    return sanitizeDraft(event, null);
  }
}
export function saveDraft(eventId: string, voter: string, draft: Draft) {
  try {
    localStorage.setItem(storageKey(eventId, voter), JSON.stringify(draft));
  } catch {}
}
export function dropDraft(eventId: string, voter: string) {
  try {
    localStorage.removeItem(storageKey(eventId, voter));
  } catch {}
}

export function missingCells(event: EventSettings, draft: Draft): string[] {
  const missing: string[] = [];
  if (event.useScore) {
    for (const c of event.candidates) {
      for (const k of event.criteria) {
        if (parseScore(draft.scores[c.id]?.[k.id], k.max) === null) missing.push(`${c.id}-${k.id}`);
      }
    }
  }
  if (event.useVote && draft.picks.length === 0) missing.push("picks");
  return missing;
}

export function toBallot(event: EventSettings, draft: Draft) {
  return {
    scores: event.useScore
      ? Object.fromEntries(
          event.candidates.map((c) => [
            c.id,
            Object.fromEntries(event.criteria.map((k) => [k.id, Number(draft.scores[c.id]?.[k.id])])),
          ]),
        )
      : {},
    picks: event.useVote ? draft.picks : [],
  };
}
