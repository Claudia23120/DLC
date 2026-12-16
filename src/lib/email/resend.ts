import { Resend } from "resend";

/**
 * Thin Resend wrapper with a global feature flag. Until a sending domain is
 * verified in Resend, set EMAILS_ENABLED=false: sends are skipped and logged
 * instead, so the rest of the app works unchanged. Flip the flag (no code
 * changes) once the domain is verified.
 */
const EMAILS_ENABLED = process.env.EMAILS_ENABLED === "true";

export interface SendEmailInput {
  to: string[];
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({ to, subject, html, text }: SendEmailInput): Promise<void> {
  if (to.length === 0) return;

  // Test mode: EMAIL_TEST_TO=you@example.com sends everything only to that
  // address (comma-separated for several), whoever the real recipients are.
  const testTo = process.env.EMAIL_TEST_TO?.split(",").map((e) => e.trim()).filter(Boolean);
  if (testTo?.length) {
    console.info(`[email:test] Redirecting ${to.length} recipient(s) to ${testTo.join(", ")}.`);
    to = testTo;
  }

  if (!EMAILS_ENABLED) {
    console.info(
      `[email:disabled] Would send "${subject}" to ${to.length} recipient(s). ` +
        "Set EMAILS_ENABLED=true after verifying the Resend domain.",
    );
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.error("[email] RESEND_API_KEY or EMAIL_FROM missing; skipping send.");
    return;
  }

  const resend = new Resend(apiKey);
  const replyTo = process.env.EMAIL_REPLY_TO;

  // One email per recipient (Resend batch API, max 100 per call): nobody sees
  // anybody else's address, and the sender address never has to be a mailbox.
  // Resend allows 2 requests per second, hence the pause between batches.
  const BATCH = 100;
  for (let i = 0; i < to.length; i += BATCH) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, 600));
    const batch = to.slice(i, i + BATCH);
    const { error } = await resend.batch.send(
      batch.map((recipient) => ({ from, to: recipient, replyTo, subject, html, text })),
    );
    if (error) console.error("[email] Resend error:", error);
  }
}
