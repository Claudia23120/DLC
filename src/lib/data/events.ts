import "server-only";
import type { Database, EventKind, BoloResponse } from "@/types/database";

export type EventOption = Database["public"]["Tables"]["event_options"]["Row"];
import type { EventCounts } from "@/lib/domain/events";
import type { createClient } from "@/lib/supabase/server";

// The exact typed client returned by our server helper (keeps generics aligned).
type DB = Awaited<ReturnType<typeof createClient>>;

export type EventRow = Database["public"]["Tables"]["events"]["Row"];

/** Light type used in all list views (bolos, reunions, junta). */
export interface EventListItem {
  id: string;
  kind: EventKind;
  title: string;
  starts_at: string | null;
  closes_at: string | null;
  location: string | null;
  cancelled: boolean;
  allowed_roles: string[];
  counts: EventCounts;
  myResponse: BoloResponse | null;
}

const LIST_COLS = "id, kind, title, starts_at, closes_at, location, cancelled, allowed_roles";

const EMPTY_COUNTS = (id: string): EventCounts => ({
  event_id: id,
  signup_count: 0,
  confirmed_count: 0,
  vote_count: 0,
});

/** Light query: only the columns needed for list views (no description, agenda, etc.). */
export async function listEventsLight(supabase: DB, userId: string): Promise<EventListItem[]> {
  const [{ data: events }, { data: counts }, { data: mine }] = await Promise.all([
    supabase.from("events").select(LIST_COLS).order("starts_at", { ascending: true }),
    supabase.from("event_counts").select("*"),
    supabase.from("bolo_attendance").select("event_id, response").eq("member_id", userId),
  ]);

  const countsById = new Map<string, EventCounts>(
    (counts ?? []).map((c) => [c.event_id as string, c as EventCounts]),
  );
  const responseById = new Map<string, BoloResponse>(
    (mine ?? []).map((m) => [m.event_id, m.response as BoloResponse]),
  );

  return (events ?? []).map((e) => ({
    ...(e as unknown as EventListItem),
    counts: countsById.get(e.id) ?? EMPTY_COUNTS(e.id),
    myResponse: responseById.get(e.id) ?? null,
  }));
}

/** A single event row, or null. */
export async function getEvent(supabase: DB, id: string): Promise<EventRow | null> {
  const { data } = await supabase.from("events").select("*").eq("id", id).single();
  return data;
}

export interface Signup {
  member_id: string;
  response: BoloResponse;
  brings_car: boolean;
  car_seats: number | null;
  needs: string[];
  /** Labels of the extra options (e.g. "Actor") this member ticked. */
  options: string[];
  full_name: string;
  nickname: string | null;
  sizes: { pantalo?: string; casaca?: string; tabaler?: string };
  /** Has their own fire suit (no club suit needed). */
  own_suit_foc: boolean;
  /** Needs club gloves / goggles. */
  gear: { guants: boolean; ulleres: boolean };
}

/** Everyone who has responded to a bolo, with their profile basics. */
export async function getBoloSignups(supabase: DB, eventId: string): Promise<Signup[]> {
  const [{ data }, { data: picked }] = await Promise.all([
    supabase
      .from("bolo_attendance")
      .select("member_id, response, brings_car, car_seats, needs, profiles!inner(full_name, nickname, sizes, gear_needs)")
      .eq("event_id", eventId),
    supabase
      .from("bolo_attendance_responses")
      .select("member_id, value, event_options!inner(label, position)")
      .eq("event_id", eventId),
  ]);

  // Boolean options a member ticked, in the order the options are defined.
  const optionsByMember = new Map<string, { label: string; position: number }[]>();
  for (const r of picked ?? []) {
    if (r.value !== "true") continue;
    const opt = r.event_options as unknown as { label: string; position: number };
    optionsByMember.set(r.member_id, [...(optionsByMember.get(r.member_id) ?? []), opt]);
  }

  return (data ?? []).map((row) => ({
    member_id: row.member_id,
    response: row.response as BoloResponse,
    brings_car: row.brings_car,
    car_seats: row.car_seats,
    needs: row.needs ?? [],
    options: (optionsByMember.get(row.member_id) ?? []).sort((a, b) => a.position - b.position).map((o) => o.label),
    ...toSignupProfile(
      row.profiles as unknown as {
        full_name: string;
        nickname: string | null;
        sizes: Record<string, unknown>;
        gear_needs: Record<string, unknown> | null;
      },
    ),
  }));
}

/** The profile-derived part of a Signup (name, sizes, gear). */
export type SignupProfile = Pick<Signup, "full_name" | "nickname" | "sizes" | "own_suit_foc" | "gear">;

