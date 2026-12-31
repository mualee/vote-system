"use client";
import { Button, MessagePage } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <MessagePage title="ເກີດຂໍ້ຜິດພາດ" action={<Button onClick={reset}>ລອງໃໝ່</Button>}>
      ໜ້ານີ້ຂັດຂ້ອງ, ກະລຸນາລອງໃໝ່
    </MessagePage>
  );
}
