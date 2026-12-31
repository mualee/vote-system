"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Button, buttonClass, Loading, MessagePage } from "@/components/ui";
import { api, errorMessage, RequestError } from "@/lib/client/api";
import { dropDraft } from "@/lib/client/draft";
import { authErrorMessage, voterToken } from "@/lib/client/firebase";
import { usePoll } from "@/lib/client/usePoll";
import type { VoteState } from "@/lib/types";
import { BallotForm, type Ballot } from "./BallotForm";
import { CodeForm } from "./CodeForm";

type View =
  | { kind: "loading" }
  | { kind: "error"; offline: boolean; message: string }
  | { kind: "missing" }
  | { kind: "ready"; state: VoteState; codeError?: string };

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/** ໝາຍເຫດ: ໜ້ານີ້ອ່ານ ແລະ ສົ່ງຜ່ານ API ເທົ່ານັ້ນ, ບໍ່ເປີດ RTDB connection */
export function VoteApp({ id }: { id: string }) {
  const base = `/api/vote/${id}`;
  const [view, setView] = useState<View>({ kind: "loading" });
  const [editing, setEditing] = useState(false);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  const fetchState = useCallback(async (): Promise<VoteState> => {
    const first = await api<VoteState>(base);
    if (first.status !== "open" || first.event?.access !== "open") return first;
    let token: string;
    try {
      token = await voterToken();
    } catch (e) {
      throw new RequestError("auth", authErrorMessage(e));
    }
    return api<VoteState>(base, { token });
  }, [base]);

  const load = useCallback(
    async (code?: string): Promise<View> => {
      try {
        let codeError: string | undefined;
        if (code) {
          try {
            await api(`${base}/session`, { method: "POST", body: { code } });
          } catch (e) {
            if (!(e instanceof RequestError) || !["wrong_code", "rate_limited", "not_open", "no_code_needed"].includes(e.code)) throw e;
            if (e.code === "wrong_code" || e.code === "rate_limited") codeError = e.message;
          }
        }
        const state = await fetchState();
        // ລິ້ງຜິດ: ຢ່າສືບຕໍ່ດ້ວຍ session ຂອງຄົນອື່ນທີ່ຄ້າງຢູ່ໃນເຄື່ອງ
        return { kind: "ready", state: codeError ? { ...state, me: null } : state, codeError };
      } catch (e) {
        if (e instanceof RequestError && e.code === "not_found") return { kind: "missing" };
        return { kind: "error", offline: e instanceof RequestError && e.code === "network", message: errorMessage(e) };
      }
    },
    [base, fetchState],
  );

  useEffect(() => {
    let live = true;
    const start = () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("c") ?? undefined;
      void load(code).then((next) => {
        if (!live) return;
        // ເອົາລະຫັດອອກຈາກ address bar ຫຼັງໃຊ້ແລ້ວ; ຖ້າຍັງບໍ່ເປີດ ຫຼື ເນັດຫຼຸດ ໃຫ້ຮັກສາໄວ້ລອງໃໝ່
        if (code && next.kind === "ready" && next.state.status !== "draft") {
          history.replaceState(null, "", window.location.pathname);
        }
        setView(next);
      });
    };
    start();
    window.addEventListener("hashchange", start);
    return () => {
      live = false;
      window.removeEventListener("hashchange", start);
    };
  }, [load]);

  const retry = () => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get("c") ?? undefined;
    return load(code).then(setView);
  };

  const waiting = view.kind === "ready" && view.state.status === "draft";
  usePoll(retry, 15_000, waiting);

  if (view.kind === "loading") return <Loading />;
  if (view.kind === "missing") return <MessagePage title="ບໍ່ພົບງານນີ້">ກະລຸນາກວດລິ້ງຄືນ ຫຼື ສະແກນ QR ໃໝ່</MessagePage>;
  if (view.kind === "error") {
    return (
      <MessagePage title={view.offline ? "ເນັດຫຼຸດ" : "ເປີດບໍ່ໄດ້"} action={<RetryButton onRetry={retry} />}>
        {view.message}
      </MessagePage>
    );
  }

  const { status, event, me } = view.state;
  if (status === "draft" || !event) {
    return (
      <MessagePage title="ງານຍັງບໍ່ເປີດ" action={<RetryButton onRetry={retry} label="ກວດຄືນ" />}>
        ກະລຸນາລໍຖ້າ. ໜ້ານີ້ຈະເປີດເອງເມື່ອເລີ່ມໃຫ້ຄະແນນ.
      </MessagePage>
    );
  }
  const liveLink = event.showResults && (
    <a href={`/live/${id}?view=all`} className={buttonClass("gold")}>
      ເບິ່ງຄະແນນ
    </a>
  );
  if (status === "closed") {
    return (
      <MessagePage title="ປິດໃຫ້ຄະແນນແລ້ວ" action={liveLink}>
        <p className="font-semibold text-ink">{event.title}</p>
        <p>{me?.submitted ? "ໄດ້ຮັບຄະແນນຂອງທ່ານແລ້ວ. ຂອບໃຈ!" : "ຂອບໃຈທີ່ໃຫ້ຄວາມສົນໃຈ."}</p>
      </MessagePage>
    );
  }

  const leave = async () => {
    try {
      await api(`${base}/session`, { method: "DELETE" });
    } catch {
      return; // ເນັດຫຼຸດ: ຍັງຢູ່ຄືເກົ່າ
    }
    setEditing(false);
    setView(await load());
  };

  if (!me) {
    if (event.access === "open") {
      return (
        <MessagePage title="ຢືນຢັນຕົວຕົນບໍ່ໄດ້" action={<RetryButton onRetry={retry} />}>
          ກະລຸນາລອງໃໝ່
        </MessagePage>
      );
    }
    return (
      <CodeForm
        title={event.title}
        initialError={view.codeError}
        onSubmit={async (code) => {
          await api(`${base}/session`, { method: "POST", body: { code } });
          setView(await load());
        }}
      />
    );
  }

  if (me.submitted && !editing) {
    return (
      <MessagePage
        title="ສົ່ງແລ້ວ ✓"
        action={
          <>
            {event.allowEdit && <Button onClick={() => setEditing(true)}>ແກ້ໄຂຄະແນນ</Button>}
            {liveLink}
            {event.access === "list" && (
              <Button variant="outline" onClick={leave}>
                ປ່ຽນຜູ້ໃຫ້ຄະແນນ
              </Button>
            )}
          </>
        }
      >
        <p className="font-semibold text-ink">{event.title}</p>
        <p>ຂອບໃຈ{me.name && ` ${me.name}`}! ບັນທຶກຄະແນນຂອງທ່ານແລ້ວ.</p>
      </MessagePage>
    );
  }

  async function submit(ballot: Ballot) {
    const token = event?.access === "open" ? await voterToken().catch(() => null) : null;
    if (event?.access === "open" && !token) throw new RequestError("network", "ເຊື່ອມຕໍ່ບໍ່ໄດ້, ກະລຸນາລອງໃໝ່");
    try {
      await api(`${base}/ballot`, { method: "POST", body: ballot, token });
    } catch (e) {
      // ສະຖານະປ່ຽນໄປແລ້ວ: ໂຫຼດໃໝ່ເພື່ອສະແດງໜ້າທີ່ຖືກຕ້ອງ
      if (e instanceof RequestError && ["already_submitted", "closed", "not_open", "not_listed", "unauthenticated", "not_found"].includes(e.code)) {
        setEditing(false);
        setView(await load());
        return;
      }
      throw e;
    }
    if (me && !event?.allowEdit) dropDraft(id, me.key);
    setEditing(false);
    setView((v) =>
      v.kind === "ready" && v.state.me ? { ...v, state: { ...v.state, me: { ...v.state.me, submitted: true } } } : v,
    );
    window.scrollTo(0, 0);
  }

  return (
    <BallotForm
      key={me.key}
      eventId={id}
      event={event}
      me={me}
      online={online}
      onSubmit={submit}
      onLeave={event.access === "list" ? leave : undefined}
      onCancel={me.submitted ? () => setEditing(false) : undefined}
    />
  );
}

function RetryButton({ onRetry, label = "ລອງໃໝ່" }: { onRetry: () => Promise<unknown>; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      busy={busy}
      onClick={async () => {
        setBusy(true);
        await onRetry();
        setBusy(false);
      }}
    >
      {label}
    </Button>
  );
}