export function toSignupProfile(profile: {
  full_name: string;
  nickname: string | null;
  sizes: Record<string, unknown> | null;
  gear_needs: Record<string, unknown> | null;
}): SignupProfile {
  const gear = profile.gear_needs ?? {};
  const s = profile.sizes ?? {};
  return {
    full_name: profile.full_name,
    nickname: profile.nickname,
    sizes: {
      pantalo: typeof s.pantalo === "string" ? s.pantalo : undefined,
      casaca: typeof s.casaca === "string" ? s.casaca : undefined,
      tabaler: typeof s.tabaler === "string" ? s.tabaler : undefined,
    },
    own_suit_foc: s.own_suit_foc === true,
    gear: { guants: gear.guants === true, ulleres: gear.ulleres === true },
  };
}

/** The current member's response to a bolo, or null. */
export async function getMyBoloResponse(
  supabase: DB,
  eventId: string,
  userId: string,
): Promise<{ response: BoloResponse; brings_car: boolean } | null> {
  const { data } = await supabase
    .from("bolo_attendance")
    .select("response, brings_car")
    .eq("event_id", eventId)
    .eq("member_id", userId)
    .maybeSingle();
  return data ? { response: data.response as BoloResponse, brings_car: data.brings_car } : null;
}

export interface CommentItem {
  id: string;
  body: string;
  created_at: string;
  author_name: string;
}

/** Comments on an event (bolo, meeting or poll), oldest first. */
export async function getComments(supabase: DB, eventId: string): Promise<CommentItem[]> {
  const { data } = await supabase
    .from("comments")
    .select("id, body, created_at, profiles(full_name)")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });

  return (data ?? []).map((row) => {
    const profile = row.profiles as unknown as { full_name: string } | null;
    return {
      id: row.id,
      body: row.body,
      created_at: row.created_at,
      author_name: profile?.full_name ?? "—",
    };
  });
}

/** Custom options defined for a bolo (ordered by position). */
export async function getEventOptions(supabase: DB, eventId: string): Promise<EventOption[]> {
  const { data } = await supabase
    .from("event_options")
    .select("*")
    .eq("event_id", eventId)
    .order("position", { ascending: true });
  return data ?? [];
}

/** The current member's custom option responses for a bolo (optionId → value). */
export async function getMyOptionResponses(
  supabase: DB,
  eventId: string,
  userId: string,
): Promise<Record<string, string>> {
  const { data } = await supabase
    .from("bolo_attendance_responses")
    .select("option_id, value")
    .eq("event_id", eventId)
    .eq("member_id", userId);
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    out[row.option_id] = row.value ?? "";
  }
  return out;
}

export interface CreateEventInput {
  kind: EventKind;
  title: string;
  startsAt: string | null;
  location?: string | null;
  organizer?: string | null;
  description?: string | null;
  placeNote?: string | null;
  mapUrl?: string | null;
  askCars?: boolean;
  askSizes?: boolean;
  allowedRoles?: ("diable" | "tabaler" | "supporter")[];
  allowMultipleOptions?: boolean;
  allowMultipleVotes?: boolean;
  secretVote?: boolean;
  agenda?: string | null;
  affects?: string | null;
  closesAt?: string | null;
  pollOptions?: string[];
  createdBy: string;
}

/** Insert an event (+ poll options for a votació) and return the new row. */
export async function createEvent(supabase: DB, input: CreateEventInput): Promise<EventRow> {
  const { data, error } = await supabase
    .from("events")
    .insert({
      kind: input.kind,
      title: input.title,
      starts_at: input.startsAt,
      location: input.location ?? null,
      organizer: input.organizer ?? null,
      description: input.description ?? null,
      place_note: input.placeNote ?? null,
      map_url: input.mapUrl ?? null,
      ask_cars: input.askCars ?? true,
      ask_sizes: input.askSizes ?? true,
      allowed_roles: input.allowedRoles ?? [],
      allow_multiple_options: input.allowMultipleOptions ?? false,
      allow_multiple_votes: input.allowMultipleVotes ?? false,
      secret_vote: input.secretVote ?? false,
      agenda: input.agenda ?? null,
      affects: input.affects ?? null,
      closes_at: input.closesAt ?? null,
      created_by: input.createdBy,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "No s'ha pogut crear l'esdeveniment");
  }

  if (input.kind === "votacio" && input.pollOptions?.length) {
    const rows = input.pollOptions
      .map((label, position) => ({ event_id: data.id, label: label.trim(), position }))
      .filter((r) => r.label.length > 0);
    if (rows.length) {
      await supabase.from("poll_options").insert(rows);
    }
  }

  return data;
}

export interface MeetingAttendee {
  member_id: string;
  response: "yes" | "no";
  full_name: string;
  nickname: string | null;
}

/** Everyone who has answered a meeting ("reunió"), with their names. */
export async function getMeetingAttendance(supabase: DB, eventId: string): Promise<MeetingAttendee[]> {
  const { data } = await supabase
    .from("meeting_attendance")
    .select("member_id, response, profiles!inner(full_name, nickname)")
    .eq("event_id", eventId);

  return (data ?? [])
    .map((row) => {
      const p = row.profiles as unknown as { full_name: string; nickname: string | null };
      return {
        member_id: row.member_id,
        response: row.response as "yes" | "no",
        full_name: p.full_name,
        nickname: p.nickname,
      };
    })
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "ca"));
}
