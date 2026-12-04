"use client";

import { useEffect, useMemo, useState } from "react";
import { SuitsSheet } from "@/components/bolos/SuitsSheet";
import { suitRows } from "@/lib/domain/suits";
import { Row, Stack } from "@/components/ui/Layout";
import { t } from "@/i18n/t";
import type { Signup } from "@/lib/data/events";

/**
 * Admin-only suits list: every diable signed up, with casaca / pantaló size and
 * whether they need gloves / goggles. Computed from the signups (nothing is
 * saved); print / PDF goes through the browser like the fire sheet.
 */
export function BoloSuitsEditor({ signups, defaultTitle }: { signups: Signup[]; defaultTitle: string }) {
  const [open, setOpen] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const allRows = useMemo(() => suitRows(signups), [signups]);
  const rows = allRows.filter((r) => !excluded.has(r.id));

  useEffect(() => () => { delete document.documentElement.dataset.print; }, []);

  function toggle(id: string) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function print() {
    // Tells the print CSS to print this sheet instead of the fire sheet.
    const root = document.documentElement;
    root.dataset.print = "suits";
    window.addEventListener("afterprint", () => { delete root.dataset.print; }, { once: true });
    window.print();
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={() => setOpen((v) => !v)}
        style={{ height: 44, fontSize: 14 }}
      >
        {t.suits.configToggle} {open ? "▲" : "▼"}
      </button>

      {open ? (
        <Stack gap={14} style={{ marginTop: 12 }}>
          <p style={{ fontSize: 12, opacity: 0.6, margin: 0 }}>{t.suits.intro}</p>

          {allRows.length === 0 ? (
            <p className="text-muted">{t.suits.empty}</p>
          ) : (
            <>
              <Stack gap={4}>
                {allRows.map((r) => (
                  <label key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, minHeight: 36 }}>
                    <input type="checkbox" checked={!excluded.has(r.id)} onChange={() => toggle(r.id)} />
                    {r.name}
                  </label>
                ))}
              </Stack>

              <Row gap={10}>
                <button type="button" className="btn btn-primary" style={{ height: 44, flex: 1 }} onClick={print}>
                  {t.suits.print}
                </button>
              </Row>

              <div>
                <h4 style={{ fontSize: 14, margin: "4px 0 8px", opacity: 0.7 }}>{t.suits.preview}</h4>
                <SuitsSheet title={`${t.suits.sheetTitle} · ${defaultTitle}`} rows={rows} />
              </div>
            </>
          )}
        </Stack>
      ) : null}
    </div>
  );
}
