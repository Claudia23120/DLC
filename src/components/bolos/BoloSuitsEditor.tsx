"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SuitsSheet } from "@/components/bolos/SuitsSheet";
import { SheetPrintButton } from "@/components/bolos/SheetPrintButton";
import { applyEdits, OWN_SUIT, SIZE_ORDER, suitRows, type SuitEdit, type SuitRole, type SuitRow } from "@/lib/domain/suits";
import { Row, Stack } from "@/components/ui/Layout";
import { t } from "@/i18n/t";
import type { Signup } from "@/lib/data/events";

interface Saved {
  excluded: string[];
  edits: Record<string, SuitEdit>;
  extras: SuitRow[];
}
const EMPTY: Saved = { excluded: [], edits: {}, extras: [] };

let extraSeq = 0;
const storageKey = (eventId: string) => `suits:${eventId}`;

function load(eventId: string): Saved {
  try {
    const raw = localStorage.getItem(storageKey(eventId));
    if (raw) return { ...EMPTY, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {
    /* no storage / bad JSON: start fresh */
  }
  return EMPTY;
}

/**
 * Admin-only suits list: every diable signed up, with casaca / pantaló size and
 * whether they need gloves / goggles. Sizes can be corrected, people excluded
 * and extra names added. Nothing goes to the database: edits are mirrored to
 * this browser's localStorage, and print / PDF goes through the browser like the
 * fire sheet.
 */
export function BoloSuitsEditor({
  eventId,
  signups,
  defaultTitle,
}: {
  eventId: string;
  signups: Signup[];
  defaultTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  // localStorage is only readable on the client, after hydration.
  useEffect(() => {
    setSaved(load(eventId));
    setLoaded(true);
    setMounted(true);
  }, [eventId]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(storageKey(eventId), JSON.stringify(saved));
    } catch {
      /* ignore */
    }
  }, [saved, loaded, eventId]);

  useEffect(() => () => { delete document.documentElement.dataset.print; }, []);

  const signupRows = useMemo(() => applyEdits(suitRows(signups), saved.edits), [signups, saved.edits]);
  const included = [...signupRows.filter((r) => !saved.excluded.includes(r.id)), ...saved.extras];
  const sheetRows = included.filter((r) => r.name.trim());
  const sheetTitle = `${t.suits.sheetTitle} · ${defaultTitle}`;

  function edit(id: string, patch: SuitEdit) {
    if (patch.role) return setRole(id, patch.role);
    setSaved((s) => ({ ...s, edits: { ...s.edits, [id]: { ...s.edits[id], ...patch } } }));
  }
  /** There is only one Llucifer and one Diablessa: giving the role to someone takes it from whoever had it. */
  function setRole(id: string, role: SuitRole | null) {
    setSaved((s) => {
      const edits = { ...s.edits };
      if (role) {
        for (const r of signupRows) if (r.role === role && r.id !== id) edits[r.id] = { ...edits[r.id], role: null };
      }
      edits[id] = { ...edits[id], role };
      const extras = s.extras.map((r) => (r.id === id ? { ...r, role } : role && r.role === role ? { ...r, role: null } : r));
      return { ...s, edits, extras };
    });
  }
  function toggle(id: string) {
    setSaved((s) => ({
      ...s,
      excluded: s.excluded.includes(id) ? s.excluded.filter((x) => x !== id) : [...s.excluded, id],
    }));
  }
  function editExtra(id: string, patch: Partial<SuitRow>) {
    setSaved((s) => ({ ...s, extras: s.extras.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  }
  function addExtra() {
    const row: SuitRow = { id: `extra-${Date.now()}-${++extraSeq}`, name: "", role: null, casaca: null, pantalo: null, guants: false, ulleres: false };
    setSaved((s) => ({ ...s, extras: [...s.extras, row] }));
  }
  function removeExtra(id: string) {
    setSaved((s) => ({ ...s, extras: s.extras.filter((r) => r.id !== id) }));
  }
  function reset() {
    if (!confirm(t.suits.resetConfirm)) return;
    setSaved(EMPTY);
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

          <Stack gap={8}>
            {signupRows.map((r) => (
              <PersonEditor
                key={r.id}
                row={r}
                included={!saved.excluded.includes(r.id)}
                onToggle={() => toggle(r.id)}
                onChange={(patch) => ('role' in patch ? setRole(r.id, patch.role ?? null) : edit(r.id, patch))}
              />
            ))}
            {saved.extras.map((r) => (
              <PersonEditor
                key={r.id}
                row={r}
                included
                editableName
                onChange={(patch) => ('role' in patch ? setRole(r.id, patch.role ?? null) : editExtra(r.id, patch))}
                onRemove={() => removeExtra(r.id)}
              />
            ))}
            {signupRows.length === 0 && saved.extras.length === 0 ? (
              <p className="text-muted">{t.suits.empty}</p>
            ) : null}
          </Stack>

          <Row gap={10}>
            <button type="button" className="btn btn-secondary" style={{ height: 44, flex: 1 }} onClick={addExtra}>
              + {t.suits.addPerson}
            </button>
            <button type="button" className="btn btn-ghost" style={{ height: 44 }} onClick={reset}>
              {t.suits.reset}
            </button>
          </Row>

          <Row gap={10}>
            <SheetPrintButton
              getElement={() => previewRef.current?.querySelector<HTMLElement>(".suits-sheet") ?? null}
              filename={`${sheetTitle}.pdf`}
              onPrint={print}
            />
          </Row>

          <div ref={previewRef}>
            <h4 style={{ fontSize: 14, margin: "4px 0 8px", opacity: 0.7 }}>{t.suits.preview}</h4>
            <SuitsSheet title={sheetTitle} rows={sheetRows} />
          </div>
        </Stack>
      ) : null}

      {/* Print copy, directly under <body> so the printout is just this sheet. */}
      {mounted
        ? createPortal(
            <div className="suits-print-root">
              <SuitsSheet title={sheetTitle} rows={sheetRows} />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function PersonEditor({
  row,
  included,
  editableName,
  onToggle,
  onChange,
  onRemove,
}: {
  row: SuitRow;
  included: boolean;
  editableName?: boolean;
  onToggle?: () => void;
  onChange: (patch: Partial<SuitRow>) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="surface-card" style={{ padding: "10px 12px", borderRadius: 16, opacity: included ? 1 : 0.5 }}>
      <Row gap={8} align="center" style={{ marginBottom: 8 }}>
        {onToggle ? <input type="checkbox" checked={included} onChange={onToggle} aria-label={row.name} /> : null}
        {editableName ? (
          <input
            className="input"
            value={row.name}
            placeholder={t.suits.namePlaceholder}
            onChange={(e) => onChange({ name: e.target.value })}
            style={{ height: 36, fontSize: 14, flex: 1, minWidth: 0 }}
          />
        ) : (
          <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600 }}>{row.name}</span>
        )}
        {onRemove ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove} aria-label={t.suits.remove}>
            ✕
          </button>
        ) : null}
      </Row>
      <Row gap={8} wrap align="center">
        <label style={{ fontSize: 12, display: "flex", gap: 6, alignItems: "center" }}>
          {t.suits.role}
          <select
            className="input"
            value={row.role ?? ""}
            onChange={(e) => onChange({ role: (e.target.value || null) as SuitRole | null })}
            style={{ height: 34, fontSize: 14, width: "auto", padding: "0 28px 0 10px" }}
          >
            <option value="">{t.suits.roleDiable}</option>
            <option value="llucifer">{t.suits.llucifer}</option>
            <option value="diablessa">{t.suits.diablessa}</option>
          </select>
        </label>
        <SizeSelect label={t.suits.casaca} value={row.casaca} onChange={(v) => onChange({ casaca: v })} />
        <SizeSelect label={t.suits.pantalo} value={row.pantalo} onChange={(v) => onChange({ pantalo: v })} />
        <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={row.guants} onChange={(e) => onChange({ guants: e.target.checked })} />
          {t.suits.guants}
        </label>
        <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={row.ulleres} onChange={(e) => onChange({ ulleres: e.target.checked })} />
          {t.suits.ulleres}
        </label>
      </Row>
    </div>
  );
}

function SizeSelect({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <label style={{ fontSize: 12, display: "flex", gap: 6, alignItems: "center" }}>
      {label}
      <select
        className="input"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        style={{ height: 34, fontSize: 14, width: "auto", padding: "0 28px 0 10px" }}
      >
        <option value="">{t.suits.noSize}</option>
        {SIZE_ORDER.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
        <option value={OWN_SUIT}>{t.suits.ownSuit}</option>
      </select>
    </label>
  );
}
