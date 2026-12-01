"use client";

import { useEffect, useState } from "react";
import { t } from "@/i18n/t";

/** Alert at the top of the page after a change is saved. Render it with a `key`
 *  that changes on every save so it shows again. */
export function UpdatedNotice() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Drop ?actualitzat=1 so a refresh doesn't show the alert again.
    const url = new URL(window.location.href);
    if (url.searchParams.has("actualitzat")) {
      url.searchParams.delete("actualitzat");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        top: 12,
        left: 16,
        right: 16,
        zIndex: 100,
        maxWidth: 480,
        margin: "0 auto",
        padding: "12px 16px",
        borderRadius: 16,
        background: "var(--color-sage-200)",
        color: "var(--color-sage-800)",
        boxShadow: "var(--shadow-sm)",
        fontSize: 14,
        fontWeight: 600,
        textAlign: "center",
      }}
      onClick={() => setVisible(false)}
    >
      {t.member.infoUpdated}
    </div>
  );
}
