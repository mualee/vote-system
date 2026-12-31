import type { Metadata } from "next";
import { LiveApp } from "@/components/live/LiveApp";
import { isLiveView } from "@/components/live/views";

export const metadata: Metadata = { title: "ຄະແນນເວລາຈິງ" };

export default async function LivePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { view } = await searchParams;
  return <LiveApp id={(await params).id} initialView={isLiveView(view) ? view : null} />;
}
