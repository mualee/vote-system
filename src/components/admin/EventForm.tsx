"use client";
import { useState, type ReactNode } from "react";
import { Button, Field, inputClass, Notice, Toggle } from "@/components/ui";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { errorMessage } from "@/lib/client/api";
import { shrinkImage } from "@/lib/client/image";
import { LIST_ACCEPT, readListFile } from "@/lib/client/listFile";
import { LIMITS, settingsSchema, type SettingsInput } from "@/lib/schema";
import type { EventAccess, EventSettings } from "@/lib/types";
import { useAdmin } from "./AdminGate";
import { FileButton } from "./FileButton";

interface Row {
  key: number;
  id?: string;
  name: string;
}
interface CandidateRow extends Row {
  detail: string;
  image: string;
}
interface CriterionRow extends Row {
  max: string;
}

let nextKey = 0;
const candidateRow = (c?: { id?: string; name: string; detail: string; image?: string }): CandidateRow => ({
  key: nextKey++,
  id: c?.id,
  name: c?.name ?? "",
  detail: c?.detail ?? "",
  image: c?.image ?? "",
});
const criterionRow = (k?: { id: string; name: string; max: number }): CriterionRow => ({
  key: nextKey++,
  id: k?.id,
  name: k?.name ?? "",
  max: String(k?.max ?? 10),
});

