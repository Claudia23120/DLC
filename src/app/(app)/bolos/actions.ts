"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminContext } from "@/lib/auth/session";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createEvent } from "@/lib/data/events";
import { loadEventEmailInfo, notifyNewEvent } from "@/lib/email/notify";
import { sendEmail } from "@/lib/email/resend";
import { renderReminderEmail } from "@/lib/email/templates";
import { madridDateTimeToISO } from "@/lib/utils/dates";
import { eventDetailHref } from "@/lib/domain/events";
import { t } from "@/i18n/t";
import type { BoloResponse, EventKind, MemberRole } from "@/types/database";

/** Set (or change) the current member's response to a bolo. */
export async function setBoloAttendance(
  eventId: string,
  response: BoloResponse,
  bringsCar: boolean,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const [{ data: profile }, { data: ev }] = await Promise.all([
    supabase.from("profiles").select("sizes").eq("id", user.id).single(),
    supabase.from("events").select("cancelled, starts_at").eq("id", eventId).single(),
  ]);
  if (!ev || ev.cancelled || (ev.starts_at && new Date(ev.starts_at) < new Date())) return;

  await supabase.from("bolo_attendance").upsert(
    {
      event_id: eventId,
      member_id: user.id,
      response,
      brings_car: response === "no" ? false : bringsCar,
      size_snapshot: response === "no" ? null : (profile?.sizes ?? null),
    },
    { onConflict: "event_id,member_id" },
  );

  revalidatePath(`/bolos/${eventId}`);
  revalidatePath("/bolos");
}

/** Post a comment on an event (bolo, meeting or poll). */
export async function addComment(eventId: string, body: string): Promise<void> {
  const text = body.trim();
  if (!text) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("comments").insert({ event_id: eventId, member_id: user.id, body: text });

  // Revalidate whichever detail route this event lives on.
  const { data: event } = await supabase.from("events").select("kind").eq("id", eventId).single();
  if (event) revalidatePath(eventDetailHref(eventId, event.kind));
}

export interface CreateEventState {
  error?: string;
}

/** Admin: create a bolo / reunió / votació, then notify all members. */
export async function createEventAction(
  _prev: CreateEventState,
  formData: FormData,
): Promise<CreateEventState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.auth.genericError };

  // Guarded by RLS too, but fail fast for a clear message.
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin, email")
    .eq("id", user.id)
    .single();
  if (!profile?.is_admin) return { error: t.auth.genericError };

  const kind = String(formData.get("kind") ?? "bolo") as EventKind;
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Cal un títol." };

  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const startsAt = madridDateTimeToISO(date, time);

  let newId: string;
  try {
    if (kind === "bolo") {
      const roles = (["diable", "tabaler", "supporter"] as MemberRole[]).filter(
        (r) => formData.get(`role_${r}`) === "on",
      );
      const event = await createEvent(supabase, {
        kind,
        title,
        startsAt,
        location: String(formData.get("location") ?? "") || null,
        placeNote: String(formData.get("place_note") ?? "") || null,
        organizer: String(formData.get("organizer") ?? "") || null,
        description: String(formData.get("description") ?? "") || null,
        mapUrl: String(formData.get("map_url") ?? "") || null,
        askCars: formData.get("ask_cars") === "on",
        askSizes: formData.get("ask_sizes") === "on",
        allowedRoles: roles,
        allowMultipleOptions: formData.get("allow_multiple_options") === "on",
        createdBy: user.id,
      });
      newId = event.id;

      const customOptions = formData.getAll("custom_option").map(String).filter((o) => o.trim());
      if (customOptions.length) {
        await supabase.from("event_options").insert(
          customOptions.map((label, position) => ({ event_id: newId, label: label.trim(), kind: "boolean" as const, position })),
        );
      }
    } else if (kind === "event") {
      const event = await createEvent(supabase, {
        kind,
        title,
        startsAt,
        location: String(formData.get("location") ?? "") || null,
        agenda: String(formData.get("agenda") ?? "") || null,
        affects: String(formData.get("affects") ?? "") || null,
        createdBy: user.id,
      });
      newId = event.id;
    } else {
      const options = formData.getAll("option").map(String).filter((o) => o.trim());
      const closes = String(formData.get("closes_at") ?? "");
      const event = await createEvent(supabase, {
        kind,
        title,
        startsAt: null,
        description: String(formData.get("description") ?? "") || null,
        closesAt: closes ? new Date(closes).toISOString() : null,
        pollOptions: options,
        allowMultipleVotes: formData.get("allow_multiple_votes") === "on",
        secretVote: formData.get("secret_vote") === "on",
        createdBy: user.id,
      });
      newId = event.id;
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : t.auth.genericError };
  }

  if (formData.get("send_email") === "on") {
    await notifyNewEvent({ eventId: newId, creatorEmail: profile.email ?? undefined });
  }

  revalidatePath("/bolos");
  redirect(eventDetailHref(newId, kind));
}

