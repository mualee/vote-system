import type { Metadata } from "next";
import { LiveApp } from "@/components/live/LiveApp";

export const metadata: Metadata = { title: "ຄະແນນເວລາຈິງ" };

export default async function LivePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  // view=all: ມືຖືຂອງຜູ້ຊົມ, ບໍ່ປ່ຽນຕາມທີ່ admin ຄຸມຈໍໃຫຍ່
  return <LiveApp id={(await params).id} follow={(await searchParams).view !== "all"} />;
}
