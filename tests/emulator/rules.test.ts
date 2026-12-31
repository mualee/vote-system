import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { get, ref, set, update } from "firebase/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let env: RulesTestEnvironment;
const event = (status: string, showResults: boolean) => ({ title: "t", status, showResults });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-rules",
    database: { host: "127.0.0.1", port: 9000, rules: readFileSync("database.rules.json", "utf8") },
  });
  const ids = ["draft", "open", "hidden", "closed"];
  const all = <T,>(value: T) => Object.fromEntries(ids.map((id) => [id, value]));
  await env.withSecurityRulesDisabled((ctx) =>
    set(ref(ctx.database()), {
      events: {
        draft: event("draft", true),
        open: event("open", true),
        hidden: event("open", false),
        closed: event("closed", true),
      },
      counts: all({ ballots: 1, voters: 1 }),
      results: all({ c1: { sum: 1 } }),
      voters: all({ v1: { name: "n", code: "ABCDEFGH" } }),
      codes: all({ ABCDEFGH: "v1" }),
      ballots: all({ v1: { at: 1 } }),
      images: { i1: { type: "image/jpeg", data: "x" } },
      imagePending: { i1: 1 },
      rateLimits: { x: { count: 1, resetAt: 1 } },
    }),
  );
});
afterAll(() => env.cleanup());

const clients = () => ({
  guest: env.unauthenticatedContext().database(),
  user: env.authenticatedContext("v1").database(),
});

describe("security rules", () => {
  it("lets clients read only open and closed events, their counts and visible results", async () => {
    for (const db of Object.values(clients())) {
      for (const id of ["open", "closed"]) {
        for (const root of ["events", "counts", "results"]) await assertSucceeds(get(ref(db, `${root}/${id}`)));
      }
      for (const root of ["events", "counts", "results"]) await assertFails(get(ref(db, `${root}/draft`)));
      await assertSucceeds(get(ref(db, "events/hidden")));
      await assertFails(get(ref(db, "results/hidden")));
      await assertFails(get(ref(db, "results/hidden/c1/sum")));
    }
  });

  it("hides voters, codes, ballots, rateLimits and every list", async () => {
    for (const db of Object.values(clients())) {
      for (const root of ["voters", "codes", "ballots"]) {
        await assertFails(get(ref(db, `${root}/open`)));
        await assertFails(get(ref(db, `${root}/open/v1`)));
      }
      for (const path of ["/", "events", "counts", "results", "voters", "codes", "ballots", "rateLimits", "rateLimits/x", "images", "images/i1", "imagePending"]) {
        await assertFails(get(ref(db, path)));
      }
    }
  });

  it("denies every write", async () => {
    for (const db of Object.values(clients())) {
      for (const path of ["events/open/title", "events/new", "counts/open/ballots", "results/open/c1/sum", "voters/open/v2",
        "codes/open/X", "ballots/open/v1", "ballots/open/new", "rateLimits/x", "images/i1", "anything"]) {
        await assertFails(set(ref(db, path), 1));
      }
      await assertFails(update(ref(db), { "results/open/c1/sum": 9 }));
    }
    expect(true).toBe(true);
  });
});
