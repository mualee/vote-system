"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrCode({ value, className = "" }: { value: string; className?: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { margin: 2, width: 640, errorCorrectionLevel: "M" }).then((url) => {
      if (live) setSrc(url);
    });
    return () => {
      live = false;
    };
  }, [value]);
  // data URL ທີ່ສ້າງໃນ browser: next/image ບໍ່ມີປະໂຫຍດຫຍັງ
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={`QR: ${value}`} className={className} /> : <div className={`${className} bg-white`} />;
}
