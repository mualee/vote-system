import { describe, expect, it, vi } from "vitest";
import { cleanDigits, missingCells, sanitizeDraft } from "@/lib/client/draft";
import { decodeText, parseDelimited, toListRows } from "@/lib/client/listFile";
import { toCsv } from "@/lib/csv";
import { parseEvent } from "@/lib/event";
import { CODE_ALPHABET, isCodeShape, normalizeCode, settingsSchema } from "@/lib/schema";
import { contributions, formatScore, scoreBoard, tally, voteBoard } from "@/lib/scoring";
import { signSession, verifySession } from "@/lib/server/session";
import { newCode } from "@/lib/server/voters";
import type { EventSettings } from "@/lib/types";

vi.stubEnv("SESSION_SECRET", "x".repeat(32));

const event: EventSettings = {
  title: "ງານ",
  access: "list",
  useScore: true,
  useVote: true,
  voteTitle: "",
  maxPicks: 2,
  allowEdit: false,
  showResults: true,
  candidates: ["ca", "cb", "cc"].map((id) => ({ id, name: id, detail: "", image: "" })),
  criteria: [
    { id: "k1", name: "1", max: 10 },
    { id: "k2", name: "2", max: 100 },
  ],
};

describe("scoring", () => {
  it("averages the total over the number of ballots and shares tied ranks", () => {
    const board = scoreBoard(event, { ca: { sum: 100 }, cb: { sum: 200 }, cc: { sum: 200 } }, 3);
    expect(board.map((r) => [r.id, r.rank, formatScore(r.value), r.total])).toEqual([
      ["cb", 1, "66.67", 200],
      ["cc", 1, "66.67", 200],
      ["ca", 3, "33.33", 100],
    ]);
  });
  it("handles no ballots without dividing by zero", () => {
    expect(scoreBoard(event, {}, 0).every((r) => r.value === 0 && r.rank === 1)).toBe(true);
    expect(voteBoard(event, {}, 0).every((r) => r.ratio === 0)).toBe(true);
  });
  it("formats with at most 2 decimals", () => {
    expect([8, 8.5, 8.125, 1.005, 0].map(formatScore)).toEqual(["8", "8.5", "8.13", "1.01", "0"]);
  });
  it("edit delta equals the difference between tallies", () => {
    const a = { at: 1, scores: { ca: { k1: 3 } }, picks: { ca: true as const } };
    const b = { at: 2, scores: { ca: { k1: 7 } }, picks: { cb: true as const } };
    const delta = contributions(b, 1, contributions(a, -1));
    expect(Object.fromEntries(delta)).toEqual({ "ca/sum": 4, "ca/criteria/k1": 4, "ca/votes": -1, "cb/votes": 1 });
    expect(tally({ a, b })).toEqual({ ca: { sum: 10, criteria: { k1: 10 }, votes: 1 }, cb: { votes: 1 } });
  });
});

describe("csv", () => {
  it("has a BOM, escapes quotes and neutralises formulas", () => {
    const csv = toCsv([['a"b', "=1+1", "+x", "-x", "@x", "\t=x", " =x", 'ລາວ,"', -5]]);
    expect(csv).toBe(`\uFEFF"a""b","'=1+1","'+x","'-x","'@x","'\t=x","' =x","ລາວ,""",-5\r\n`);
  });
});

describe("list files", () => {
  const read = (text: string) => toListRows(parseDelimited(text)).map((r) => [r.name, r.detail]);
  it("reads plain names, one per line", () => expect(read("ກ\r\n\r\n ຂ \nຄ")).toEqual([["ກ", ""], ["ຂ", ""], ["ຄ", ""]]));
  it("maps columns by header", () => {
    expect(read('ລ/ດ,ຊື່ຜູ້ເຂົ້າແຂ່ງ,ລາຍລະອຽດ\n1,"ກ, ""ດາວ""",ເພງ\n2,ຂ,')).toEqual([['ກ, "ດາວ"', "ເພງ"], ["ຂ", ""]]);
  });
  it("skips a number column when there is no header", () => expect(read("1\tກ\tx\n2\tຂ\ty")).toEqual([["ກ", "x"], ["ຂ", "y"]]));
  it("does not mistake a real first row for a header", () => {
    expect(read("ກຸ່ມ A;ໜຶ່ງ\nກຸ່ມ B;ສອງ")).toEqual([["ກຸ່ມ A", "ໜຶ່ງ"], ["ກຸ່ມ B", "ສອງ"]]);
  });
  it("strips the BOM, reads UTF-16 and rejects other encodings", () => {
    expect(decodeText(new TextEncoder().encode("\uFEFFກ"))).toBe("ກ");
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x81, 0x0e]))).toBe("ກ");
    expect(() => decodeText(new Uint8Array([0xa1, 0xa2]))).toThrow("UTF-8");
  });
});

describe("codes", () => {
  it("never uses ambiguous characters", () => {
    expect(CODE_ALPHABET).not.toMatch(/[0O1IL]/);
    for (let i = 0; i < 500; i++) expect(isCodeShape(newCode())).toBe(true);
  });
  it("normalises typed codes", () => expect(normalizeCode(" ab2c-d3ef ")).toBe("AB2CD3EF"));
});

describe("session", () => {
  const later = Date.now() + 1000;
  it("is bound to the event, the voter and the expiry", () => {
    const token = signSession("e1", "v1", later);
    expect(verifySession("e1", token)).toBe("v1");
    expect(verifySession("e2", token)).toBeNull();
    expect(verifySession("e1", token.replace("v1", "v2"))).toBeNull();
    expect(verifySession("e1", token, later + 1)).toBeNull();
    expect(verifySession("e1", undefined)).toBeNull();
  });
});

describe("input", () => {
  it("validates criterion maximum 1–1000", () => {
    const ok = (max: number) => settingsSchema.safeParse({ ...event, criteria: [{ name: "k", max }] }).success;
    expect([0, 1, 1000, 1001, 1.5].map(ok)).toEqual([false, true, true, false, false]);
  });
  it("accepts Lao digits", () => expect(cleanDigits("໑໒a3")).toBe("123"));
  it("drops stale draft cells and counts what is missing", () => {
    const draft = sanitizeDraft(event, { scores: { ca: { k1: "11", k2: "0" }, gone: { k1: "1" } }, picks: ["gone", "ca"] });
    expect(draft).toEqual({ scores: { ca: { k2: "0" } }, picks: ["ca"] });
    expect(missingCells(event, draft)).toHaveLength(5);
  });
  it("parses events with empty collections and sorts by order", () => {
    const raw = { title: "t", status: "open", candidates: { a: { name: "A", order: 1 }, b: { name: "B", order: 0 } } };
    expect(parseEvent("e", raw)?.candidates.map((c) => c.id)).toEqual(["b", "a"]);
    expect(parseEvent("e", raw)?.criteria).toEqual([]);
    expect(parseEvent("e", null)).toBeNull();
  });
});
