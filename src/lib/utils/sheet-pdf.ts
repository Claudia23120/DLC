/**
 * PDF export for printable sheets (fire sheet, suits). `window.print()` does
 * nothing in an installed iOS web app (display: standalone), so there the sheet
 * is rendered to a PDF in the browser and handed to the share sheet, which
 * offers Print / Save to Files.
 */

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

/** Render an element to a multi-page A4 PDF (the libraries load on demand). */
export async function sheetToPdf(el: HTMLElement): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  // Capture the whole sheet, not just the scrollable part of wide tables.
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: "#ffffff",
    useCORS: true,
    windowWidth: Math.max(el.scrollWidth, el.clientWidth),
  });

  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 10;
  const imgW = pdf.internal.pageSize.getWidth() - margin * 2;
  const usableH = pdf.internal.pageSize.getHeight() - margin * 2;
  const sliceH = Math.floor((usableH * canvas.width) / imgW); // canvas px per page

  for (let y = 0, page = 0; y < canvas.height; y += sliceH, page++) {
    const h = Math.min(sliceH, canvas.height - y);
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = h;
    slice.getContext("2d")?.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, imgW, (h * imgW) / canvas.width);
  }
  return pdf.output("blob");
}

export type DeliverResult = "done" | "needs-tap";

/**
 * Hand the PDF to the user: the share sheet where files can be shared, otherwise
 * open it. Safari only allows sharing right after a tap, and building the PDF
 * takes a moment, so "needs-tap" means: call this again from a fresh tap.
 */
export async function deliverPdf(blob: Blob, filename: string): Promise<DeliverResult> {
  const file = new File([blob], filename, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return "done";
    } catch (e) {
      const name = (e as DOMException).name;
      if (name === "AbortError") return "done"; // the person closed the share sheet
      if (name === "NotAllowedError") return "needs-tap";
    }
  }
  window.open(URL.createObjectURL(blob), "_blank");
  return "done";
}
