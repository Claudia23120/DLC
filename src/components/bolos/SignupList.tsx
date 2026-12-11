"use client";

import { useState } from "react";
import { RESPONSE_META } from "@/lib/domain/events";
import type { Signup } from "@/lib/data/events";
import type { BoloResponse } from "@/types/database";
import { t } from "@/i18n/t";
import { Row } from "@/components/ui/Layout";

/** A summary pill: filters the list below when tapped. */
type Filter = BoloResponse | "none" | "cars";

export interface PendingMember {
  id: string;
  name: string;
  nickname: string | null;
}

const NONE_DOT = "rgba(32,30,29,.18)";

/**
 * "Resum del bolo" + "Qui s'ha apuntat": a stacked bar and one pill per answer.
 * Tapping a pill filters the list underneath (tap again to clear); "Sense
 * resposta" lists the members who haven't answered yet.
 */
export function BoloResponses({
  signups,
  pending,
  hasRoles,
  askCars,
}: {
  signups: Signup[];
  pending: PendingMember[];
  hasRoles: boolean;
  askCars: boolean;
}) {
  const [filter, setFilter] = useState<Filter | null>(null);

  const responded = signups.length;
  const total = responded + pending.length;
  const count = (r: BoloResponse) => signups.filter((s) => s.response === r).length;
  const attending = signups.filter((s) => s.response !== "no").length;
  const cars = signups.filter((s) => s.brings_car).length;

  const answers: BoloResponse[] = hasRoles ? ["diable", "tabaler", "supporter", "no"] : ["si", "no"];
  const pills: { key: Filter; label: string; value: number; dot: string }[] = [
    ...answers.map((r) => ({ key: r as Filter, label: RESPONSE_META[r].label, value: count(r), dot: RESPONSE_META[r].dot })),
    { key: "none", label: t.responses.noResponse, value: pending.length, dot: NONE_DOT },
    ...(askCars ? [{ key: "cars" as Filter, label: t.boloDetail.cars, value: cars, dot: "var(--color-sage-500)" }] : []),
  ];

  const shownSignups =
    filter === null ? signups
    : filter === "none" ? []
    : filter === "cars" ? signups.filter((s) => s.brings_car)
    : signups.filter((s) => s.response === filter);
  const shownPending = filter === "none" ? pending : [];
  const empty = shownSignups.length === 0 && shownPending.length === 0;

  return (
    <>
      <div>
        <h3 style={{ fontSize: 20, margin: "0 0 10px" }}>{t.boloDetail.summary}</h3>
        <div className="surface-card" style={{ padding: 16, borderRadius: 24 }}>
          <Row align="baseline" justify="between" gap={8} wrap>
            <Row align="baseline" gap={8}>
              <span style={{ fontFamily: "var(--font-heading)", fontSize: 44, lineHeight: 1, color: "var(--color-accent-500)" }}>{attending}</span>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{t.boloDetail.attending}</span>
            </Row>
            <span style={{ fontSize: 12, opacity: 0.6 }}>{t.boloDetail.responded(responded, total)}</span>
          </Row>

          {/* Stacked bar: one segment per answer, plus whoever hasn't answered. */}
          <div
            role="img"
            aria-label={pills.filter((p) => p.key !== "cars").map((p) => `${p.label} ${p.value}`).join(", ")}
            style={{ display: "flex", height: 12, borderRadius: 99, overflow: "hidden", gap: 2, margin: "14px 0", background: "rgba(32,30,29,.06)" }}
          >
            {pills.filter((p) => p.key !== "cars" && p.value > 0).map((p) => (
              <div key={p.key} style={{ flex: p.value, minWidth: 4, background: p.dot }} />
            ))}
          </div>

          <Row gap={6} wrap>
            {pills.map((p) => {
              const active = filter === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(active ? null : p.key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "4px 10px",
                    borderRadius: 99,
                    border: active ? "1.5px solid var(--color-accent-500)" : "1.5px solid rgba(32,30,29,.12)",
                    background: active ? "var(--color-accent-100)" : "var(--color-surface)",
                    color: active ? "var(--color-accent-800)" : "inherit",
                    font: "inherit",
                    fontSize: 12,
                    lineHeight: 1.2,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: p.dot, flex: "none" }} />
                  {p.label}
                  <strong style={{ fontFamily: "var(--font-heading)", fontSize: 14 }}>{p.value}</strong>
                </button>
              );
            })}
          </Row>
        </div>
      </div>

      <div>
        <Row align="baseline" justify="between" style={{ marginBottom: 10 }}>
          <h3 style={{ fontSize: 20, margin: 0 }}>{t.boloDetail.whoSignedUp}</h3>
          {filter ? (
            <button type="button" onClick={() => setFilter(null)} style={{ fontSize: 12, opacity: 0.7, background: "none", border: "none", cursor: "pointer", textDecoration: "underline", font: "inherit" }}>
              {t.boloDetail.showAll}
            </button>
          ) : null}
        </Row>

        <div className="list-card">
          {empty ? (
            <div style={{ padding: "12px 0", fontSize: 13, opacity: 0.55 }}>
              {filter === "none" ? t.boloDetail.everyoneResponded : t.common.empty}
            </div>
          ) : null}

          {shownPending.map((m) => (
            <Row key={m.id} gap={10} className="list-row">
              <span style={{ width: 7, height: 7, flex: "none", borderRadius: "50%", background: NONE_DOT, alignSelf: "flex-start", marginTop: 6 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{m.nickname ?? m.name}</div>
                {m.nickname ? <div style={{ fontSize: 11, opacity: 0.5 }}>{m.name}</div> : null}
              </div>
              <span style={{ fontSize: 11, letterSpacing: ".04em", textTransform: "uppercase", opacity: 0.55 }}>{t.responses.noResponse}</span>
            </Row>
          ))}

          {shownSignups.map((s) => {
            const meta = RESPONSE_META[s.response];
            const isAttending = s.response === "diable" || s.response === "tabaler" || s.response === "si" || s.response === "supporter";
            const displayName = s.nickname ?? s.full_name;
            const subName = s.nickname ? s.full_name : null;

            return (
              <Row key={s.member_id} gap={10} className="list-row">
                <span style={{ width: 7, height: 7, flex: "none", borderRadius: "50%", background: meta.dot, alignSelf: "flex-start", marginTop: 6 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {displayName} {s.brings_car ? "🚗" : ""}
                  </div>
                  {subName ? (
                    <div style={{ fontSize: 11, opacity: 0.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {subName}
                    </div>
                  ) : null}
                </div>
                <div style={{ flex: "none", textAlign: "right" }}>
                  <span style={{ fontSize: 11, letterSpacing: ".04em", textTransform: "uppercase", color: meta.color, display: "block" }}>
                    {meta.label}
                  </span>
                  {isAttending && s.response === "diable" && (s.sizes.pantalo || s.sizes.casaca) ? (
                    <Row gap={4} wrap justify="end" style={{ marginTop: 3 }}>
                      {s.sizes.pantalo ? <SizeChip label="Pant." value={s.sizes.pantalo} /> : null}
                      {s.sizes.casaca ? <SizeChip label="Cas." value={s.sizes.casaca} /> : null}
                    </Row>
                  ) : null}
                  {isAttending && s.response === "tabaler" && s.sizes.tabaler ? (
                    <Row gap={4} justify="end" style={{ marginTop: 3 }}>
                      <SizeChip label="Pant." value={s.sizes.tabaler} />
                    </Row>
                  ) : null}
                </div>
              </Row>
            );
          })}
        </div>
      </div>
    </>
  );
}

function SizeChip({ label, value }: { label: string; value: string }) {
  return (
    <span style={{
      fontSize: 10,
      fontWeight: 600,
      letterSpacing: ".04em",
      padding: "1px 6px",
      borderRadius: 99,
      background: "rgba(32,30,29,.07)",
      color: "var(--color-text)",
      opacity: 0.7,
      whiteSpace: "nowrap",
    }}>
      {label} {value.toUpperCase()}
    </span>
  );
}
