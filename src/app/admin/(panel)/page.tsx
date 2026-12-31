"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAdmin } from "@/components/admin/AdminGate";
import { EventForm } from "@/components/admin/EventForm";
import { StatusBadge } from "@/components/StatusBadge";
import { Button, buttonClass, Card, ConfirmDialog, Loading, Notice } from "@/components/ui";
import { errorMessage } from "@/lib/client/api";
import { usePoll } from "@/lib/client/usePoll";
import type { AdminEventSummary } from "@/lib/types";

export default function EventsPage() {
  const { call } = useAdmin();
  const router = useRouter();
  const [events, setEvents] = useState<AdminEventSummary[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminEventSummary | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setEvents((await call<{ events: AdminEventSummary[] }>("/api/admin/events")).events);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  usePoll(load, 5000);

  if (creating) {
    return (
      <Card>
        <h1 className="mb-4 text-2xl font-bold text-brand">ສ້າງງານໃໝ່</h1>
        <EventForm
          submitLabel="ສ້າງງານ"
          onCancel={() => setCreating(false)}
          onSubmit={async (body) => {
            const { id } = await call<{ id: string }>("/api/admin/events", { method: "POST", body });
            router.push(`/admin/events/${id}`);
          }}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">ລາຍການງານ</h1>
        <Button variant="gold" onClick={() => setCreating(true)}>
          + ສ້າງງານ
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {!events && !error && <Loading />}
      {events?.length === 0 && (
        <Card className="text-center">
          <p className="text-lg font-semibold">ຍັງບໍ່ມີງານ</p>
          <p className="text-muted">ກົດ “ສ້າງງານ” ເພື່ອເລີ່ມຕົ້ນ</p>
        </Card>
      )}
      <ul className="space-y-3">
        {events?.map((e) => (
          <li key={e.id}>
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-60">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/events/${e.id}`} className="text-lg font-bold text-brand hover:underline">
                    {e.title}
                  </Link>
                  <StatusBadge status={e.status} />
                </div>
                <p className="text-sm text-muted">
                  ຜູ້ເຂົ້າແຂ່ງ {e.candidates} · ໃຫ້ແລ້ວ {e.counts.ballots}
                  {e.access === "list" ? ` / ${e.counts.voters} ຄົນ` : " ຄົນ"}
                </p>
              </div>
              <div className="flex gap-2">
                <Link href={`/admin/events/${e.id}`} className={buttonClass("primary")}>
                  ຈັດການ
                </Link>
                <Button variant="danger" onClick={() => setDeleting(e)}>
                  ລຶບ
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDialog
          title="ລຶບງານນີ້ບໍ?"
          confirmLabel="ລຶບຖາວອນ"
          danger
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            setBusy(true);
            try {
              await call(`/api/admin/events/${deleting.id}`, { method: "DELETE" });
              await load();
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
              setDeleting(null);
            }
          }}
        >
          “{deleting.title}” ພ້ອມລາຍຊື່ ແລະ ຄະແນນທັງໝົດຈະຖືກລຶບ. ກູ້ຄືນບໍ່ໄດ້.
        </ConfirmDialog>
      )}
    </div>
  );
}
