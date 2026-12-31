"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QrCode } from "@/components/QrCode";
import { StatusBadge } from "@/components/StatusBadge";
import { Button, buttonClass, Card, ConfirmDialog, Loading, Notice, Toggle } from "@/components/ui";
import { errorMessage, RequestError } from "@/lib/client/api";
import { usePoll } from "@/lib/client/usePoll";
import { currentScreen, screensOf, voteHeading } from "@/lib/event";
import { scoreBoard, voteBoard } from "@/lib/scoring";
import type { AdminEventDetail, Screen } from "@/lib/types";
import { useAdmin } from "./AdminGate";
import { EventForm } from "./EventForm";
import { ResultsTable } from "./ResultsTable";
import { VotersPanel } from "./VotersPanel";

type Tab = "overview" | "voters" | "settings";
type Confirm = "close" | "clear" | "delete";

const SCREEN_LABELS: Record<Screen, string> = { all: "ທຸກຢ່າງ", vote: "ໂຫວດ", score: "ຄະແນນ", qr: "QR" };

export function EventManager({ id }: { id: string }) {
  const { call, download } = useAdmin();
  const router = useRouter();
  const [data, setData] = useState<AdminEventDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const base = `/api/admin/events/${id}`;

  async function load() {
    try {
      setData(await call<AdminEventDetail>(base));
      setLoadError("");
    } catch (e) {
      if (e instanceof RequestError && e.code === "not_found") setMissing(true);
      else setLoadError(errorMessage(e));
    }
  }
  usePoll(load, 5000, !missing);

  async function act(name: string, run: () => Promise<unknown>, done?: string) {
    setBusy(name);
    setMessage(null);
    try {
      await run();
      if (done) setMessage({ tone: "success", text: done });
      await load();
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
      setConfirm(null);
    }
  }

  if (missing) {
    return (
      <Card className="text-center">
        <p className="text-lg font-semibold">ບໍ່ພົບງານນີ້</p>
        <Link href="/admin" className={buttonClass("primary", "mt-4")}>
          ກັບໄປລາຍການງານ
        </Link>
      </Card>
    );
  }
  if (!data) return loadError ? <Notice tone="error">{loadError}</Notice> : <Loading />;

  const { event, counts, results, hasBallots } = data;
  const voteUrl = `${window.location.origin}/vote/${id}`;
  const tabs: [Tab, string][] = [
    ["overview", "ຄະແນນ ແລະ QR"],
    ...(event.access === "list" ? [["voters", `ລາຍຊື່ (${counts.voters})`] as [Tab, string]] : []),
    ["settings", "ຕັ້ງຄ່າ"],
  ];
  const activeTab = tab === "voters" && event.access !== "list" ? "overview" : tab;
  const lockedReason = hasBallots
    ? "ມີຄົນໃຫ້ຄະແນນແລ້ວ: ແກ້ໄດ້ສະເພາະຊື່, ລາຍລະອຽດ ແລະ ຕົວເລືອກ. ຢາກປ່ຽນສ່ວນອື່ນ ໃຫ້ປິດງານ ແລ້ວລ້າງຄະແນນກ່ອນ."
    : event.status === "open"
      ? "ງານເປີດຢູ່: ແກ້ໄດ້ສະເພາະຊື່, ລາຍລະອຽດ ແລະ ຕົວເລືອກ. ຢາກປ່ຽນສ່ວນອື່ນ ໃຫ້ປິດງານກ່ອນ."
      : undefined;

  return (
    <div className="space-y-4">
      <Link href="/admin" className="inline-flex min-h-11 items-center text-white underline">
        ← ລາຍການງານ
      </Link>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-brand">{event.title}</h1>
          <StatusBadge status={event.status} />
        </div>
        <div className="flex flex-wrap gap-3">
          {event.status === "open" ? (
            <Button onClick={() => setConfirm("close")}>ປິດງານ</Button>
          ) : (
            <Button
              busy={busy === "open"}
              onClick={() => act("open", () => call(`${base}/status`, { method: "POST", body: { status: "open" } }), "ເປີດງານແລ້ວ")}
            >
              {event.status === "draft" ? "ເປີດງານ" : "ເປີດງານຄືນ"}
            </Button>
          )}
          <a href={`/vote/${id}`} target="_blank" className={buttonClass("outline")}>
            ໜ້າໃຫ້ຄະແນນ ↗
          </a>
        </div>
        <section aria-label="ຄຸມຈໍສະແດງຜົນ" className="space-y-3 rounded-xl border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-brand">ຄຸມຈໍສະແດງຜົນ</h2>
              <p className="text-sm text-muted">
                {event.status === "draft" ? "ຈໍຈະສະແດງເມື່ອເປີດງານ" : "ເປີດຈໍສະແດງຄັ້ງດຽວ ແລ້ວກົດປຸ່ມລຸ່ມນີ້ ຈໍຈະປ່ຽນຕາມເອງ"}
              </p>
            </div>
            {/* target ມີຊື່: ກົດຊ້ຳຈະໃຊ້ໜ້າຕ່າງເກົ່າ ບໍ່ເປີດໃໝ່ */}
            <a href={`/live/${id}`} target={`live-${id}`} className={buttonClass("outline")}>
              ເປີດຈໍສະແດງ ↗
            </a>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {screensOf(event).map((screen) => {
              const active = currentScreen(event) === screen;
              return (
                <Button
                  key={screen}
                  variant={active ? "gold" : "outline"}
                  aria-pressed={active}
                  busy={busy === `screen-${screen}`}
                  disabled={busy.startsWith("screen-")}
                  onClick={() => act(`screen-${screen}`, () => call(`${base}/screen`, { method: "POST", body: { screen } }))}
                >
                  {SCREEN_LABELS[screen]}
                </Button>
              );
            })}
          </div>
        </section>
        <Toggle
          checked={event.showResults}
          disabled={busy === "show"}
          onChange={(showResults) => act("show", () => call(base, { method: "PATCH", body: { showResults } }))}
          label="ສະແດງຄະແນນໃນໜ້າເວລາຈິງ"
          hint={event.showResults ? "ທຸກຄົນເຫັນຄະແນນ" : "ຜູ້ຊົມເຫັນ “ລໍຖ້າປະກາດຜົນ”"}
        />
      </Card>

      {loadError && <Notice tone="error">{loadError}</Notice>}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-xl px-4 py-2 font-semibold ${activeTab === key ? "bg-gold text-ink" : "bg-brand-dark text-white hover:bg-brand-deep"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <>
          <Card className="space-y-6">
            <p className="text-lg">
              ໃຫ້ແລ້ວ <strong className="text-2xl text-brand">{counts.ballots}</strong>
              {event.access === "list" && ` / ${counts.voters}`} ຄົນ
            </p>
            {event.useScore && (
              <ResultsTable title="ຄະແນນ" rows={scoreBoard(event, results, counts.ballots)} event={event} results={results} ballots={counts.ballots} />
            )}
            {event.useVote && <ResultsTable title={voteHeading(event)} rows={voteBoard(event, results, counts.ballots)} />}
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" busy={busy === "csv"} onClick={() => act("csv", () => download(`${base}/export`, `${id}-results.csv`))}>
                Export ຜົນ (CSV)
              </Button>
              <Button
                variant="outline"
                busy={busy === "csv2"}
                onClick={() => act("csv2", () => download(`${base}/export?type=ballots`, `${id}-ballots.csv`))}
              >
                Export ລາຍຄົນ (CSV)
              </Button>
            </div>
          </Card>
          <Card className="flex flex-col items-center gap-3 text-center">
            <h2 className="text-lg font-bold text-brand">QR ໜ້າໃຫ້ຄະແນນ</h2>
            <QrCode value={voteUrl} className="size-64" />
            <p className="select-all">{voteUrl}</p>
          </Card>
        </>
      )}

      {activeTab === "voters" && <VotersPanel eventId={id} title={event.title} counts={counts} onChange={load} />}

      {activeTab === "settings" && (
        <>
          <Card>
            <EventForm
              // ໂຫຼດຟອມໃໝ່ເມື່ອການລັອກປ່ຽນ ແຕ່ບໍ່ລົບກວນການພິມຕອນ poll
              key={lockedReason ? "locked" : "free"}
              initial={event}
              lockedReason={lockedReason}
              submitLabel="ບັນທຶກ"
              onSubmit={async (body) => {
                await call(base, { method: "PATCH", body });
                await load();
                setMessage({ tone: "success", text: "ບັນທຶກແລ້ວ" });
                setTab("overview");
              }}
            />
          </Card>
          <Card className="space-y-3 border-2 border-red-700">
            <h2 className="text-lg font-bold text-red-700">ເຂດອັນຕະລາຍ</h2>
            {event.status === "open" && <p className="text-muted">ປິດງານກ່ອນ ຈຶ່ງນັບຄະແນນໃໝ່ ຫຼື ລ້າງຄະແນນໄດ້</p>}
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                disabled={event.status !== "closed"}
                busy={busy === "recount"}
                onClick={() => act("recount", () => call(`${base}/recount`, { method: "POST" }), "ນັບຄະແນນໃໝ່ແລ້ວ")}
              >
                ນັບຄະແນນໃໝ່
              </Button>
              <Button variant="danger" disabled={event.status === "open" || !hasBallots} onClick={() => setConfirm("clear")}>
                ລ້າງຄະແນນ
              </Button>
              <Button variant="danger" onClick={() => setConfirm("delete")}>
                ລຶບງານ
              </Button>
            </div>
          </Card>
        </>
      )}

      {confirm === "close" && (
        <ConfirmDialog
          title="ປິດງານບໍ?"
          confirmLabel="ປິດງານ"
          busy={busy === "close"}
          onCancel={() => setConfirm(null)}
          onConfirm={() => act("close", () => call(`${base}/status`, { method: "POST", body: { status: "closed" } }), "ປິດງານແລ້ວ")}
        >
          ຈະບໍ່ມີໃຜໃຫ້ຄະແນນໄດ້ອີກ. ທ່ານສາມາດເປີດຄືນໄດ້.
        </ConfirmDialog>
      )}
      {confirm === "clear" && (
        <ConfirmDialog
          title="ລ້າງຄະແນນທັງໝົດບໍ?"
          confirmLabel="ລ້າງຄະແນນ"
          danger
          busy={busy === "clear"}
          onCancel={() => setConfirm(null)}
          onConfirm={() => act("clear", () => call(`${base}/clear`, { method: "POST" }), "ລ້າງຄະແນນແລ້ວ")}
        >
          ຄະແນນຂອງ {counts.ballots} ຄົນຈະຫາຍໄປ, ກູ້ຄືນບໍ່ໄດ້. ລາຍຊື່ ແລະ ລະຫັດຍັງຢູ່ຄືເກົ່າ.
        </ConfirmDialog>
      )}
      {confirm === "delete" && (
        <ConfirmDialog
          title="ລຶບງານນີ້ບໍ?"
          confirmLabel="ລຶບຖາວອນ"
          danger
          busy={busy === "delete"}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            setBusy("delete");
            try {
              await call(base, { method: "DELETE" });
              router.replace("/admin");
            } catch (e) {
              setMessage({ tone: "error", text: errorMessage(e) });
              setBusy("");
              setConfirm(null);
            }
          }}
        >
          “{event.title}” ພ້ອມລາຍຊື່ ແລະ ຄະແນນທັງໝົດຈະຖືກລຶບ. ກູ້ຄືນບໍ່ໄດ້.
        </ConfirmDialog>
      )}
    </div>
  );
}
