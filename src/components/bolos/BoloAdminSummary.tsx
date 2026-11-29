"use client";

import { useState, useTransition } from "react";
import { remindPending } from "@/app/(app)/bolos/actions";
import { t } from "@/i18n/t";
import { Grid } from "@/components/ui/Layout";

export interface SummaryCell {
  label: string;
  value: string;
  bg: string;
  color: string;
  /** When set, the cell is clickable and lists these names (e.g. who hasn't answered). */
  names?: string[];
}

export function BoloSummary({ cells }: { cells: SummaryCell[] }) {
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const open = cells.find((c) => c.label === openLabel && c.names);

  return (
    <div>
      <h3 style={{ fontSize: 20, margin: "0 0 10px" }}>{t.boloDetail.summary}</h3>
      <Grid cols={2} gap={8}>
        {cells.map((c) => {
          const style = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "12px 14px", borderRadius: 20, background: c.bg, boxShadow: "var(--shadow-sm)", border: "none", width: "100%", textAlign: "left", font: "inherit" } as const;
          const inner = (
            <>
              <span style={{ fontSize: 12, color: c.color }}>{c.label}{c.names ? " ▾" : ""}</span>
              <span style={{ fontFamily: "var(--font-heading)", fontSize: 18, color: c.color }}>{c.value}</span>
            </>
          );
          return c.names ? (
            <button
              key={c.label}
              type="button"
              aria-expanded={openLabel === c.label}
              onClick={() => setOpenLabel(openLabel === c.label ? null : c.label)}
              style={{ ...style, cursor: "pointer" }}
            >
              {inner}
            </button>
          ) : (
            <div key={c.label} style={style}>{inner}</div>
          );
        })}
      </Grid>
      {open?.names ? (
        <div className="list-card" style={{ marginTop: 10 }}>
          {open.names.length === 0 ? (
            <div style={{ padding: "12px 0", fontSize: 13, opacity: 0.55 }}>{t.boloDetail.everyoneResponded}</div>
          ) : (
            open.names.map((name) => (
              <div key={name} className="list-row" style={{ fontSize: 14, fontWeight: 600 }}>{name}</div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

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
