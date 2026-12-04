import type { Signup } from "@/lib/data/events";

export const SIZE_ORDER = ["P", "P+", "M", "M+", "G"];
/** Size value meaning "has their own suit" (no club suit needed for that piece). */
export const OWN_SUIT = "propi";

/** Special roles with their own costume: Llucifer wears a cape (+ trousers), Diablessa a dress. */
export type SuitRole = "llucifer" | "diablessa";

export interface SuitRow {
  id: string;
  name: string;
  role: SuitRole | null;
  casaca: string | null;
  pantalo: string | null;
  guants: boolean;
  ulleres: boolean;
}

/** Diables signed up to a bolo, as rows for the suits sheet, alphabetical. */
export function suitRows(signups: Signup[]): SuitRow[] {
  return signups
    .filter((s) => s.response === "diable")
    .map((s) => ({
      id: s.member_id,
      role: null,
      name: s.nickname ? `${s.full_name} «${s.nickname}»` : s.full_name,
      casaca: s.own_suit_foc ? OWN_SUIT : (s.sizes.casaca ?? null),
      pantalo: s.own_suit_foc ? OWN_SUIT : (s.sizes.pantalo ?? null),
      guants: s.gear.guants,
      ulleres: s.gear.ulleres,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ca"));
}

export type SuitEdit = Partial<Pick<SuitRow, "role" | "casaca" | "pantalo" | "guants" | "ulleres">>;

/** Rows with the board's manual corrections (by member id) applied. */
export function applyEdits(rows: SuitRow[], edits: Record<string, SuitEdit>): SuitRow[] {
  return rows.map((r) => ({ ...r, ...edits[r.id] }));
}

export interface SuitTotals {
  casaca: [string, number][];
  pantalo: [string, number][];
  guants: number;
  ulleres: number;
}

/** Llucifer wears a cape instead of a casaca; Diablessa has a dress (no casaca / pantaló). */
export const needsCasaca = (r: SuitRow) => r.role === null;
export const needsPantalo = (r: SuitRow) => r.role !== "diablessa";

/** How many of each size to prepare, and how many gloves / goggles. Own suits are skipped. */
export function suitTotals(rows: SuitRow[]): SuitTotals {
  const tally = (pick: (r: SuitRow) => string | null, needed: (r: SuitRow) => boolean): [string, number][] => {
    const counts = new Map<string, number>();
    for (const r of rows) {
      const size = needed(r) ? pick(r) : null;
      if (size && size !== OWN_SUIT) counts.set(size, (counts.get(size) ?? 0) + 1);
    }
    return [...counts.entries()].sort(
      (a, b) => (SIZE_ORDER.indexOf(a[0]) + 1 || 99) - (SIZE_ORDER.indexOf(b[0]) + 1 || 99),
    );
  };
  return {
    casaca: tally((r) => r.casaca, needsCasaca),
    pantalo: tally((r) => r.pantalo, needsPantalo),
    guants: rows.filter((r) => r.guants).length,
    ulleres: rows.filter((r) => r.ulleres).length,
  };
}
