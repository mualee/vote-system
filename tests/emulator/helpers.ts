import { NextRequest } from "next/server";
import * as ballot from "@/app/api/vote/[id]/ballot/route";
import * as session from "@/app/api/vote/[id]/session/route";
import * as vote from "@/app/api/vote/[id]/route";
import * as eventsApi from "@/app/api/admin/events/route";
import * as eventApi from "@/app/api/admin/events/[id]/route";
import * as imagesApi from "@/app/api/admin/images/route";
import * as imageApi from "@/app/api/images/[imageId]/route";
import * as clearApi from "@/app/api/admin/events/[id]/clear/route";
import * as exportApi from "@/app/api/admin/events/[id]/export/route";
import * as recountApi from "@/app/api/admin/events/[id]/recount/route";
import * as screenApi from "@/app/api/admin/events/[id]/screen/route";
import * as statusApi from "@/app/api/admin/events/[id]/status/route";
import * as votersApi from "@/app/api/admin/events/[id]/voters/route";
import * as voterApi from "@/app/api/admin/events/[id]/voters/[voterId]/route";
import type { SettingsInput } from "@/lib/schema";
import { withDb } from "@/lib/server/admin";
import { tally } from "@/lib/scoring";
import type { AdminEventDetail, Ballot, VoterRow } from "@/lib/types";

const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts`;

async function authCall(action: string, body: object): Promise<string> {
  const res = await fetch(`${AUTH}:${action}?key=emulator`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true, ...body }),
  });
  const json = await res.json();
  if (!json.idToken) throw new Error(JSON.stringify(json));
  return json.idToken;
}
export const adminToken = () => authCall("signInWithPassword", { email: "admin@example.test", password: "emulator-only" });
export const anonymousToken = () => authCall("signUp", {});
export const strangerToken = () => authCall("signUp", { email: `x${crypto.randomUUID()}@example.test`, password: "password" });

interface Options {
  method?: string;
  token?: string;
  body?: unknown;
  cookie?: string;
  ip?: string;
}
function request(path: string, { method = "GET", token, body, cookie, ip }: Options) {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (cookie) headers.set("cookie", cookie);
  if (ip) headers.set("x-real-ip", ip);
  return new NextRequest(`http://localhost${path}`, { method, headers, body: method === "GET" || body === undefined ? undefined : JSON.stringify(body) });
}
const ctx = <P>(params: P) => ({ params: Promise.resolve(params) });

/** ຄືກັບທີ່ Next ສົ່ງໃຫ້ route ທີ່ບໍ່ມີ [param] */
const noParams = { params: Promise.resolve(undefined as never) };

/** ທຸກ endpoint ຂອງ admin, ໃຊ້ທັງໃນການທົດສອບສິດ ແລະ ເປັນ client */
export const adminEndpoints = {
  list: (o: Options) => eventsApi.GET(request("/", o), noParams),
  create: (o: Options) => eventsApi.POST(request("/", { ...o, method: "POST" }), noParams),
  uploadImage: (o: Options) => imagesApi.POST(request("/", { ...o, method: "POST" }), noParams),
  get: (o: Options, id: string) => eventApi.GET(request("/", o), ctx({ id })),
  patch: (o: Options, id: string) => eventApi.PATCH(request("/", { ...o, method: "PATCH" }), ctx({ id })),
  remove: (o: Options, id: string) => eventApi.DELETE(request("/", { ...o, method: "DELETE" }), ctx({ id })),
  status: (o: Options, id: string) => statusApi.POST(request("/", { ...o, method: "POST" }), ctx({ id })),
  screen: (o: Options, id: string) => screenApi.POST(request("/", { ...o, method: "POST" }), ctx({ id })),
  clear: (o: Options, id: string) => clearApi.POST(request("/", { ...o, method: "POST" }), ctx({ id })),
  recount: (o: Options, id: string) => recountApi.POST(request("/", { ...o, method: "POST" }), ctx({ id })),
  export: (o: Options, id: string, type = "results") => exportApi.GET(request(`/?type=${type}`, o), ctx({ id })),
  voters: (o: Options, id: string) => votersApi.GET(request("/", o), ctx({ id })),
  addVoters: (o: Options, id: string) => votersApi.POST(request("/", { ...o, method: "POST" }), ctx({ id })),
  removeVoter: (o: Options, id: string, voterId = "vx") =>
    voterApi.DELETE(request("/", { ...o, method: "DELETE" }), ctx({ id, voterId })),
};

