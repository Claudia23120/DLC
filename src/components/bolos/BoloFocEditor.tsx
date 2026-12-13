"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FocSheet } from "@/components/bolos/FocSheet";
import { SheetPrintButton } from "@/components/bolos/SheetPrintButton";
import { t } from "@/i18n/t";
import { FocBlock as Block } from "./foc/FocBlock";
import { AssignInput } from "./foc/AssignInput";
import { StringList } from "./foc/StringList";
import { TramsTasksEditor } from "./foc/TramsTasksEditor";
import { EncessesEditor } from "./foc/EncessesEditor";
import { useFocConfig } from "./foc/useFocConfig";
import { Grid, Row, Stack } from "@/components/ui/Layout";

interface Props {
  eventId: string;
  defaultTitle: string;
  /** All member names, for the pick-a-member datalist (free text still allowed). */
  memberNames: string[];
  /** People who signed up (not "no"): the only names suggested in the dropdowns. */
  signupNames: string[];
  /** Names signed up as diable — pre-filled into Cremadors on a fresh sheet. */
  diableNames: string[];
}

/**
 * Admin-only fire sheet editor. Client-only: the config is NOT saved to the
 * database — only mirrored to this browser's localStorage so a reload doesn't
 * lose work. Output is print / PDF via the browser.
 */
export function BoloFocEditor({ eventId, defaultTitle, memberNames, signupNames, diableNames }: Props) {
  const [open, setOpen] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const { config, set, reset } = useFocConfig(eventId, defaultTitle, diableNames);

  useEffect(() => {
    setMounted(true);
    return () => { delete document.documentElement.dataset.print; };
  }, []);

  // Print a copy of the sheet rendered straight under <body> so the rest of the
  // app doesn't take up (blank) pages.
  function print() {
    const root = document.documentElement;
    root.dataset.print = "foc";
    window.addEventListener("afterprint", () => { delete root.dataset.print; }, { once: true });
    window.print();
  }

  function resetSheet() {
    if (!confirm(t.foc.clearConfirm)) return;
    reset();
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={() => setOpen((v) => !v)}
        style={{ height: 44, fontSize: 14 }}
      >
        {t.foc.configToggle} {open ? "▲" : "▼"}
      </button>

      {open ? (
        <Stack gap={18} style={{ marginTop: 12 }}>
          <p style={{ fontSize: 12, opacity: 0.6, margin: 0 }}>
            {t.foc.clientOnlyNote}
          </p>

          {/* — Títol — */}
          <Block label={t.foc.title}>
            <input
              className="input tap-target"
              value={config.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={t.foc.titlePlaceholder}
              style={{ height: 34, fontSize: 13, padding: "0 10px" }}
            />
          </Block>

          {/* — Llucifer / Diablessa — */}
          <Grid cols={2} gap={10}>
            <Block label={t.foc.llucifer}>
              <AssignInput
                value={config.llucifer}
                options={signupNames.filter((n) => n !== config.diablessa)}
                onChange={(v) => set({ llucifer: v })}
              />
            </Block>
            <Block label={t.foc.diablessa}>
              <AssignInput
                value={config.diablessa}
                options={signupNames.filter((n) => n !== config.llucifer)}
                onChange={(v) => set({ diablessa: v })}
              />
            </Block>
          </Grid>

          {/* — Cremadors — */}
          <Block label={t.foc.cremadors}>
            <StringList
              items={config.cremadors}
              memberNames={signupNames}
              onChange={(cremadors) => set({ cremadors })}
              addLabel={t.foc.addCremador}
            />
          </Block>

          {/* — Trams + Tasques — */}
          <Block label={t.foc.tramsAndTasks}>
            <TramsTasksEditor
              trams={config.trams}
              tasks={config.tasks}
              memberNames={signupNames}
              onTrams={(trams) => set({ trams })}
              onTasks={(tasks) => set({ tasks })}
            />
          </Block>

          {/* — Encesses (Lluïments) — */}
          <Block label={t.foc.encesses}>
            <EncessesEditor
              encesses={config.encesses}
              memberNames={signupNames}
              onChange={(encesses) => set({ encesses })}
            />
          </Block>

          {/* — Responsables material — */}
          <Block label={t.foc.responsablesMaterial}>
            <StringList
              items={config.responsablesMaterial}
              memberNames={signupNames}
              onChange={(responsablesMaterial) => set({ responsablesMaterial })}
              addLabel={t.foc.addResponsable}
            />
          </Block>

          <Row gap={10}>
            <SheetPrintButton
              getElement={() => previewRef.current?.querySelector<HTMLElement>(".foc-sheet") ?? null}
              filename={`${config.title || t.foc.defaultTitle}.pdf`}
              onPrint={print}
            />
            <button
              type="button"
              className="btn btn-ghost"
              style={{ height: 44 }}
              onClick={resetSheet}
            >
              {t.foc.clear}
            </button>
          </Row>

          {/* Live preview — this is what gets printed. */}
          <div ref={previewRef}>
            <h4 style={{ fontSize: 14, margin: "4px 0 8px", opacity: 0.7 }}>{t.foc.preview}</h4>
            <FocSheet config={config} memberNames={memberNames} />
          </div>
        </Stack>
      ) : null}
      {mounted
        ? createPortal(
            <div className="foc-print-root">
              <FocSheet config={config} memberNames={memberNames} />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
