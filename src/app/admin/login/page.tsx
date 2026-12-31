"use client";
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Field, inputClass, Notice } from "@/components/ui";
import { adminAuth, authErrorMessage } from "@/lib/client/firebase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(
    () =>
      onAuthStateChanged(adminAuth(), (user) => {
        if (user) router.replace("/admin");
      }),
    [router],
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-4">
      <Card className="border-t-8 border-gold">
        <h1 className="text-2xl font-bold text-brand">ເຂົ້າສູ່ລະບົບ admin</h1>
        <form
          className="mt-4 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await signInWithEmailAndPassword(adminAuth(), email.trim(), password);
            } catch (err) {
              setError(authErrorMessage(err));
              setBusy(false);
            }
          }}
        >
          <Field label="ອີເມວ">
            <input
              className={inputClass}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="ລະຫັດຜ່ານ">
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" busy={busy} className="w-full">
            ເຂົ້າສູ່ລະບົບ
          </Button>
        </form>
      </Card>
    </main>
  );
}
