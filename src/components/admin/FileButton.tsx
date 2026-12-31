"use client";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";

/** ປຸ່ມເລືອກໄຟລ໌ 1 ໄຟລ໌. onFile ຈັດການ error ເອງ */
export function FileButton({
  accept,
  onFile,
  children,
  label,
  className,
}: {
  accept: string;
  onFile: (file: File) => Promise<void>;
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // ໃຫ້ເລືອກໄຟລ໌ເກົ່າຊ້ຳໄດ້
          if (!file) return;
          setBusy(true);
          try {
            await onFile(file);
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button variant="outline" aria-label={label} busy={busy} className={className} onClick={() => input.current?.click()}>
        {children}
      </Button>
    </>
  );
}
