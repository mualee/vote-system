"use client";
import { useState } from "react";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { Button, Card, ConfirmDialog, inputClass, Notice } from "@/components/ui";
import { errorMessage } from "@/lib/client/api";
import { cleanDigits, loadDraft, missingCells, parseScore, saveDraft, toBallot, type Draft } from "@/lib/client/draft";
import { voteHeading } from "@/lib/event";
import type { Criterion, EventSettings, VoteState } from "@/lib/types";

export type Ballot = ReturnType<typeof toBallot>;

export function BallotForm({
  eventId,
  event,
  me,
  online,
  onSubmit,
  onLeave,
  onCancel,
}: {
  eventId: string;
  event: EventSettings;
  me: NonNullable<VoteState["me"]>;
  online: boolean;
  onSubmit: (ballot: Ballot) => Promise<void>;
  onLeave?: () => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft(event, eventId, me.key));
  const [showMissing, setShowMissing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const missing = missingCells(event, draft);
  const missingSet = new Set(showMissing ? missing : []);

  function change(next: Draft) {
    setDraft(next);
    saveDraft(eventId, me.key, next);
  }
  function setScore(cid: string, kid: string, value: string) {
    change({ ...draft, scores: { ...draft.scores, [cid]: { ...draft.scores[cid], [kid]: value } } });
  }
  function togglePick(cid: string) {
    if (draft.picks.includes(cid)) change({ ...draft, picks: draft.picks.filter((p) => p !== cid) });
    else if (event.maxPicks === 1) change({ ...draft, picks: [cid] });
    else if (draft.picks.length < event.maxPicks) change({ ...draft, picks: [...draft.picks, cid] });
  }

  async function send() {
    setBusy(true);
    setError("");
    try {
      await onSubmit(toBallot(event, draft));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  function review() {
    if (missing.length) {
      setShowMissing(true);
      document.getElementById(`cell-${missing[0]}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (event.allowEdit) void send();
    else setConfirming(true);
  }

  return (
    <>
      <main className="mx-auto max-w-2xl space-y-4 p-4 pb-44">
        <header className="text-white">
          <h1 className="text-2xl font-bold">{event.title}</h1>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {me.name && <p>ຜູ້ໃຫ້ຄະແນນ: {me.name}</p>}
            {onLeave && (
              <button type="button" onClick={onLeave} className="min-h-11 underline">
                ບໍ່ແມ່ນທ່ານ?
              </button>
            )}
          </div>
        </header>

        {event.useScore &&
          event.candidates.map((c, i) => (
            <Card key={c.id} className="space-y-4">
              <CandidateTitle index={i} name={c.name} detail={c.detail} image={c.image} />
              {event.criteria.map((k) => (
                <ScoreCell
                  key={k.id}
                  id={`${c.id}-${k.id}`}
                  label={`${c.name}: ${k.name}`}
                  criterion={k}
                  value={draft.scores[c.id]?.[k.id] ?? ""}
                  missing={missingSet.has(`${c.id}-${k.id}`)}
                  onChange={(v) => setScore(c.id, k.id, v)}
                />
              ))}
            </Card>
          ))}

        {event.useVote && (
          <div
            id="cell-picks"
            className={`rounded-2xl bg-white p-4 shadow-lg sm:p-6 ${missingSet.has("picks") ? "ring-4 ring-gold" : ""}`}
          >
            <h2 className="text-xl font-bold text-brand">{voteHeading(event)}</h2>
            <p className="mb-3 text-muted">
              {event.maxPicks === 1 ? "ເລືອກ 1 ຄົນ" : `ເລືອກໄດ້ສູງສຸດ ${event.maxPicks} · ເລືອກແລ້ວ ${draft.picks.length}`}
            </p>
            <div className="space-y-2">
              {event.candidates.map((c, i) => {
                const picked = draft.picks.includes(c.id);
                const full = !picked && event.maxPicks > 1 && draft.picks.length >= event.maxPicks;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={picked}
                    disabled={full}
                    onClick={() => togglePick(c.id)}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 p-3 text-left disabled:opacity-50 ${picked ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
                  >
                    <span
                      aria-hidden
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-bold ${picked ? "border-gold bg-gold text-ink" : "border-line text-muted"}`}
                    >
                      {picked ? "✓" : i + 1}
                    </span>
                    <CandidatePhoto image={c.image} name="" className="size-14" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{c.name}</span>
                      {/* ຖ້າມີການໃຫ້ຄະແນນ ລາຍລະອຽດສະແດງຢູ່ຂ້າງເທິງແລ້ວ */}
                      {c.detail && !event.useScore && (
                        <span className={`block text-sm ${picked ? "text-white/85" : "text-muted"}`}>{c.detail}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t-4 border-gold bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl">
        <div className="mx-auto max-w-2xl space-y-2 p-3">
          {!online && <Notice tone="error">ເນັດຫຼຸດ. ຄະແນນທີ່ໃຫ້ໄວ້ຍັງຢູ່ໃນເຄື່ອງ, ສົ່ງໄດ້ເມື່ອເນັດກັບມາ.</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex items-center gap-3">
            <p aria-live="polite" className="flex-1 font-semibold">
              {missing.length ? (
                <>
                  ຍັງເຫຼືອ <span className="text-xl text-brand">{missing.length}</span> ຊ່ອງ
                </>
              ) : (
                <span className="text-green-700">ຄົບແລ້ວ ✓</span>
              )}
            </p>
            {onCancel && (
              <Button variant="outline" onClick={onCancel} disabled={busy}>
                ຍົກເລີກ
              </Button>
            )}
            <Button onClick={review} busy={busy && !confirming} disabled={!online} className="min-w-32">
              ສົ່ງຄະແນນ
            </Button>
          </div>
        </div>
      </div>

      {confirming && (
        <ConfirmDialog title="ສົ່ງຄະແນນບໍ?" confirmLabel="ສົ່ງ" busy={busy} onConfirm={send} onCancel={() => setConfirming(false)}>
          ສົ່ງແລ້ວແກ້ໄຂບໍ່ໄດ້. ກະລຸນາກວດໃຫ້ແນ່ໃຈກ່ອນ.
        </ConfirmDialog>
      )}
    </>
  );
}

function CandidateTitle({ index, name, detail, image }: { index: number; name: string; detail: string; image: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold font-bold">{index + 1}</span>
      <CandidatePhoto image={image} name={name} className="size-20" />
      <div className="min-w-0">
        <h2 className="text-xl font-bold text-brand">{name}</h2>
        {detail && <p className="whitespace-pre-line text-muted">{detail}</p>}
      </div>
    </div>
  );
}

function ScoreCell({
  id,
  label,
  criterion,
  value,
  missing,
  onChange,
}: {
  id: string;
  label: string;
  criterion: Criterion;
  value: string;
  missing: boolean;
  onChange: (value: string) => void;
}) {
  const { name, max } = criterion;
  const tooHigh = value !== "" && parseScore(value, max) === null;
  return (
    <div id={`cell-${id}`} className={`rounded-xl p-2 ${missing ? "bg-amber-50 ring-2 ring-gold-dark" : ""}`}>
      <div className="mb-2 flex justify-between gap-3">
        <span className="font-semibold">{name}</span>
        <span className="shrink-0 text-muted">ເຕັມ {max}</span>
      </div>
      {max <= 10 ? (
        <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-2">
          {Array.from({ length: max + 1 }, (_, n) => {
            const on = value === String(n);
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange(String(n))}
                className={`min-h-12 rounded-lg border-2 text-lg font-bold tabular-nums ${on ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
              >
                {n}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <input
            aria-label={label}
            aria-invalid={tooHigh}
            inputMode="numeric"
            autoComplete="off"
            placeholder={`0–${max}`}
            className={`${inputClass} text-xl! font-bold ${tooHigh ? "border-red-700!" : ""}`}
            value={value}
            onChange={(e) => onChange(cleanDigits(e.target.value))}
          />
          {tooHigh && <p className="mt-1 text-sm font-semibold text-red-700">ຄະແນນຕ້ອງບໍ່ເກີນ {max}</p>}
        </>
      )}
    </div>
  );
}
