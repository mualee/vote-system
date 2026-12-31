"use client";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Loading, MessagePage } from "@/components/ui";
import { api, apiRaw, RequestError, type ApiOptions } from "@/lib/client/api";
import { adminAuth } from "@/lib/client/firebase";

interface AdminApi {
  call: <T = { ok: true }>(path: string, options?: ApiOptions) => Promise<T>;
  download: (path: string, filename: string) => Promise<void>;
}
const Context = createContext<AdminApi | null>(null);

export function useAdmin(): AdminApi {
  const value = useContext(Context);
  if (!value) throw new Error("useAdmin must be used inside AdminGate");
  return value;
}

export function AdminGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(adminAuth(), (next) => {
        setDenied(false);
        setUser(next);
        if (!next) router.replace("/admin/login");
      }),
    [router],
  );

  const guard = useCallback(
    async <T,>(run: (token: string) => Promise<T>): Promise<T> => {
      const current = adminAuth().currentUser;
      if (!current) throw new RequestError("unauthenticated", "ກະລຸນາເຂົ້າສູ່ລະບົບ");
      let token: string;
      try {
        token = await current.getIdToken();
      } catch {
        throw new RequestError("network", "ເຊື່ອມຕໍ່ບໍ່ໄດ້, ກະລຸນາກວດອິນເຕີເນັດ");
      }
      try {
        return await run(token);
      } catch (e) {
        if (e instanceof RequestError && e.code === "forbidden") setDenied(true);
        if (e instanceof RequestError && e.code === "unauthenticated") await signOut(adminAuth());
        throw e;
      }
    },
    [],
  );

  const value = useMemo<AdminApi>(
    () => ({
      call: (path, options) => guard((token) => api(path, { ...options, token })),
      download: (path, filename) =>
        guard(async (token) => {
          const blob = await (await apiRaw(path, { token })).blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        }),
    }),
    [guard],
  );

  if (!user) return <Loading />;
  if (denied) {
    return (
      <MessagePage
        title="ບັນຊີນີ້ບໍ່ມີສິດ admin"
        action={<Button onClick={() => signOut(adminAuth())}>ອອກຈາກລະບົບ</Button>}
      >
        <p>ໃຫ້ຜູ້ດູແລເພີ່ມ uid ນີ້ໃສ່ ADMIN_UIDS ແລ້ວ deploy ໃໝ່:</p>
        <code className="mt-2 block rounded-lg bg-stone-100 p-2 text-sm text-ink select-all">{user.uid}</code>
      </MessagePage>
    );
  }
  return (
    <Context.Provider value={value}>
      <header className="flex items-center justify-between gap-3 bg-brand-dark px-4 py-2 text-white">
        <Link href="/admin" className="inline-flex min-h-11 items-center text-lg font-bold">
          ລະບົບໃຫ້ຄະແນນ
        </Link>
        <Button variant="ghost" onClick={() => signOut(adminAuth())}>
          ອອກຈາກລະບົບ
        </Button>
      </header>
      <main className="mx-auto max-w-5xl p-4 pb-16">{children}</main>
    </Context.Provider>
  );
}
