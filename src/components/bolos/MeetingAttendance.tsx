"use client";

import { useState, useTransition } from "react";
import { setMeetingAttendance } from "@/app/(app)/reunions/actions";
import { Grid, Row, Stack } from "@/components/ui/Layout";
import { t } from "@/i18n/t";
import type { MeetingAttendee } from "@/lib/data/events";

export interface PendingPerson {
  id: string;
  name: string;
  nickname: string | null;
}

type Answer = "yes" | "no";

/**
 * Attendance for a meeting ("reunió"): the member confirms or declines, and
 * everyone sees who is coming, who isn't and who hasn't answered yet.
 */
export function MeetingAttendance({
  eventId,
  currentUserId,
  currentUserName,
  currentUserNickname,
  attendees,
  pending,
  closed,
}: {
  eventId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserNickname: string | null;
  attendees: MeetingAttendee[];
  pending: PendingPerson[];
  closed: boolean;
}) {
  const mine = attendees.find((a) => a.member_id === currentUserId)?.response ?? null;
  const [choice, setChoice] = useState<Answer | null>(mine);
  const [error, setError] = useState<string | null>(null);
  const [saving, startTransition] = useTransition();

  // Rebuild the lists from the server data, applying my (possibly newer) local answer.
  const others = attendees.filter((a) => a.member_id !== currentUserId);
  const me = choice
    ? [{ member_id: currentUserId, response: choice, full_name: currentUserName, nickname: currentUserNickname }]
    : [];
  const all = [...others, ...me].sort((a, b) => a.full_name.localeCompare(b.full_name, "ca"));
  const yes = all.filter((a) => a.response === "yes");
  const no = all.filter((a) => a.response === "no");
  const waiting = pending.filter((p) => p.id !== currentUserId || choice === null);

  function pick(value: Answer) {
    if (closed || value === choice) return;
    const previous = choice;
    setChoice(value);
    setError(null);
    startTransition(async () => {
      const res = await setMeetingAttendance(eventId, value);
      if (res.error) {
        setChoice(previous);
        setError(res.error);
      }
    });
  }

  return (
    <Stack gap={14}>
      <div>
        <h3 style={{ fontSize: 20, marginBottom: 10 }}>{t.meetings.areYouComing}</h3>
        {closed ? (
          <div style={{ padding: "16px 20px", borderRadius: 16, background: "var(--color-surface)", boxShadow: "var(--shadow-sm)", color: "var(--color-muted-text)", fontSize: 14, textAlign: "center" }}>
            {t.meetings.closedMeeting}
          </div>
        ) : (
          <Grid cols={2} gap={10}>
            {([
              { value: "yes", label: t.meetings.willAttend, bg: "var(--color-sage-200)", color: "var(--color-sage-800)", dot: "var(--color-sage-500)" },
              { value: "no", label: t.meetings.cantAttend, bg: "var(--color-muted-bg)", color: "var(--color-muted-text)", dot: "rgba(32,30,29,.25)" },
            ] as const).map((o) => {
              const active = choice === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  disabled={saving}
                  aria-pressed={active}
                  onClick={() => pick(o.value)}
                  style={{
                    borderRadius: 999,
                    height: 52,
                    cursor: "pointer",
                    fontFamily: "var(--font-heading)",
                    fontSize: 15,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: active ? o.dot : "rgba(32,30,29,.22)",
                    background: active ? o.bg : "transparent",
                    color: active ? o.color : "var(--color-text)",
                  }}
                >
                  {o.label}
                </button>
              );
            })}
          </Grid>
        )}
        {error ? <p role="alert" style={{ margin: "8px 0 0", fontSize: 13, color: "var(--color-accent-500)" }}>{error}</p> : null}
      </div>

      <div>
        <Row align="baseline" justify="between" style={{ marginBottom: 10 }}>
          <h3 style={{ fontSize: 20, margin: 0 }}>{t.meetings.whoAttends}</h3>
          <span style={{ fontSize: 12, opacity: 0.6 }}>{t.meetings.attendCount(yes.length)}</span>
        </Row>
        <Stack gap={14}>
          <NameGroup title={t.meetings.confirmed} people={yes.map(label)} dot="var(--color-sage-500)" />
          <NameGroup title={t.meetings.declined} people={no.map(label)} dot="rgba(32,30,29,.25)" />
          <NameGroup title={t.meetings.pending} people={waiting.map((p) => label({ full_name: p.name, nickname: p.nickname }))} dot="rgba(32,30,29,.12)" />
        </Stack>
      </div>
    </Stack>
  );
}

function label(p: { full_name: string; nickname: string | null }) {
  return { primary: p.nickname ?? p.full_name, secondary: p.nickname ? p.full_name : null };
}

function NameGroup({ title, people, dot }: { title: string; people: { primary: string; secondary: string | null }[]; dot: string }) {
  return (
    <div>
      <div style={{ fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase", opacity: 0.55, marginBottom: 6 }}>
        {title} · {people.length}
      </div>
      <div className="list-card">
        {people.length === 0 ? (
          <div style={{ padding: "12px 0", fontSize: 13, opacity: 0.55 }}>{t.meetings.nobody}</div>
        ) : (
          people.map((p, i) => (
            <Row key={`${p.primary}-${i}`} gap={10} className="list-row">
              <span style={{ width: 7, height: 7, flex: "none", borderRadius: "50%", background: dot, alignSelf: "flex-start", marginTop: 6 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{p.primary}</div>
                {p.secondary ? <div style={{ fontSize: 11, opacity: 0.5 }}>{p.secondary}</div> : null}
              </div>
            </Row>
          ))
        )}
      </div>
    </div>
  );
}
