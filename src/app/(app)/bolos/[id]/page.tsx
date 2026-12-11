import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageContainer } from "@/components/layout/PageContainer";
import { Card } from "@/components/ui/Card";
import { Tag } from "@/components/ui/Tag";
import { MapPinIcon, ClockIcon, OrganizerIcon } from "@/components/ui/icons";
import { AddToCalendarButton } from "@/components/bolos/AddToCalendarButton";
import { AttendancePicker } from "@/components/bolos/AttendancePicker";
import { SignupList } from "@/components/bolos/SignupList";
import { CommentSection } from "@/components/bolos/CommentSection";
import { BoloSummary, BoloAdminSummary, type SummaryCell } from "@/components/bolos/BoloAdminSummary";
import { BoloAttendanceAdmin } from "@/components/bolos/BoloAttendanceAdmin";
import { BoloFocEditor } from "@/components/bolos/BoloFocEditor";
import { BoloSuitsEditor } from "@/components/bolos/BoloSuitsEditor";
import { AdminOnly } from "@/components/ui/AdminOnly";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getEvent, getBoloSignups, getComments, getMyBoloResponse, getEventOptions, getMyOptionResponses } from "@/lib/data/events";
import { listMembers } from "@/lib/data/members";
import { eventDetailHref, RESPONSE_META, KIND_META } from "@/lib/domain/events";
import { googleCalendarUrl } from "@/lib/calendar/ics";
import { formatLongDate, formatTime } from "@/lib/utils/dates";
import { t } from "@/i18n/t";
import { Row, Stack } from "@/components/ui/Layout";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function BoloDetailPage({ params }: PageProps) {
  const { id } = await params;
  const profile = await requireProfile();
  const supabase = await createClient();

  const event = await getEvent(supabase, id);
  if (!event) notFound();
  // Meetings / polls have their own detail routes.
  if (event.kind !== "bolo") redirect(eventDetailHref(event.id, event.kind));

  const [signups, comments, mine, { data: activeMembers }, allMembers, eventOptions, myOptionResponses] = await Promise.all([
    getBoloSignups(supabase, id),
    getComments(supabase, id),
    getMyBoloResponse(supabase, id, profile.id),
    supabase.from("profiles").select("id, full_name, nickname").in("member_status", ["active", "active_without_quota"]).order("full_name"),
    profile.is_admin ? listMembers(supabase) : Promise.resolve([]),
    getEventOptions(supabase, id),
    getMyOptionResponses(supabase, id, profile.id),
  ]);

  const totalMembers = activeMembers?.length ?? 0;
  // Active members who haven't answered yet.
  const respondedIds = new Set(signups.map((s) => s.member_id));
  const noResponseNames = (activeMembers ?? [])
    .filter((m) => !respondedIds.has(m.id))
    .map((m) => (m.nickname ? `${m.full_name} «${m.nickname}»` : m.full_name));
  const noResponseCell: SummaryCell = {
    label: t.responses.noResponse,
    value: String(noResponseNames.length),
    bg: "var(--color-surface)",
    color: "var(--color-muted-text)",
    names: noResponseNames,
  };

  // Admin summary counts by response.
  const by = (r: string) => signups.filter((s) => s.response === r).length;
  const cars = signups.filter((s) => s.brings_car).length;
  const hasRoles = event.allowed_roles.length > 0;
  const hasDiables = event.allowed_roles.includes("diable");
  const carsCell: SummaryCell = { label: "Cotxes", value: String(cars), bg: "var(--color-sage-100)", color: "var(--color-sage-800)" };
  const summaryCells: SummaryCell[] = hasRoles
    ? [
        { label: t.responses.diable,    value: String(by("diable")),    bg: RESPONSE_META.diable.bg,    color: RESPONSE_META.diable.color },
        { label: t.responses.tabaler,   value: String(by("tabaler")),   bg: RESPONSE_META.tabaler.bg,   color: RESPONSE_META.tabaler.color },
        { label: t.responses.supporter, value: String(by("supporter")), bg: RESPONSE_META.supporter.bg, color: RESPONSE_META.supporter.color },
        { label: t.responses.no,        value: String(by("no")),        bg: RESPONSE_META.no.bg,        color: RESPONSE_META.no.color },
        noResponseCell,
        ...(event.ask_cars ? [carsCell] : []),
      ]
    : [
        { label: t.responses.si,  value: String(by("si")),  bg: RESPONSE_META.si.bg,  color: RESPONSE_META.si.color },
        { label: t.responses.no,  value: String(by("no")),  bg: RESPONSE_META.no.bg,  color: RESPONSE_META.no.color },
        noResponseCell,
        ...(event.ask_cars ? [carsCell] : []),
      ];

  const icsHref = `/api/events/${event.id}/ics`;
  const googleHref = event.starts_at
    ? googleCalendarUrl({ uid: event.id, title: event.title, description: event.description ?? undefined, location: event.location ?? undefined, start: event.starts_at })
    : "#";

  return (
    <>
      <PageHeader
        kicker={event.starts_at ? formatLongDate(event.starts_at) : KIND_META.bolo.label}
        title={event.title}
        showBack
        userName={profile.full_name}
      />
      <PageContainer>
        <Stack gap={20}>
          {/* Info card */}
          <Card style={{ padding: 18, gap: 10 }}>
            <Row gap={10} wrap>
              <Tag variant="accent">{KIND_META.bolo.label}</Tag>
              {event.starts_at ? <Tag variant="neutral">{formatLongDate(event.starts_at)}</Tag> : null}
            </Row>
            <Stack gap={8} style={{ marginTop: 4 }}>
              {event.location ? (
                <InfoRow icon={<MapPinIcon size={18} stroke="var(--color-accent-500)" />} title={event.location} note={event.place_note} />
              ) : null}
              {event.starts_at ? (
                <InfoRow icon={<ClockIcon size={18} stroke="var(--color-accent-500)" />} title={`${formatTime(event.starts_at)} h`} note={event.time_note} />
              ) : null}
              {event.organizer ? (
                <InfoRow icon={<OrganizerIcon size={18} stroke="var(--color-accent-500)" />} title={t.boloDetail.organizedBy} note={event.organizer} />
              ) : null}
            </Stack>
            {event.description ? (
              <div
                className="rich-content"
                style={{ margin: "8px 0 0" }}
                dangerouslySetInnerHTML={{ __html: event.description }}
              />
            ) : null}
            {event.starts_at ? (
              <div style={{ marginTop: 4 }}>
                <AddToCalendarButton icsHref={icsHref} googleHref={googleHref} variant="button" />
              </div>
            ) : null}
          </Card>

          

          <AttendancePicker
            eventId={event.id}
            allowedRoles={event.allowed_roles}
            askCars={event.ask_cars}
            initialResponse={mine?.response ?? null}
            initialCar={mine?.brings_car ?? false}
            eventOptions={eventOptions}
            initialOptionResponses={myOptionResponses}
            allowMultipleOptions={event.allow_multiple_options}
            closed={event.cancelled || (event.starts_at ? new Date(event.starts_at) < new Date() : false)}
          />

          {event.map_url ? (
            <div>
              <h3 style={{ fontSize: 20, marginBottom: 10 }}>{t.boloDetail.route}</h3>
              <a href={event.map_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ height: 44 }}>
                Obre el recorregut
              </a>
            </div>
          ) : null}

          <BoloSummary cells={summaryCells} />

          <SignupList signups={signups} total={totalMembers} />

          <CommentSection eventId={event.id} comments={comments} />

          {profile.is_admin ? (
            <AdminOnly>
              <BoloAdminSummary eventId={event.id} />
              <BoloAttendanceAdmin
                eventId={event.id}
                allowedRoles={event.allowed_roles}
                allMembers={allMembers}
                signups={signups}
              />
              {/* Fire sheet and suits only make sense when members can sign up as diable. */}
              {hasDiables ? (
                <>
                  <BoloFocEditor
                    eventId={event.id}
                    defaultTitle={event.title}
                    memberNames={allMembers.map((m) => m.full_name)}
                    diableNames={signups.filter((s) => s.response === "diable").map((s) => s.full_name)}
                  />
                  <BoloSuitsEditor eventId={event.id} signups={signups} defaultTitle={event.title} />
                </>
              ) : null}
            </AdminOnly>
          ) : null}
        </Stack>
      </PageContainer>
    </>
  );
}

function InfoRow({ icon, title, note }: { icon: React.ReactNode; title: string; note?: string | null }) {
  return (
    <Row gap={10} align="start" style={{ fontSize: 14 }}>
      <span style={{ marginTop: 2, flex: "none" }}>{icon}</span>
      <div className="break-anywhere" style={{ minWidth: 0 }}>
        <strong>{title}</strong>
        {note ? <div style={{ opacity: 0.6, fontSize: 13 }}>{note}</div> : null}
      </div>
    </Row>
  );
}
