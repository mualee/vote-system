import { deleteApp, initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { beforeAll, describe, expect, it } from "vitest";
import { submitBallot } from "@/lib/server/ballots";
import { removeVoter } from "@/lib/server/voters";
import type { AdminEventDetail, VoterRow, VoteState } from "@/lib/types";
import {
  adminEndpoints as admin,
  adminToken,
  anonymousToken,
  audit,
  failure,
  getImage,
  login,
  makeBallot,
  ok,
  openEvent,
  read,
  settings,
  strangerToken,
  voteApi,
} from "./helpers";

let token: string;
beforeAll(async () => {
  token = await adminToken();
});

describe.concurrent("admin access", () => {
  it("rejects no token, garbage tokens and signed-in users outside ADMIN_UIDS on every endpoint", async () => {
    const [stranger, anonymous] = await Promise.all([strangerToken(), anonymousToken()]);
    for (const [name, call] of Object.entries(admin)) {
      const run = (t?: string) => failure(call({ token: t, body: {} }, "e123"));
      expect([name, await run()]).toEqual([name, [401, "unauthenticated"]]);
      expect([name, await run("garbage")]).toEqual([name, [401, "unauthenticated"]]);
      expect([name, await run(stranger)]).toEqual([name, [403, "forbidden"]]);
      expect([name, await run(anonymous)]).toEqual([name, [403, "forbidden"]]);
    }
  });
});

describe.concurrent("submitting", () => {
  it("counts one ballot when the same code submits twice at once", async () => {
    const { id, event, voters } = await openEvent(token);
    const cookie = await login(id, voters[0].code);
    const body = makeBallot(event, () => 5);
    const statuses = await Promise.all([1, 2].map(async () => (await voteApi.submit(id, body, { cookie })).status));
    expect(statuses.sort()).toEqual([200, 409]);
    const { stored, expected } = await audit(id);
    expect(stored).toEqual(expected);
    expect(stored.ballots).toBe(1);
  });

  it("counts one ballot when two server instances race for the same voter", async () => {
    const { id, event, voters } = await openEvent(token);
    const apps = ["a", "b"].map((n) =>
      initializeApp({ projectId: "demo-vote", databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL }, `${n}-${id}`),
    );
    const settled = await Promise.allSettled(
      apps.map((app, i) => submitBallot(getDatabase(app), event, voters[0].id, makeBallot(event, () => i + 1))),
    );
    await Promise.all(apps.map(deleteApp));
    expect(settled.map((s) => s.status).sort()).toEqual(["fulfilled", "rejected"]);
    const { stored, expected } = await audit(id);
    expect(stored).toEqual(expected);
    expect(stored.ballots).toBe(1);
  });

  it("50 people at once match a recount from ballots, before and after pressing recount", async () => {
    const names = Array.from({ length: 50 }, (_, i) => `ຄົນ ${i}`);
    const { id, event, voters } = await openEvent(token, {}, names);
    expect(new Set(voters.map((v) => v.code)).size).toBe(50);
    await Promise.all(
      voters.map(async (v, i) => {
        const cookie = await login(id, v.code);
        await ok(voteApi.submit(id, makeBallot(event, (c, k) => (i * 7 + c * 3 + k) % 11, [i % 3, (i + 1) % 3]), { cookie }));
      }),
    );
    const before = await audit(id);
    expect(before.stored).toEqual(before.expected);
    expect(before.stored.ballots).toBe(50);

    expect(await failure(admin.recount({ token }, id))).toEqual([409, "event_open"]);
    await ok(admin.status({ token, body: { status: "closed" } }, id));
    await ok(admin.recount({ token }, id));
    const after = await audit(id);
    expect(after.stored).toEqual(before.stored);
    expect(await read(`counts/${id}`)).toEqual({ ballots: 50, voters: 50 });
  });

  it("allowEdit replaces the ballot, adding only the difference, even when edits race", async () => {
    const { id, event, voters } = await openEvent(token, { allowEdit: true }, ["ກ", "ຂ"]);
    const cookies = await Promise.all(voters.map((v) => login(id, v.code)));
    await ok(voteApi.submit(id, makeBallot(event, () => 9, [0, 1]), { cookie: cookies[0] }));
    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        ok(voteApi.submit(id, makeBallot(event, (c) => (i + c) % 11, [i % 3]), { cookie: cookies[i % 2] })),
      ),
    );
    const { stored, expected } = await audit(id);
    expect(stored).toEqual(expected);
    expect(stored.ballots).toBe(2);
  });

  it("rejects people who are not on the list", async () => {
    const { id, event, voters } = await openEvent(token, {}, ["ກ", "ຂ"]);
    const other = await openEvent(token);
    const body = makeBallot(event, () => 1);
    expect(await failure(voteApi.submit(id, body, {}))).toEqual([401, "unauthenticated"]);
    expect(await failure(voteApi.submit(id, body, { token: await anonymousToken() }))).toEqual([401, "unauthenticated"]);
    // cookie ຂອງງານອື່ນ ປ່ຽນຊື່ມາໃຊ້ບໍ່ໄດ້
    const foreign = (await login(other.id, other.voters[0].code)).replace(other.id, id);
    expect(await failure(voteApi.submit(id, body, { cookie: foreign }))).toEqual([401, "unauthenticated"]);
    // ຖືກລຶບອອກຈາກລາຍຊື່ຫຼັງ login ແລ້ວ
    const cookie = await login(id, voters[0].code);
    await ok(admin.removeVoter({ token }, id, voters[0].id));
    expect(await failure(voteApi.submit(id, body, { cookie }))).toEqual([403, "not_listed"]);
    expect(await failure(voteApi.enter(id, voters[0].code))).toEqual([401, "wrong_code"]);
    expect((await audit(id)).stored.ballots).toBe(0);
  });

  it("rejects draft and closed events", async () => {
    const { id, event, voters } = await openEvent(token);
    const cookie = await login(id, voters[0].code);
    await ok(admin.status({ token, body: { status: "closed" } }, id));
    expect(await failure(voteApi.submit(id, makeBallot(event, () => 1), { cookie }))).toEqual([409, "closed"]);
    const draft = await ok<{ id: string }>(admin.create({ token, body: settings() }));
    expect(await failure(voteApi.submit(draft.id, { scores: {}, picks: [] }, { cookie }))).toEqual([409, "not_open"]);
    expect(await ok(voteApi.get(draft.id))).toEqual({ status: "draft", event: null, me: null });
  });

  it("rejects invalid ballots", async () => {
    const { id, event, voters } = await openEvent(token);
    const cookie = await login(id, voters[0].code);
    const [a, b, c] = event.candidates.map((x) => x.id);
    const [k1, k2] = event.criteria.map((x) => x.id);
    const good = makeBallot(event, () => 1);
    const bad: unknown[] = [
      makeBallot(event, (ci, ki) => (ki === 0 ? 11 : 1)),
      makeBallot(event, () => -1),
      makeBallot(event, () => 1.5),
      { ...good, scores: { ...good.scores, [a]: { [k1]: "5", [k2]: 1 } } },
      { ...good, scores: { ...good.scores, [a]: { [k1]: 1 } } },
      { ...good, scores: { [a]: good.scores[a], [b]: good.scores[b] } },
      { ...good, scores: { [a]: good.scores[a], [b]: good.scores[b], zz: good.scores[c] } },
      { ...good, scores: { ...good.scores, zz: good.scores[a] } },
      { ...good, picks: [] },
      { ...good, picks: ["zz"] },
      { ...good, picks: [a, a] },
      { ...good, picks: [a, b, c] },
      { ...good, extra: 1 },
      {},
      null,
    ];
    for (const body of bad) expect((await voteApi.submit(id, body, { cookie })).status).toBe(400);
    expect((await audit(id)).stored.ballots).toBe(0);
    await ok(voteApi.submit(id, good, { cookie }));
  });

  it("open mode allows one ballot per anonymous uid", async () => {
    const { id, event } = await openEvent(token, { access: "open", useScore: false, criteria: [], maxPicks: 1 });
    const body = { picks: [event.candidates[0].id] };
    const [one, two] = await Promise.all([anonymousToken(), anonymousToken()]);
    expect(await failure(voteApi.submit(id, body, {}))).toEqual([401, "unauthenticated"]);
    await ok(voteApi.submit(id, body, { token: one }));
    expect(await failure(voteApi.submit(id, body, { token: one }))).toEqual([409, "already_submitted"]);
    await ok(voteApi.submit(id, body, { token: two }));
    expect((await ok<VoteState>(voteApi.get(id, { token: one }))).me?.submitted).toBe(true);
    expect((await audit(id)).stored.ballots).toBe(2);
  });
});

