import type { Metadata, Viewport } from "next";
import { Noto_Sans_Lao } from "next/font/google";
import "./globals.css";

const lao = Noto_Sans_Lao({ subsets: ["lao", "latin"], variable: "--font-lao", display: "swap" });

export const metadata: Metadata = {
  title: { default: "ລະບົບໃຫ້ຄະແນນ ແລະ ໂຫວດ", template: "%s | ລະບົບໃຫ້ຄະແນນ" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#8c1236" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="lo" className={lao.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
