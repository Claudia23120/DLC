"use client";

import { useEffect, useState } from "react";
import { deliverPdf, isStandalonePwa, sheetToPdf } from "@/lib/utils/sheet-pdf";
import { t } from "@/i18n/t";

/**
 * "Imprimeix / PDF". In a normal browser it calls `onPrint` (window.print). In
 * an installed iOS web app printing is not available, so it builds a PDF of the
 * sheet and opens the share sheet instead.
 */
export function SheetPrintButton({
  getElement,
  filename,
  onPrint,
  style,
}: {
  getElement: () => HTMLElement | null;
  filename: string;
  onPrint: () => void;
  style?: React.CSSProperties;
}) {
  const [standalone, setStandalone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setStandalone(isStandalonePwa()), []);

  async function onClick() {
    if (!standalone) return onPrint();
    setError(null);
    if (ready) {
      // Second tap after a blocked share: deliver the PDF that is already built.
      if ((await deliverPdf(ready, filename)) === "done") setReady(null);
      return;
    }
    const el = getElement();
    if (!el) return;
    setBusy(true);
    try {
      const blob = await sheetToPdf(el);
      if ((await deliverPdf(blob, filename)) === "needs-tap") setReady(blob);
    } catch {
      setError(t.foc.pdfError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-primary" style={{ height: 44, flex: 1, ...style }} onClick={onClick} disabled={busy}>
        {busy ? t.common.loading : ready ? t.foc.pdfReady : standalone ? t.foc.sharePdf : t.foc.print}
      </button>
      {error ? <p role="alert" style={{ margin: "6px 0 0", fontSize: 13, color: "var(--color-accent-500)", width: "100%" }}>{error}</p> : null}
    </>
  );
}
