"use client";

import { useCallback, useMemo, useState } from "react";
import { usePersistedState } from "@/lib/hooks/usePersistedState";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { usePagination } from "@/lib/hooks/usePagination";
import { EventCard } from "./EventCard";
import { CalendarMonth } from "./CalendarMonth";
import { CreateEventModal } from "./CreateEventModal";
import { CommissionsList } from "@/components/commissions/CommissionsList";
import { isPast } from "@/lib/utils/dates";
import { t } from "@/i18n/t";
import type { EventListItem } from "@/lib/data/events";
import type { CommissionWithMembers } from "@/lib/data/commissions";
import type { EventKind } from "@/types/database";
import type { BirthdayItem } from "./CalendarMonth";
import { Stack } from "@/components/ui/Layout";

type View = "llista" | "calendari" | "historic" | "comissions";
type Filter = "Tot" | "bolo" | "event" | "votacio";

/** Relevant date used to decide upcoming vs. past. */
function relevantDate(e: EventListItem): string | null {
  return e.kind === "votacio" ? e.closes_at : e.starts_at;
}

export function BolosView({
  events,
  isAdmin,
  birthdays = [],
  commissionsYear,
  commissionsFirstYear,
  commissions,
  currentUserId,
}: {
  events: EventListItem[];
  isAdmin: boolean;
  birthdays?: BirthdayItem[];
  commissionsYear: number;
  commissionsFirstYear: number;
  commissions: CommissionWithMembers[];
  currentUserId: string;
}) {
  const [view, setView] = usePersistedState<View>("bolos-view", "llista");
  const [filter, setFilter] = usePersistedState<Filter>("bolos-filter", "Tot");
  const [search, setSearch] = usePersistedState("bolos-search", "");
  const [createOpen, setCreateOpen] = useState(false);

  const filterChips: { value: Filter; label: string }[] = [
    { value: "Tot", label: t.bolos.filterAll },
    { value: "bolo", label: t.bolos.filterBolos },
    { value: "event", label: t.bolos.filterMeetings },
    { value: "votacio", label: t.bolos.filterPolls },
  ];

  const byFilter = useCallback(
    (e: EventListItem) => filter === "Tot" || e.kind === (filter as EventKind),
    [filter],
  );

  const upcoming = useMemo(
    () => events.filter((e) => !isPast(relevantDate(e))).filter(byFilter),
    [events, byFilter],
  );

  const history = useMemo(
    () =>
      events
        .filter((e) => isPast(relevantDate(e)))
        .filter(byFilter)
        .filter((e) => e.title.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => (relevantDate(b) ?? "") > (relevantDate(a) ?? "") ? 1 : -1),
    [events, byFilter, search],
  );

  const historyPag = usePagination(history, 15, filter + search);

  return (
    <Stack gap={14}>
      <SegmentedControl
        options={[
          { value: "llista", label: t.bolos.tabList },
          { value: "calendari", label: t.bolos.tabCalendar },
          { value: "historic", label: t.bolos.tabHistory },
          { value: "comissions", label: t.bolos.tabCommissions },
        ]}
        value={view}
        onChange={setView}
      />

      {view === "llista" ? (
        <>
          <FilterChips chips={filterChips} value={filter} onChange={setFilter} />

          {isAdmin ? (
            <button type="button" className="btn btn-primary btn-block" onClick={() => setCreateOpen(true)} style={{ height: 48 }}>
              {t.bolos.create}
            </button>
          ) : null}

          <div className="event-grid">
            {upcoming.length === 0 ? (
              <p className="text-muted">{t.common.empty}</p>
            ) : (
              upcoming.map((e) => <EventCard key={e.id} event={e} />)
            )}
          </div>
        </>
      ) : null}

      {view === "calendari" ? <CalendarMonth events={events} birthdays={birthdays} /> : null}

      {view === "historic" ? (
        <>
          <FilterChips chips={filterChips} value={filter} onChange={setFilter} />
          <Input
            placeholder={t.bolos.searchHistory}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ height: 46, marginBottom: 4 }}
          />
          <div className="event-grid">
            {history.length === 0 ? (
              <p className="text-muted">{t.common.empty}</p>
            ) : (
              historyPag.pageItems.map((e) => <EventCard key={e.id} event={e} />)
            )}
          </div>
          <Pagination {...historyPag} onPrev={historyPag.prev} onNext={historyPag.next} />
        </>
      ) : null}

      {view === "comissions" ? (
        <CommissionsList
          currentYear={commissionsYear}
          firstYear={commissionsFirstYear}
          commissions={commissions}
          currentUserId={currentUserId}
        />
      ) : null}

      {isAdmin ? <CreateEventModal open={createOpen} onClose={() => setCreateOpen(false)} /> : null}
    </Stack>
  );
}

function FilterChips<T extends string>({
  chips,
  value,
  onChange,
}: {
  chips: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="chip-row">
      {chips.map((c) => (
        <button key={c.value} type="button" className="chip" aria-pressed={value === c.value} onClick={() => onChange(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
