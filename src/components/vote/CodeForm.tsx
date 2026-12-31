"use client";
import { useState } from "react";
import { Button, Card, inputClass, Notice } from "@/components/ui";
import { errorMessage } from "@/lib/client/api";
import { CODE_LENGTH, isCodeShape, normalizeCode } from "@/lib/schema";

export function CodeForm({
  title,
  initialError,
  onSubmit,
}: {
  title: string;
  initialError?: string;
  onSubmit: (code: string) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [busy, setBusy] = useState(false);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-4">
      <Card className="border-t-8 border-gold">
        <h1 className="text-center text-2xl font-bold text-brand">{title}</h1>
        <form
          className="mt-4 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const clean = normalizeCode(code);
            if (!isCodeShape(clean)) {
              setError(`ລະຫັດມີ ${CODE_LENGTH} ຕົວ, ບໍ່ມີ 0 O 1 I L`);
              return;
            }
            setBusy(true);
            setError("");
            try {
              await onSubmit(clean);
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block text-center">
            <span className="mb-2 block font-semibold">ໃສ່ລະຫັດຂອງທ່ານ</span>
            <input
              className={`${inputClass} text-center font-mono text-2xl! tracking-[0.25em] uppercase`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={12}
              required
            />
          </label>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" busy={busy} className="w-full">
            ເຂົ້າໃຫ້ຄະແນນ
          </Button>
        </form>
      </Card>
    </main>
  );
}
