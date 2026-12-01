"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import { t } from "@/i18n/t";

export interface ChangePasswordState {
  error?: string;
  ok?: boolean;
  /** Timestamp of the save, so the "updated" alert re-appears on each one. */
  at?: number;
}

export interface ProfileFormState {
  error?: string;
  ok?: boolean;
  at?: number;
}

/**
 * Update the current member's own profile. Privileged columns (board position,
 * roles, counters) are protected by RLS + the guard trigger, so only editable
 * fields are sent here.
 */
export async function updateProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.auth.genericError };

  const str = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v.length ? v : null;
  };

  // Sizes and gear are JSON blobs assembled from the form.
  const sizes = {
    casaca: str("size_casaca"),
    pantalo: str("size_pantalo"),
    tabaler: str("size_tabaler"),
    own_suit_foc: formData.get("own_suit_foc") === "on",
    own_suit_tabaler: formData.get("own_suit_tabaler") === "on",
  };
  const gear = {
    guants: formData.get("gear_guants") === "on",
    ulleres: formData.get("gear_ulleres") === "on",
  };

  const padriFocId = str("padri_foc_id");
  const padriTabalId = str("padri_tabal_id");

  // joined_date is protected by the guard trigger, so it needs the service role.
  // Only touch it when it actually changed, and run both writes in parallel.
  const rawDate = String(formData.get("joined_date") ?? "").trim();
  const newJoined = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const currentJoined = String(formData.get("joined_date_current") ?? "");
  const joinedChanged = newJoined !== null && newJoined !== currentJoined;

  const [{ error }, joinedResult] = await Promise.all([
    supabase
      .from("profiles")
      .update({
        full_name: str("full_name") ?? "",
        nickname: str("nickname"),
        phone: str("phone"),
        nif: str("nif"),
        birth_date: str("birth_date") ?? null,
        emergency_contact: str("emergency_contact"),
        medical_notes: str("medical_notes"),
        bio: str("bio"),
        sizes,
        gear_needs: gear,
        padri_foc_id: padriFocId,
        padri_tabal_id: padriTabalId,
      })
      .eq("id", user.id),
    joinedChanged
      ? createServiceRoleClient().from("profiles").update({ joined_date: newJoined }).eq("id", user.id)
      : Promise.resolve({ error: null }),
  ]);

  if (error) {
    console.error("[updateProfile] Supabase error:", JSON.stringify(error));
    return { error: t.auth.genericError };
  }
  if (joinedResult.error) console.error("[updateProfile] joined_date error:", JSON.stringify(joinedResult.error));

  revalidatePath("/perfil");
  return { ok: true, at: Date.now() };
}

export async function updateAvatarUrl(
  avatarUrl: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: t.auth.genericError };

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", user.id);

  if (error) return { error: t.auth.genericError };

  revalidatePath("/perfil");
  return {};
}

export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!password) return { error: t.auth.genericError };
  if (password !== confirm) return { error: t.auth.passwordMismatch };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: t.auth.genericError };

  return { ok: true, at: Date.now() };
}
