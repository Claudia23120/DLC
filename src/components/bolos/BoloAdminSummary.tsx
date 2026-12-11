"use client";

import { useState, useTransition } from "react";
import { remindPending } from "@/app/(app)/bolos/actions";
import { t } from "@/i18n/t";

export function BoloAdminSummary({ eventId }: { eventId: string }) {
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  const remind = () => {
    startTransition(async () => {
      await remindPending(eventId);
      setSent(true);
    });
  };

  return (
    <div style={{ display: "flex", gap: 8 }}>
      <button type="button" className="btn btn-secondary" onClick={remind} disabled={pending || sent} style={{ flex: 1, height: 44, fontSize: 14 }}>
        {sent ? t.boloDetail.reminded : t.boloDetail.remindPending}
      </button>
    </div>
  );
}
