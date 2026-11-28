"use client";

import { useActionState } from "react";
import { adminSetMemberPassword, type SetPasswordState } from "@/app/(app)/membres/[id]/actions";
import { t } from "@/i18n/t";

const initial: SetPasswordState = {};

/** Board-only: set a new password for this member. */
export function AdminSetPasswordForm({ memberId }: { memberId: string }) {
  const [state, formAction, pending] = useActionState(adminSetMemberPassword.bind(null, memberId), initial);

  return (
    <div>
      <h3 style={{ fontSize: 20, marginBottom: 10 }}>{t.member.setPasswordTitle}</h3>
      <form action={formAction} className="surface-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <p style={{ margin: 0, fontSize: 13, opacity: 0.7 }}>{t.member.setPasswordHint}</p>
        <input className="input" type="password" name="password" placeholder={t.auth.newPassword} autoComplete="new-password" style={{ height: 48 }} />
        <input className="input" type="password" name="confirm" placeholder={t.auth.confirmPassword} autoComplete="new-password" style={{ height: 48 }} />
        {state.ok ? <p style={{ margin: 0, fontSize: 13, color: "var(--color-sage-800)" }}>{t.member.passwordSet}</p> : null}
        {state.error ? <p style={{ margin: 0, fontSize: 13, color: "var(--color-accent-500)" }} role="alert">{state.error}</p> : null}
        <button type="submit" className="btn btn-primary" disabled={pending} style={{ height: 48 }}>
          {pending ? t.common.loading : t.member.setPasswordButton}
        </button>
      </form>
    </div>
  );
}
