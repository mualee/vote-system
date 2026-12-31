import { EventManager } from "@/components/admin/EventManager";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  return <EventManager id={(await params).id} />;
}
