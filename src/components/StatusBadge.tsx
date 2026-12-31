import type { EventStatus } from "@/lib/types";

const STATUS: Record<EventStatus, [string, string]> = {
  draft: ["ສະບັບຮ່າງ", "bg-stone-200 text-stone-800"],
  open: ["ເປີດຢູ່", "bg-green-700 text-white"],
  closed: ["ປິດແລ້ວ", "bg-ink text-white"],
};

export function StatusBadge({ status }: { status: EventStatus }) {
  const [label, tone] = STATUS[status];
  return <span className={`inline-block shrink-0 rounded-full px-3 py-0.5 text-sm font-semibold ${tone}`}>{label}</span>;
}
