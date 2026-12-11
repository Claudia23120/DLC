"use client";

import { createContext, useContext, type ReactNode } from "react";

/** The signed-in member's profile photo, shared with headers rendered deep in the pages. */
const AvatarUrlContext = createContext<string | null>(null);

export function CurrentUserProvider({ avatarUrl, children }: { avatarUrl: string | null; children: ReactNode }) {
  return <AvatarUrlContext.Provider value={avatarUrl}>{children}</AvatarUrlContext.Provider>;
}

export function useCurrentAvatarUrl(): string | null {
  return useContext(AvatarUrlContext);
}