export function EventForm({
  initial,
  lockedReason,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: EventSettings;
  /** ຖ້າມີ: ປ່ຽນໄດ້ສະເພາະຊື່, allowEdit ແລະ showResults */
  lockedReason?: string;
  submitLabel: string;
  onSubmit: (settings: SettingsInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const { call } = useAdmin();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [access, setAccess] = useState<EventAccess>(initial?.access ?? "list");
  const [useScore, setUseScore] = useState(initial?.useScore ?? true);
  const [useVote, setUseVote] = useState(initial?.useVote ?? false);
  const [voteTitle, setVoteTitle] = useState(initial?.voteTitle ?? "");
  const [maxPicks, setMaxPicks] = useState(String(initial?.maxPicks ?? 1));
  const [allowEdit, setAllowEdit] = useState(initial?.allowEdit ?? false);
  const [showResults, setShowResults] = useState(initial?.showResults ?? true);
  const [candidates, setCandidates] = useState<CandidateRow[]>(() =>
    initial?.candidates.length ? initial.candidates.map(candidateRow) : [candidateRow(), candidateRow()],
  );
  const [criteria, setCriteria] = useState<CriterionRow[]>(() =>
    initial?.criteria.length ? initial.criteria.map(criterionRow) : [criterionRow()],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listNote, setListNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const locked = Boolean(lockedReason);

  async function importList(file: File) {
    setListNote(null);
    try {
      const rows = await readListFile(file);
      const kept = candidates.filter((c) => !isBlank(c));
      const room = LIMITS.candidates - kept.length;
      if (rows.length > room) throw new Error(`ໃນໄຟລ໌ມີ ${rows.length} ຄົນ ແຕ່ເພີ່ມໄດ້ອີກພຽງ ${room} (ສູງສຸດ ${LIMITS.candidates})`);
      const added = rows.map((r) => candidateRow({ name: r.name.slice(0, LIMITS.name), detail: r.detail.slice(0, LIMITS.detail) }));
      setCandidates((now) => [...now.filter((c) => !isBlank(c)), ...added]);
      setListNote({ tone: "success", text: `ເພີ່ມ ${rows.length} ຄົນຈາກໄຟລ໌ແລ້ວ. ກວດຄືນ ແລ້ວກົດ “${submitLabel}”.` });
    } catch (e) {
      setListNote({ tone: "error", text: (e as Error).message });
    }
  }

  async function uploadPhoto(key: number, file: File) {
    setListNote(null);
    try {
      const data = await shrinkImage(file);
      const { id } = await call<{ id: string }>("/api/admin/images", { method: "POST", body: { data } });
      setCandidates((now) => edit(now, key, { image: id }));
    } catch (e) {
      setListNote({ tone: "error", text: (e as Error).message });
    }
  }

  async function submit() {
    setError("");
    const input: SettingsInput = {
      title,
      access,
      useScore,
      useVote,
      voteTitle,
      maxPicks: useVote ? Number(maxPicks || NaN) : (initial?.maxPicks ?? 1),
      allowEdit,
      showResults,
      // ແຖວໃໝ່ທີ່ປະວ່າງໄວ້ທັງໝົດບໍ່ນັບ
      candidates: candidates.filter((c) => !isBlank(c)).map(({ id, name, detail, image }) => ({ id, name, detail, image })),
      criteria: criteria.filter((k) => k.id || k.name.trim()).map(({ id, name, max }) => ({ id, name, max: Number(max || NaN) })),
    };
    if (!useScore && !useVote) return setError("ຕ້ອງເລືອກຢ່າງໜ້ອຍ 1 ຮູບແບບ: ໃຫ້ຄະແນນ ຫຼື ໂຫວດ");
    const parsed = settingsSchema.safeParse(input);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {lockedReason && <Notice>{lockedReason}</Notice>}

      <Field label="ຊື່ງານ">
        <input className={inputClass} value={title} maxLength={LIMITS.title} required onChange={(e) => setTitle(e.target.value)} />
      </Field>

      <Section title="ໃຜໃຫ້ຄະແນນໄດ້">
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice
            name="access"
            checked={access === "list"}
            disabled={locked}
            onSelect={() => setAccess("list")}
            label="ສະເພາະຜູ້ມີລາຍຊື່"
            hint="ແຕ່ລະຄົນມີລະຫັດຂອງຕົນເອງ, 1 ຄັ້ງຕໍ່ຄົນ"
          />
          <Choice
            name="access"
            checked={access === "open"}
            disabled={locked}
            onSelect={() => setAccess("open")}
            label="ໃຜກໍໃຫ້ໄດ້"
            hint="ບໍ່ຕ້ອງມີລະຫັດ, 1 ຄັ້ງຕໍ່ browser"
          />
        </div>
        {access === "open" && (
          <Notice>
            <strong>ຄວນຮູ້:</strong> ຄົນທີ່ລ້າງຂໍ້ມູນ browser, ໃຊ້ໂໝດລັບ ຫຼື ໃຊ້ຫຼາຍເຄື່ອງ ສາມາດໂຫວດຊ້ຳໄດ້.
            ຖ້າຜົນສຳຄັນ ໃຫ້ໃຊ້ແບບມີລາຍຊື່. Firebase ຈຳກັດຜູ້ໃຊ້ໃໝ່ 100 ຄົນຕໍ່ຊົ່ວໂມງຕໍ່ Wi-Fi (ເບິ່ງ README ວິທີເພີ່ມ).
          </Notice>
        )}
      </Section>

      <Section title="ຮູບແບບ">
        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle checked={useScore} onChange={setUseScore} disabled={locked} label="ໃຫ້ຄະແນນ" hint="ໃຫ້ຄະແນນທຸກຄົນຕາມເກນ" />
          <Toggle checked={useVote} onChange={setUseVote} disabled={locked} label="ໂຫວດ" hint="ເລືອກຄົນທີ່ມັກ" />
        </div>
        {useVote && (
          <Field label="ຫົວຂໍ້ໂຫວດ (ໂຫວດຫຍັງ)" hint="ຜູ້ໂຫວດ ແລະ ຈໍສະແດງຈະເຫັນ. ແກ້ໄດ້ຕະຫຼອດ, ເຖິງວ່າງານເປີດແລ້ວ.">
            <input
              className={inputClass}
              value={voteTitle}
              maxLength={LIMITS.title}
              placeholder="ເຊັ່ນ: ຂວັນໃຈມະຫາຊົນ"
              onChange={(e) => setVoteTitle(e.target.value)}
            />
          </Field>
        )}
        {useVote && (
          <Field label="ໂຫວດໄດ້ສູງສຸດຈັກຄົນ (ຕໍ່ຜູ້ໂຫວດ 1 ຄົນ)">
            <input
              className={`${inputClass} max-w-32`}
              type="number"
              inputMode="numeric"
              min={1}
              max={LIMITS.candidates}
              value={maxPicks}
              disabled={locked}
              onChange={(e) => setMaxPicks(e.target.value)}
            />
          </Field>
        )}
      </Section>

      <Section title="ຜູ້ເຂົ້າແຂ່ງ">
        <ol className="space-y-3">
          {candidates.map((c, i) => (
            <li key={c.key} className="flex items-start gap-2">
              <span className="w-7 shrink-0 pt-2 text-right text-muted">{i + 1}.</span>
              <div className="w-20 shrink-0 space-y-1 text-center">
                <CandidatePhoto image={c.image} name={c.name} className="size-20 border border-line" />
                <FileButton
                  accept="image/jpeg,image/png,image/webp"
                  label={`${c.image ? "ປ່ຽນ" : "ເພີ່ມ"}ຮູບຜູ້ເຂົ້າແຂ່ງ ${i + 1}`}
                  className="w-full px-1! text-sm"
                  onFile={(file) => uploadPhoto(c.key, file)}
                >
                  {c.image ? "ປ່ຽນຮູບ" : "+ ຮູບ"}
                </FileButton>
                {c.image && (
                  <button
                    type="button"
                    aria-label={`ລຶບຮູບຜູ້ເຂົ້າແຂ່ງ ${i + 1}`}
                    className="min-h-11 w-full text-sm text-red-700 underline"
                    onClick={() => setCandidates(edit(candidates, c.key, { image: "" }))}
                  >
                    ລຶບຮູບ
                  </button>
                )}
              </div>
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                <input
                  aria-label={`ຊື່ຜູ້ເຂົ້າແຂ່ງ ${i + 1}`}
                  placeholder="ຊື່"
                  className={inputClass}
                  maxLength={LIMITS.name}
                  value={c.name}
                  onChange={(e) => setCandidates(edit(candidates, c.key, { name: e.target.value }))}
                />
                <input
                  aria-label={`ລາຍລະອຽດຜູ້ເຂົ້າແຂ່ງ ${i + 1}`}
                  placeholder="ລາຍລະອຽດ (ບໍ່ບັງຄັບ)"
                  className={inputClass}
                  maxLength={LIMITS.detail}
                  value={c.detail}
                  onChange={(e) => setCandidates(edit(candidates, c.key, { detail: e.target.value }))}
                />
              </div>
              {!locked && (
                <RemoveButton label={`ລຶບຜູ້ເຂົ້າແຂ່ງ ${i + 1}`} onClick={() => setCandidates(candidates.filter((x) => x.key !== c.key))} />
              )}
            </li>
          ))}
        </ol>
        {!locked && candidates.length < LIMITS.candidates && (
          <>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setCandidates([...candidates, candidateRow()])}>
                + ເພີ່ມຜູ້ເຂົ້າແຂ່ງ
              </Button>
              <FileButton accept={LIST_ACCEPT} onFile={importList}>
                Upload ລາຍຊື່ (Excel / CSV)
              </FileButton>
            </div>
            <p className="text-sm text-muted">ໄຟລ໌: ຖັນທີ 1 = ຊື່, ຖັນທີ 2 = ລາຍລະອຽດ (ບໍ່ບັງຄັບ). ລາຍຊື່ຈະຕໍ່ທ້າຍຄົນທີ່ມີຢູ່.</p>
          </>
        )}
        {listNote && <Notice tone={listNote.tone}>{listNote.text}</Notice>}
      </Section>

      {useScore && (
        <Section title="ເກນຄະແນນ">
          <ol className="space-y-3">
            {criteria.map((k, i) => (
              <li key={k.key} className="flex items-start gap-2">
                <span className="w-7 shrink-0 pt-2 text-right text-muted">{i + 1}.</span>
                <input
                  aria-label={`ຊື່ເກນ ${i + 1}`}
                  placeholder="ຊື່ເກນ"
                  className={`${inputClass} min-w-0 flex-1`}
                  maxLength={LIMITS.name}
                  value={k.name}
                  onChange={(e) => setCriteria(edit(criteria, k.key, { name: e.target.value }))}
                />
                <label className="flex items-center gap-2">
                  <span className="text-sm text-muted">ເຕັມ</span>
                  <input
                    aria-label={`ຄະແນນເຕັມຂອງເກນ ${i + 1}`}
                    className={`${inputClass} w-24!`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={LIMITS.maxScore}
                    value={k.max}
                    disabled={locked}
                    onChange={(e) => setCriteria(edit(criteria, k.key, { max: e.target.value }))}
                  />
                </label>
                {!locked && (
                  <RemoveButton label={`ລຶບເກນ ${i + 1}`} onClick={() => setCriteria(criteria.filter((x) => x.key !== k.key))} />
                )}
              </li>
            ))}
          </ol>
          {!locked && criteria.length < LIMITS.criteria && (
            <Button variant="outline" onClick={() => setCriteria([...criteria, criterionRow()])}>
              + ເພີ່ມເກນ
            </Button>
          )}
        </Section>
      )}

      <Section title="ຕົວເລືອກ">
        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle checked={allowEdit} onChange={setAllowEdit} label="ແກ້ໄຂຫຼັງສົ່ງໄດ້" hint="ຜູ້ໃຫ້ຄະແນນປ່ຽນໃຈໄດ້ຈົນກວ່າຈະປິດງານ" />
          <Toggle checked={showResults} onChange={setShowResults} label="ສະແດງຄະແນນ" hint="ຖ້າປິດ, ໜ້າ live ຈະຂຶ້ນ “ລໍຖ້າປະກາດຜົນ”" />
        </div>
      </Section>

      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={busy}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            ຍົກເລີກ
          </Button>
        )}
      </div>
    </form>
  );
}

/** ແຖວໃໝ່ທີ່ຍັງບໍ່ໄດ້ພິມຫຍັງ */
function isBlank(c: CandidateRow): boolean {
  return !c.id && !c.name.trim() && !c.detail.trim() && !c.image;
}

function edit<T extends Row>(rows: T[], key: number, change: Partial<T>): T[] {
  return rows.map((r) => (r.key === key ? { ...r, ...change } : r));
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-lg font-bold text-brand">{title}</legend>
      {children}
    </fieldset>
  );
}

function Choice({
  name,
  checked,
  disabled,
  onSelect,
  label,
  hint,
}: {
  name: string;
  checked: boolean;
  disabled: boolean;
  onSelect: () => void;
  label: string;
  hint: string;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-xl border p-3 ${checked ? "border-brand bg-brand-soft" : "border-line"} ${disabled ? "opacity-60" : "cursor-pointer"}`}
    >
      <input type="radio" name={name} className="mt-1 size-5 shrink-0 accent-brand" checked={checked} disabled={disabled} onChange={onSelect} />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
    </label>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 shrink-0 items-center justify-center rounded-xl text-2xl text-red-700 hover:bg-red-50"
    >
      ×
    </button>
  );
}
