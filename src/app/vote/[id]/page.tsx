import type { Metadata } from "next";
import { VoteApp } from "@/components/vote/VoteApp";

export const metadata: Metadata = { title: "ໃຫ້ຄະແນນ" };

export default async function VotePage({ params }: { params: Promise<{ id: string }> }) {
  return <VoteApp id={(await params).id} />;
}