/** Admin: set any member's attendance (or remove it with response=null). */
export async function adminSetBoloAttendance(
  eventId: string,
  memberId: string,
  response: BoloResponse | null,
): Promise<void> {
  if (!(await getAdminContext())) return;

  // RLS only lets a member write their own row, so the admin write goes through
  // the service role (the admin check above is the authorization).
  const admin = createServiceRoleClient();
  if (response === null) {
    const { error } = await admin.from("bolo_attendance").delete()
      .eq("event_id", eventId).eq("member_id", memberId);
    if (error) console.error("adminSetBoloAttendance delete", error);
  } else {
    const { data: target } = await admin.from("profiles").select("sizes").eq("id", memberId).single();
    const { error } = await admin.from("bolo_attendance").upsert(
      {
        event_id: eventId,
        member_id: memberId,
        response,
        brings_car: false,
        size_snapshot: response === "no" ? null : (target?.sizes ?? null),
      },
      { onConflict: "event_id,member_id" },
    );
    if (error) console.error("adminSetBoloAttendance upsert", error);
  }
  revalidatePath(`/bolos/${eventId}`);
  revalidatePath("/bolos");
}

/** Replace the current member's selected options for a bolo (single or multi-select). */
export async function setOptionSelections(
  eventId: string,
  selectedOptionIds: string[],
): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase.rpc("set_option_selections", {
    p_event_id: eventId,
    p_option_ids: selectedOptionIds,
  });
  if (error) console.error("setOptionSelections", error);

  revalidatePath(`/bolos/${eventId}`);
}

/** Admin: add a custom option to a bolo. */
export async function saveEventOption(
  eventId: string,
  label: string,
  kind: "boolean" | "text" = "boolean",
): Promise<void> {
  const ctx = await getAdminContext();
  if (!ctx) return;
  const { supabase } = ctx;

  const { data: last } = await supabase
    .from("event_options")
    .select("position")
    .eq("event_id", eventId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  await supabase.from("event_options").insert({
    event_id: eventId,
    label: label.trim(),
    kind,
    position: (last?.position ?? -1) + 1,
  });

  revalidatePath(`/bolos/${eventId}`);
}

/** Admin: delete a custom option (cascades responses). */
export async function deleteEventOption(optionId: string, eventId: string): Promise<void> {
  const ctx = await getAdminContext();
  if (!ctx) return;
  const { supabase } = ctx;

  await supabase.from("event_options").delete().eq("id", optionId);

  revalidatePath(`/bolos/${eventId}`);
}

/** Admin: email members who have not yet responded to a bolo, event or poll. */
export async function remindPending(eventId: string): Promise<void> {
  const ctx = await getAdminContext();
  if (!ctx) return;

  const info = await loadEventEmailInfo(eventId);
  if (!info) return;

  // Who already answered depends on the kind of event.
  const answeredTable = {
    bolo: "bolo_attendance",
    event: "meeting_attendance",
    votacio: "poll_votes",
  } as const;

  // Service role: read the full roster + responses.
  const admin = createServiceRoleClient();
  const [{ data: members }, { data: answered }] = await Promise.all([
    admin.from("profiles").select("id, email").in("member_status", ["active", "active_without_quota"]),
    admin.from(answeredTable[info.kind]).select("member_id").eq("event_id", eventId),
  ]);

  const answeredIds = new Set((answered ?? []).map((r) => r.member_id));
  const pending = (members ?? [])
    .filter((m) => !answeredIds.has(m.id))
    .map((m) => m.email)
    .filter((e): e is string => Boolean(e));

  const { subject, html, text } = renderReminderEmail(info);
  await sendEmail({ to: pending, subject, html, text });

  revalidatePath(`/bolos/${eventId}`);
}