describe.concurrent("codes", () => {
  it("sets a signed HttpOnly, Secure, SameSite=Lax cookie", async () => {
    const { id, voters } = await openEvent(token);
    const header = (await voteApi.enter(id, voters[0].code.toLowerCase())).headers.get("set-cookie")!;
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/Secure/i);
    expect(header).toMatch(/SameSite=lax/i);
  });

  it("limits wrong codes per IP but never counts correct ones", async () => {
    const { id, voters } = await openEvent(token);
    for (let i = 0; i < 35; i++) expect((await voteApi.enter(id, voters[0].code, "10.1.1.1")).status).toBe(200);
    const wrong = await Promise.all(Array.from({ length: 30 }, () => voteApi.enter(id, "ZZZZZZZZ", "10.1.1.1")));
    expect(wrong.every((r) => r.status === 401)).toBe(true);
    expect((await voteApi.enter(id, "ZZZZZZZZ", "10.1.1.1")).status).toBe(429);
    expect((await voteApi.enter(id, voters[0].code, "10.1.1.1")).status).toBe(429);
    expect((await voteApi.enter(id, voters[0].code, "10.1.1.2")).status).toBe(200);
  });
});

describe.concurrent("admin operations", () => {
  it("refuses to open a list event without voters, or an incomplete event", async () => {
    const make = async (over: object) => (await ok<{ id: string }>(admin.create({ token, body: settings(over) }))).id;
    const open = (id: string) => failure(admin.status({ token, body: { status: "open" } }, id));
    expect(await open(await make({}))).toEqual([400, "not_ready"]);
    expect(await open(await make({ access: "open", candidates: [] }))).toEqual([400, "not_ready"]);
    expect(await open(await make({ access: "open", criteria: [] }))).toEqual([400, "not_ready"]);
    expect(await open(await make({ access: "open", maxPicks: 4 }))).toEqual([400, "not_ready"]);
  });

  it("locks structure once scored, still allows renames, and unlocks after clearing", async () => {
    const { id, event, voters } = await openEvent(token);
    await ok(voteApi.submit(id, makeBallot(event, () => 4), { cookie: await login(id, voters[0].code) }));
    await ok(admin.status({ token, body: { status: "closed" } }, id));
    const { candidates, criteria } = event;
    const patch = (body: object) => admin.patch({ token, body }, id);
    for (const body of [
      { access: "open" },
      { useVote: false },
      { maxPicks: 1 },
      { candidates: candidates.slice(1) },
      { candidates: [...candidates, { name: "ໃໝ່" }] },
      { criteria: [{ ...criteria[0], max: 20 }, criteria[1]] },
    ]) {
      expect(await failure(patch(body))).toEqual([409, "locked"]);
    }
    await ok(patch({ title: "ຊື່ໃໝ່", candidates: candidates.map((c) => ({ ...c, name: `${c.name}!` })), showResults: false }));
    const renamed = await ok<AdminEventDetail>(admin.get({ token }, id));
    expect(renamed.event.title).toBe("ຊື່ໃໝ່");
    expect(renamed.event.candidates.map((c) => c.id)).toEqual(candidates.map((c) => c.id));
    expect(renamed.event.candidates[0].name).toBe("ກ!");

    await ok(admin.clear({ token }, id));
    expect(await read(`results/${id}`)).toBeNull();
    expect(await read(`counts/${id}`)).toEqual({ ballots: 0, voters: 1 });
    await ok(patch({ maxPicks: 1, candidates: candidates.slice(1) }));
  });

  it("removing a voter subtracts their ballot, even while they are submitting", async () => {
    const names = Array.from({ length: 10 }, (_, i) => `ຄົນ ${i}`);
    const { id, event, voters } = await openEvent(token, {}, names);
    const cookies = await Promise.all(voters.map((v) => login(id, v.code)));
    const send = (i: number) => voteApi.submit(id, makeBallot(event, () => i, [i % 3]), { cookie: cookies[i] });
    await Promise.all([0, 1, 2, 3, 4].map((i) => ok(send(i))));

    const app = initializeApp({ projectId: "demo-vote", databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL }, `rm-${id}`);
    await Promise.all([
      ok(admin.removeVoter({ token }, id, voters[0].id)),
      ok(admin.removeVoter({ token }, id, voters[0].id)),
      ...[5, 6, 7, 8, 9].flatMap((i) => [send(i), removeVoter(getDatabase(app), id, voters[i].id)]),
    ]);
    await deleteApp(app);
    const { stored, expected } = await audit(id);
    expect(stored).toEqual(expected);
    expect(stored.ballots).toBe(4);
    expect((await read(`counts/${id}`)).voters).toBe(4);
    expect(Object.keys(await read(`codes/${id}`))).toHaveLength(4);
  });

  it("deletes every trace of an event", async () => {
    const { id, event, voters } = await openEvent(token);
    await voteApi.enter(id, "ZZZZZZZZ");
    await ok(voteApi.submit(id, makeBallot(event, () => 1), { cookie: await login(id, voters[0].code) }));
    await ok(admin.remove({ token }, id));
    for (const root of ["events", "counts", "results", "voters", "codes", "ballots"]) expect(await read(`${root}/${id}`)).toBeNull();
    expect(Object.keys((await read("rateLimits")) ?? {}).filter((k) => k.startsWith(id))).toEqual([]);
    expect(await failure(voteApi.get(id))).toEqual([404, "not_found"]);
  });

  it("lets the admin choose what the big screen shows", async () => {
    const { id, event } = await openEvent(token, { useVote: false });
    expect(event.screen).toBe("all");
    await ok(admin.screen({ token, body: { screen: "qr" } }, id));
    expect(await read(`events/${id}/screen`)).toBe("qr");
    expect(await failure(admin.screen({ token, body: { screen: "vote" } }, id))).toEqual([400, "invalid"]);
    expect((await admin.screen({ token, body: { screen: "x" } }, id)).status).toBe(400);
    expect(await failure(admin.screen({ token, body: { screen: "qr" } }, "enone"))).toEqual([404, "not_found"]);
    expect(await read("events/enone")).toBeNull();
    await ok(admin.patch({ token, body: { title: "ໃໝ່" } }, id));
    expect(await read(`events/${id}/screen`)).toBe("qr");
  });

  it("shows the vote topic to voters, and keeps it when other settings change", async () => {
    const { id, event } = await openEvent(token, { voteTitle: " ຂວັນໃຈມະຫາຊົນ " });
    expect(event.voteTitle).toBe("ຂວັນໃຈມະຫາຊົນ");
    await ok(admin.patch({ token, body: { showResults: false } }, id));
    expect((await ok<VoteState>(voteApi.get(id))).event!.voteTitle).toBe("ຂວັນໃຈມະຫາຊົນ");
    // ແກ້ໄດ້ຂະນະງານເປີດຢູ່
    await ok(admin.patch({ token, body: { voteTitle: "ຊຸດງາມ" } }, id));
    expect((await ok<VoteState>(voteApi.get(id))).event!.voteTitle).toBe("ຊຸດງາມ");
    expect(await (await admin.export({ token }, id)).text()).toContain("ຜົນໂຫວດ: ຊຸດງາມ");
    expect((await openEvent(token)).event.voteTitle).toBe("");
  });

  it("stores candidate photos, replaces them even when scored, and deletes them with the event", async () => {
    const jpeg = (n: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(20).fill(n)]).toString("base64");
    const upload = async (n: number) => (await ok<{ id: string }>(admin.uploadImage({ token, body: { data: jpeg(n) } }))).id;
    for (const data of [Buffer.from("<svg onload=alert(1)></svg>").toString("base64"), "????", "A".repeat(400_004)]) {
      expect((await admin.uploadImage({ token, body: { data } })).status).toBe(400);
    }
    const first = await upload(1);
    const { id, event, voters } = await openEvent(token, { candidates: [{ name: "ກ", image: first }, { name: "ຂ" }] });
    await ok(voteApi.submit(id, makeBallot(event, () => 1), { cookie: await login(id, voters[0].code) }));

    const res = await getImage(first);
    expect([res.status, res.headers.get("content-type")]).toEqual([200, "image/jpeg"]);
    expect(res.headers.get("cache-control")).toContain("s-maxage");
    expect(Buffer.from(await res.arrayBuffer()).toString("base64")).toBe(jpeg(1));
    expect((await ok<VoteState>(voteApi.get(id))).event!.candidates[0].image).toBe(first);

    const second = await upload(2);
    const withImage = (image: string) => ({ candidates: event.candidates.map((c, i) => (i ? c : { ...c, image })) });
    await ok(admin.patch({ token, body: withImage(second) }, id));
    const gone = await getImage(first);
    expect([gone.status, gone.headers.get("cache-control")]).toEqual([404, "no-store"]);
    expect((await getImage(second)).status).toBe(200);

    // ຮູບຂອງງານອື່ນ ຫຼື id ທີ່ບໍ່ມີ ໃຊ້ບໍ່ໄດ້
    expect(await failure(admin.create({ token, body: settings({ candidates: [{ name: "x", image: second }] }) }))).toEqual([400, "invalid_image"]);
    await ok(admin.remove({ token }, id));
    expect((await getImage(second)).status).toBe(404);
  });

  it("exports CSV with a BOM and neutralised formulas", async () => {
    const { id, event, voters } = await openEvent(token, { candidates: [{ name: "=HYPERLINK(1)" }, { name: "ຂ" }] }, ["+ສົມ"]);
    await ok(voteApi.submit(id, makeBallot(event, () => 4), { cookie: await login(id, voters[0].code) }));
    for (const type of ["results", "ballots"]) {
      const bytes = new Uint8Array(await (await admin.export({ token }, id, type)).arrayBuffer());
      expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      const text = new TextDecoder().decode(bytes);
      expect(text).toContain("=HYPERLINK(1)");
      expect(text).not.toMatch(/(^|,)"?[=+@]/m);
      expect(text).not.toContain(voters[0].code);
    }
  });
});

describe("what non-admins receive", () => {
  it("never includes codes, names, ballots or hidden results", async () => {
    const { id, event, voters } = await openEvent(token, { showResults: false }, ["ຄົນທີໜຶ່ງ", "ຄົນທີສອງ"]);
    const cookie = await login(id, voters[0].code);
    await ok(voteApi.submit(id, makeBallot(event, () => 7), { cookie }));
    const state = await ok<VoteState>(voteApi.get(id, { cookie }));
    expect(Object.keys(state).sort()).toEqual(["event", "me", "status"]);
    expect(Object.keys(state.me!).sort()).toEqual(["key", "name", "submitted"]);
    const text = JSON.stringify(state);
    for (const secret of [voters[1].name, ...voters.flatMap((v: VoterRow) => [v.code, v.id])]) expect(text).not.toContain(secret);
    expect(text).not.toMatch(/"(sum|scores|picks|ballots)"/);
  });
});
