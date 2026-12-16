"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { BoloResponse } from "@/types/database";

/** What the current member has just picked, before the server round trip finishes. */
export interface MyAttendance {
  response: BoloResponse;
  car: boolean;
  optionIds: string[];
}

const Ctx = createContext<{ mine: MyAttendance | null; setMine: (m: MyAttendance) => void } | null>(null);

/**
 * Lets the picker ("Hi vens?") and the summary / list share the member's own
 * answer instantly, so the list doesn't wait for the server to refresh.
 */
export function MyAttendanceProvider({ children }: { children: ReactNode }) {
  const [mine, setMine] = useState<MyAttendance | null>(null);
  return <Ctx.Provider value={{ mine, setMine }}>{children}</Ctx.Provider>;
}

export function useMyAttendance() {
  return useContext(Ctx);
}
