"use client";

import { useState } from "react";
import { t } from "@/i18n/t";

/**
 * Input that suggests members (minus already-used ones) but accepts any free text.
 * Custom dropdown instead of <datalist>, which iOS Safari doesn't show as a list.
 */
export function AssignInput({
  value,
  options,
  onChange,
  placeholder,
}: {
  value: string;
  /** Member names to show as suggestions. Pass already-filtered list to exclude used ones. */
  options: string[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const q = value.trim().toLowerCase();
  const shown = options.filter((n) => !q || (n.toLowerCase().includes(q) && n.toLowerCase() !== q));

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <input
        className="input tap-target"
        value={value}
        placeholder={placeholder ?? t.foc.assignPlaceholder}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        autoComplete="off"
        style={{ height: 34, fontSize: 13, padding: "0 10px", width: "100%" }}
      />
      {open && shown.length > 0 ? (
        <ul
          role="listbox"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 30,
            margin: "2px 0 0",
            padding: 4,
            listStyle: "none",
            maxHeight: 220,
            overflowY: "auto",
            background: "var(--color-bg)",
            color: "var(--color-text)",
            border: "1px solid rgba(128,128,128,0.4)",
            borderRadius: 8,
            boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
          }}
        >
          {shown.map((n) => (
            <li
              key={n}
              role="option"
              aria-selected={false}
              // mousedown (not click) so it fires before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(n);
                setOpen(false);
              }}
              onTouchStart={() => {}}
              style={{ padding: "10px 10px", fontSize: 14, borderRadius: 6, cursor: "pointer" }}
            >
              {n}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
