import { describe, expect, it } from "vitest";
import { applyEdits, OWN_SUIT, suitRows, suitTotals } from "../suits";
import type { Signup } from "@/lib/data/events";

function signup(over: Partial<Signup> & { member_id: string; full_name: string }): Signup {
  return {
    response: "diable",
    brings_car: false,
    car_seats: null,
    needs: [],
    options: [],
    nickname: null,
    sizes: {},
    own_suit_foc: false,
    gear: { guants: false, ulleres: false },
    ...over,
  };
}

describe("suitRows", () => {
  it("keeps only diables, alphabetical, with sizes and gear", () => {
    const rows = suitRows([
      signup({ member_id: "2", full_name: "Zoe", sizes: { casaca: "M", pantalo: "G" }, gear: { guants: true, ulleres: false } }),
      signup({ member_id: "1", full_name: "Ana", nickname: "Nan", sizes: { casaca: "P", pantalo: "P+" } }),
      signup({ member_id: "3", full_name: "Tabaler", response: "tabaler" }),
    ]);
    expect(rows.map((r) => r.name)).toEqual(["Ana «Nan»", "Zoe"]);
    expect(rows[1]).toMatchObject({ casaca: "M", pantalo: "G", guants: true, ulleres: false });
  });
});

describe("suitTotals", () => {
  it("counts sizes in order, skips own suits, counts gear", () => {
    const rows = suitRows([
      signup({ member_id: "1", full_name: "A", sizes: { casaca: "G", pantalo: "M" }, gear: { guants: true, ulleres: true } }),
      signup({ member_id: "2", full_name: "B", sizes: { casaca: "P", pantalo: "M" } }),
      signup({ member_id: "3", full_name: "C", sizes: { casaca: "P" }, own_suit_foc: true }),
    ]);
    const totals = suitTotals(rows);
    expect(totals.casaca).toEqual([["P", 1], ["G", 1]]);
    expect(totals.pantalo).toEqual([["M", 2]]);
    expect(totals.guants).toBe(1);
    expect(totals.ulleres).toBe(1);
  });
});

describe("manual edits", () => {
  it("marks own suits and applies overrides", () => {
    const rows = suitRows([
      signup({ member_id: "1", full_name: "A", sizes: { casaca: "G" }, own_suit_foc: true }),
      signup({ member_id: "2", full_name: "B", sizes: { casaca: "P" } }),
    ]);
    expect(rows[0].casaca).toBe(OWN_SUIT);
    const edited = applyEdits(rows, { "2": { casaca: "M", guants: true } });
    expect(edited[1]).toMatchObject({ casaca: "M", guants: true });
    expect(edited[0].casaca).toBe(OWN_SUIT);
  });
});

describe("llucifer / diablessa", () => {
  it("excludes the cape and dress from the size counts", () => {
    const rows = applyEdits(
      suitRows([
        signup({ member_id: "1", full_name: "A", sizes: { casaca: "M", pantalo: "M" } }),
        signup({ member_id: "2", full_name: "B", sizes: { casaca: "G", pantalo: "G" } }),
        signup({ member_id: "3", full_name: "C", sizes: { casaca: "P", pantalo: "P" } }),
      ]),
      { "1": { role: "llucifer" }, "2": { role: "diablessa" } },
    );
    const totals = suitTotals(rows);
    expect(totals.casaca).toEqual([["P", 1]]);
    expect(totals.pantalo).toEqual([["P", 1], ["M", 1]]);
  });
});
