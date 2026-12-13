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
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  // Lay a copy of the sheet out off-screen at a fixed width, whatever the phone's
  // width is, so text isn't blown up. The browser itself lays it out and
  // (html-to-image uses an SVG foreignObject) draws it, so text stays centred in
  // cells. Safe places to cut between pages are read from that layout.
  const SHEET_W = 620; // narrower than A4 (794px) so text prints larger and fills the page
  const SCALE = 2;
  const clone = el.cloneNode(true) as HTMLElement;
  // The off-screen offset goes on a wrapper: html-to-image copies the node's own
  // computed styles into the image, so an offset on the node itself draws it
  // outside the picture (blank PDF).
  const holder = document.createElement("div");
  Object.assign(holder.style, { position: "fixed", left: "-10000px", top: "0", width: `${SHEET_W}px`, pointerEvents: "none" });
  Object.assign(clone.style, {
    position: "static",
    width: `${SHEET_W}px`,
    maxWidth: "none",
    margin: "0",
    boxSizing: "border-box",
    display: "block",
  });
  holder.appendChild(clone);
  document.body.appendChild(holder);
  const breaks: number[] = [];
  let canvas: HTMLCanvasElement;
  try {
    const top = clone.getBoundingClientRect().top;
    clone.querySelectorAll("tr, li, h1, h2, h3, h4, section, [class*='block']").forEach((n) => {
      breaks.push(Math.round((n.getBoundingClientRect().bottom - top) * SCALE));
    });
    const opts = { pixelRatio: SCALE, backgroundColor: "#ffffff", width: SHEET_W, height: clone.scrollHeight, skipFonts: true };
    await toCanvas(clone, opts); // Safari draws fonts/images blank on the first pass
    canvas = await toCanvas(clone, opts);
  } finally {
    holder.remove();
  }
  breaks.sort((x, y) => x - y);

  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 10;
  const imgW = pdf.internal.pageSize.getWidth() - margin * 2;
  const usableH = pdf.internal.pageSize.getHeight() - margin * 2;
  const sliceH = Math.floor((usableH * canvas.width) / imgW); // canvas px per page

  for (let y = 0, page = 0; y < canvas.height; page++) {
    let end = Math.min(y + sliceH, canvas.height);
    if (end < canvas.height) {
      // Cut at the last row boundary that still fits on this page (if any).
      const fit = breaks.filter((b) => b > y + sliceH * 0.4 && b <= end).pop();
      if (fit) end = fit;
    }
    const h = end - y;
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = h;
    slice.getContext("2d")?.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, imgW, (h * imgW) / canvas.width);
    y = end;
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
