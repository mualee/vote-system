import type { Metadata } from "next";
import { LiveApp } from "@/components/live/LiveApp";

export const metadata: Metadata = { title: "ຄະແນນເວລາຈິງ" };

export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  return <LiveApp id={(await params).id} />;
}
