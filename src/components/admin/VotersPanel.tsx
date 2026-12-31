"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Button, Card, ConfirmDialog, Field, inputClass, Notice, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/client/api";
import type { Counts, VoterRow } from "@/lib/types";
import { LIST_ACCEPT, readListFile } from "@/lib/client/listFile";
import { useAdmin } from "./AdminGate";
import { FileButton } from "./FileButton";

interface PrintCard {
  id: string;
  name: string;
  code: string;
  qr: string;
}

export function VotersPanel({
  eventId,
  title,
  counts,
  onChange,
}: {
  eventId: string;
  title: string;
  counts: Counts;
  onChange: () => Promise<void>;
}) {
  const { call } = useAdmin();
  const [voters, setVoters] = useState<VoterRow[] | null>(null);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [removing, setRemoving] = useState<VoterRow | null>(null);
  const [cards, setCards] = useState<PrintCard[]>([]);
  const base = `/api/admin/events/${eventId}/voters`;

  async function load() {
    try {
      setVoters((await call<{ voters: VoterRow[] }>(base)).voters);
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    }
  }
  // ໜ້າຫຼັກ poll ທຸກ 5 ວິນາທີຢູ່ແລ້ວ: ດຶງລາຍຊື່ໃໝ່ສະເພາະເມື່ອຈຳນວນປ່ຽນ
  useEffect(() => {
    let live = true;
    call<{ voters: VoterRow[] }>(base).then(
      (r) => live && setVoters(r.voters),
      (e) => live && setMessage({ tone: "error", text: errorMessage(e) }),
    );
    return () => {
      live = false;
    };
  }, [call, base, counts.ballots, counts.voters]);

  const names = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const link = (code: string) => `${window.location.origin}/vote/${eventId}#c=${code}`;
  const shown = voters?.filter((v) => `${v.name} ${v.code}`.toLowerCase().includes(filter.trim().toLowerCase()));

  async function loadFile(file: File) {
    setMessage(null);
    try {
      const rows = await readListFile(file);
      setText((now) => [now.trim(), ...rows.map((r) => r.name.replace(/\s+/g, " "))].filter(Boolean).join("\n"));
      setMessage({ tone: "success", text: `ອ່ານໄດ້ ${rows.length} ຊື່. ກວດຄືນ ແລ້ວກົດ “ເພີ່ມ”.` });
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    }
  }

  async function add() {
    setBusy("add");
    setMessage(null);
    try {
      await call(base, { method: "POST", body: { names } });
      setText("");
      setMessage({ tone: "success", text: `ເພີ່ມ ${names.length} ຄົນແລ້ວ` });
      await Promise.all([load(), onChange()]);
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText((voters ?? []).map((v) => `${v.name}\t${v.code}\t${link(v.code)}`).join("\n"));
      setMessage({ tone: "success", text: "ສຳເນົາແລ້ວ: ຊື່, ລະຫັດ, ລິ້ງ (ວາງໃສ່ Excel ໄດ້)" });
    } catch {
      setMessage({ tone: "error", text: "browser ບໍ່ອະນຸຍາດໃຫ້ສຳເນົາ" });
    }
  }

  async function print() {
    setBusy("print");
    try {
      const next = await Promise.all(
        (voters ?? []).map(async (v) => ({
          id: v.id,
          name: v.name,
          code: v.code,
          qr: await QRCode.toDataURL(link(v.code), { margin: 1, width: 300 }),
        })),
      );
      flushSync(() => setCards(next));
      await Promise.all([...document.querySelectorAll<HTMLImageElement>(".print-card img")].map((img) => img.decode().catch(() => {})));
      document.body.classList.add("printing-cards");
      window.addEventListener(
        "afterprint",
        () => {
          document.body.classList.remove("printing-cards");
          setCards([]);
        },
        { once: true },
      );
      window.print();
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <Card className="space-y-3">
        <Field label="ເພີ່ມລາຍຊື່" hint="1 ຄົນຕໍ່ແຖວ ຫຼື upload ໄຟລ໌ (ຖັນທີ 1 = ຊື່). ລະບົບຈະສ້າງລະຫັດໃຫ້ແຕ່ລະຄົນ.">
          <textarea className={`${inputClass} min-h-32`} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button onClick={add} busy={busy === "add"} disabled={names.length === 0}>
            ເພີ່ມ {names.length > 0 && `${names.length} ຄົນ`}
          </Button>
          <FileButton accept={LIST_ACCEPT} onFile={loadFile}>
            Upload ລາຍຊື່ (Excel / CSV)
          </FileButton>
        </div>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={copy} disabled={!voters?.length}>
            ສຳເນົາລາຍຊື່
          </Button>
          <Button variant="outline" onClick={print} disabled={!voters?.length} busy={busy === "print"}>
            ພິມບັດ QR
          </Button>
          <input
            aria-label="ຄົ້ນຫາ"
            placeholder="ຄົ້ນຫາຊື່ ຫຼື ລະຫັດ"
            className={`${inputClass} flex-1 basis-48`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        {!voters && <Spinner />}
        {voters?.length === 0 && <p className="text-muted">ຍັງບໍ່ມີລາຍຊື່. ຕ້ອງມີຢ່າງໜ້ອຍ 1 ຄົນຈຶ່ງເປີດງານໄດ້.</p>}
        <ul className="divide-y divide-line">
          {shown?.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="min-w-0 flex-1 basis-40 font-semibold">{v.name}</span>
              <code className="text-lg tracking-wider select-all">{v.code}</code>
              <span className={`w-24 text-sm ${v.voted ? "font-semibold text-green-700" : "text-muted"}`}>
                {v.voted ? "✓ ໃຫ້ແລ້ວ" : "ຍັງບໍ່ໃຫ້"}
              </span>
              <Button variant="danger" onClick={() => setRemoving(v)}>
                ລຶບ
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      {removing && (
        <ConfirmDialog
          title={`ລຶບ “${removing.name}” ບໍ?`}
          confirmLabel="ລຶບ"
          danger
          busy={busy === "remove"}
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            setBusy("remove");
            setMessage(null);
            try {
              await call(`${base}/${removing.id}`, { method: "DELETE" });
              await Promise.all([load(), onChange()]);
            } catch (e) {
              setMessage({ tone: "error", text: errorMessage(e) });
            } finally {
              setBusy("");
              setRemoving(null);
            }
          }}
        >
          ລະຫັດຈະໃຊ້ບໍ່ໄດ້ອີກ{removing.voted && " ແລະ ຄະແນນທີ່ຄົນນີ້ໃຫ້ໄວ້ຈະຖືກຫັກອອກ"}.
        </ConfirmDialog>
      )}

      {cards.length > 0 &&
        createPortal(
          <div className="print-root">
            {cards.map((c) => (
              <div key={c.id} className="print-card">
                <div className="text-xs">{title}</div>
                <div className="font-bold">{c.name}</div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.qr} alt="" className="mx-auto w-36" />
                <div className="font-mono text-lg tracking-widest">{c.code}</div>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