export const getImage = (imageId: string) => imageApi.GET(request("/", {}), ctx({ imageId }));

export const voteApi = {
  get: (id: string, o: Options = {}) => vote.GET(request("/", o), ctx({ id })),
  enter: (id: string, code: string, ip = "10.0.0.1") =>
    session.POST(request("/", { method: "POST", body: { code }, ip }), ctx({ id })),
  submit: (id: string, body: unknown, o: Options) => ballot.POST(request("/", { ...o, method: "POST", body }), ctx({ id })),
};

export async function ok<T = unknown>(res: Response | Promise<Response>): Promise<T> {
  const r = await res;
  const json = await r.json();
  if (r.status !== 200) throw new Error(`${r.status} ${JSON.stringify(json)}`);
  return json as T;
}
export async function failure(res: Response | Promise<Response>): Promise<[number, string]> {
  const r = await res;
  return [r.status, (await r.json()).error?.code];
}

export const settings = (over: Partial<SettingsInput> = {}): SettingsInput => ({
  title: "ງານທົດສອບ",
  access: "list",
  useScore: true,
  useVote: true,
  maxPicks: 2,
  allowEdit: false,
  showResults: true,
  candidates: [{ name: "ກ" }, { name: "ຂ" }, { name: "ຄ" }],
  criteria: [
    { name: "ສຽງ", max: 10 },
    { name: "ທ່າທາງ", max: 50 },
  ],
  ...over,
});

export async function openEvent(token: string, over: Partial<SettingsInput> = {}, names = ["ສົມ"]) {
  const { id } = await ok<{ id: string }>(adminEndpoints.create({ token, body: settings(over) }));
  if (over.access !== "open") await ok(adminEndpoints.addVoters({ token, body: { names } }, id));
  await ok(adminEndpoints.status({ token, body: { status: "open" } }, id));
  const { event } = await ok<AdminEventDetail>(adminEndpoints.get({ token }, id));
  const { voters } = await ok<{ voters: VoterRow[] }>(adminEndpoints.voters({ token }, id));
  return { id, event, voters };
}

export async function login(id: string, code: string): Promise<string> {
  const res = await voteApi.enter(id, code);
  await ok(res.clone());
  return res.headers.get("set-cookie")!.split(";")[0];
}

export function makeBallot(event: AdminEventDetail["event"], score: (c: number, k: number) => number, picks: number[] = [0]) {
  return {
    scores: Object.fromEntries(
      event.candidates.map((c, ci) => [c.id, Object.fromEntries(event.criteria.map((k, ki) => [k.id, score(ci, ki)]))]),
    ),
    picks: picks.map((i) => event.candidates[i].id),
  };
}

const read = (path: string) => withDb(async (db) => (await db.ref(path).get()).val());
/** results ຕັດຄ່າ 0 ອອກ ເພາະ increment(-n) ປະ 0 ໄວ້ ແຕ່ tally ບໍ່ມີ */
function compact(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const entries = Object.entries(value)
    .map(([k, v]) => [k, compact(v)] as const)
    .filter(([, v]) => v !== 0 && v !== undefined);
  return entries.length ? Object.fromEntries(entries) : undefined;
}
/** ປຽບທຽບ results/counts ທີ່ເກັບໄວ້ ກັບການຄິດຄືນຈາກ ballots */
export async function audit(id: string) {
  const [ballots, results, counts] = await Promise.all([read(`ballots/${id}`), read(`results/${id}`), read(`counts/${id}`)]);
  const all = (ballots ?? {}) as Record<string, Ballot>;
  return {
    stored: { results: compact(results), ballots: counts?.ballots ?? 0 },
    expected: { results: compact(tally(all)), ballots: Object.keys(all).length },
  };
}
export { read };
