"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface CastVoteResult {
  error?: string;
}

/**
 * Cast (or toggle) the current member's vote in a poll. Whether the poll is
 * single or multiple choice, and whether it is still open, is decided by the
 * database function, not by the client.
 */
export async function castVote(eventId: string, optionId: string): Promise<CastVoteResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticat" };

  const { error } = await supabase.rpc("cast_vote", { p_event_id: eventId, p_option_id: optionId });
  if (error) return { error: error.message };

  revalidatePath(`/reunions/votacions/${eventId}`);
  revalidatePath("/bolos");
  return {};
}

/** Confirm (or decline) the current member's attendance at a meeting. */
export async function setMeetingAttendance(eventId: string, response: "yes" | "no"): Promise<{ error?: string }> {
  if (response !== "yes" && response !== "no") return { error: "Resposta no vàlida" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticat" };

  const { data: ev } = await supabase.from("events").select("kind, cancelled, starts_at").eq("id", eventId).single();
  if (!ev || ev.kind !== "event" || ev.cancelled) return { error: "No es pot respondre" };
  if (ev.starts_at && new Date(ev.starts_at) < new Date()) return { error: "L'event ja ha passat" };

  const { error } = await supabase
    .from("meeting_attendance")
    .upsert({ event_id: eventId, member_id: user.id, response }, { onConflict: "event_id,member_id" });
  if (error) return { error: error.message };

  revalidatePath(`/reunions/${eventId}`);
  revalidatePath("/bolos");
  revalidatePath("/reunions");
  return {};
}
