import type { ReactNode } from "react";
import { TopNav } from "./TopNav";
import { BottomTabBar } from "./BottomTabBar";
import { CurrentUserProvider } from "./CurrentUserContext";

interface AppShellProps {
  name: string;
  avatarUrl?: string | null;
  isAdmin: boolean;
  children: ReactNode;
}

/**
 * App frame: desktop top nav / mobile bottom tabs with the page content in between
 * (the document itself scrolls). The per-page header lives inside each page.
 */
export function AppShell({ name, avatarUrl = null, isAdmin, children }: AppShellProps) {
  return (
    <CurrentUserProvider avatarUrl={avatarUrl}>
      <div className="min-screen" style={{ display: "flex", flexDirection: "column" }}>
        <TopNav name={name} avatarUrl={avatarUrl} isAdmin={isAdmin} />
        <main className="app-main">{children}</main>
        <BottomTabBar isAdmin={isAdmin} />
      </div>
    </CurrentUserProvider>
  );
}
