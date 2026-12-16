import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { eventDetailHref } from "@/lib/domain/events";
import { sendEmail } from "./resend";
import { renderNewEventEmail, type EventEmailInfo } from "./templates";

/** Every member's email (service role: bypasses RLS to read the full roster). */
async function allMemberEmails(excludeEmail?: string): Promise<string[]> {
  const admin = createServiceRoleClient();
  const { data } = await admin.from("profiles").select("email").in("member_status", ["active", "active_without_quota"]);
  return (data ?? [])
    .map((r) => r.email)
    .filter((e): e is string => Boolean(e) && e !== excludeEmail);
}

/** Event data the emails show (title, date, place) plus the link to its page. */
export async function loadEventEmailInfo(eventId: string): Promise<EventEmailInfo | null> {
  const admin = createServiceRoleClient();
  const { data: event } = await admin
    .from("events")
    .select("kind, title, starts_at, location, place_note, time_note")
    .eq("id", eventId)
    .single();
  if (!event) return null;
  return {
    kind: event.kind,
    title: event.title,
    url: `${process.env.SITE_URL ?? ""}${eventDetailHref(eventId, event.kind)}`,
    startsAt: event.starts_at,
    location: event.location,
    placeNote: event.place_note,
    timeNote: event.time_note,
  };
}

/**
 * Notify all members that an admin created a new bolo / reunió / votació.
 * No-ops safely when EMAILS_ENABLED is false (handled inside sendEmail).
 */
export async function notifyNewEvent(params: { eventId: string; creatorEmail?: string }): Promise<void> {
  const info = await loadEventEmailInfo(params.eventId);
  if (!info) return;
  const { subject, html, text } = renderNewEventEmail(info);
  const recipients = await allMemberEmails(params.creatorEmail);
  await sendEmail({ to: recipients, subject, html, text });
}
