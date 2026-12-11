import type { CSSProperties } from "react";
import { OWN_SUIT, suitTotals, type SuitRow } from "@/lib/domain/suits";
import { t } from "@/i18n/t";

/** Read / print rendering of the suits list (see the `.suits-sheet` print rules in globals.css). */
export function SuitsSheet({ title, rows }: { title: string; rows: SuitRow[] }) {
  const totals = suitTotals(rows);
  const size = (v: string | null) => (v === OWN_SUIT ? t.suits.ownSuit : (v ?? t.suits.noSize));
  const fmt = (entries: [string, number][]) =>
    entries.length ? entries.map(([size, n]) => `${size}: ${n}`).join("  ·  ") : t.suits.noSize;

  return (
    <div className="suits-sheet" style={sheet}>
      <div style={titleBar}>{title}</div>
      <div style={{ fontSize: 13, marginBottom: 8 }}>{t.suits.count(rows.length)}</div>

      <div className="foc-table-wrap">
        <table style={table}>
          <thead>
            <tr>
              <th style={{ ...cell, ...head, textAlign: "left" }}>{t.suits.name}</th>
              <th style={{ ...cell, ...head }}>{t.suits.casaca}</th>
              <th style={{ ...cell, ...head }}>{t.suits.pantalo}</th>
              <th style={{ ...cell, ...head }}>{t.suits.guants}</th>
              <th style={{ ...cell, ...head }}>{t.suits.ulleres}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td style={{ ...cell, textAlign: "left", fontWeight: 600 }}>
                  {r.name}
                  {r.role ? ` (${r.role === "llucifer" ? t.suits.llucifer : t.suits.diablessa})` : ""}
                </td>
                {r.role === "diablessa" ? (
                  <td style={cell} colSpan={2}>{t.suits.diablessaSuit}</td>
                ) : (
                  <>
                    <td style={cell}>{r.role === "llucifer" ? t.suits.cape : size(r.casaca)}</td>
                    <td style={cell}>{size(r.pantalo)}</td>
                  </>
                )}
                <td style={cell}>{r.guants ? t.suits.yes : t.suits.noSize}</td>
                <td style={cell}>{r.ulleres ? t.suits.yes : t.suits.noSize}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.6 }}>
        <strong>{t.suits.totals}</strong>
        <div>{t.suits.casaca}: {fmt(totals.casaca)}</div>
        <div>{t.suits.pantalo}: {fmt(totals.pantalo)}</div>
        <div>{t.suits.guants}: {totals.guants} · {t.suits.ulleres}: {totals.ulleres}</div>
      </div>
    </div>
  );
}

const sheet: CSSProperties = {
  background: "#fff",
  color: "#111",
  border: "2px solid #111",
  borderRadius: 8,
  padding: 16,
  fontFamily: "Arial, Helvetica, sans-serif",
};
const titleBar: CSSProperties = {
  border: "2px solid #111",
  textAlign: "center",
  fontWeight: 900,
  fontSize: 22,
  padding: 8,
  marginBottom: 10,
};
const table: CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: 14 };
const cell: CSSProperties = { border: "1px solid #ccc", padding: "6px 8px", textAlign: "center" };
const head: CSSProperties = { fontWeight: 700, background: "#f3f3f3", fontSize: 13 };
