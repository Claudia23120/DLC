import { t } from "@/i18n/t";
import { formatLongDate, formatTime } from "@/lib/utils/dates";
import type { EventKind } from "@/types/database";

/** What the email shows about the event, besides its title. */
export interface EventEmailInfo {
  kind: EventKind;
  title: string;
  url: string;
  startsAt?: string | null;
  location?: string | null;
  placeNote?: string | null;
  timeNote?: string | null;
}

const PUBLIC_SITE_URL = "https://in.diablesdelescorts.cat";

type DetailRow = { label: string; value: string };

function subjectFor(kind: EventKind, title: string): string {
  switch (kind) {
    case "bolo":
      return t.emails.newBoloSubject(title);
    case "event":
      return t.emails.newMeetingSubject(title);
    case "votacio":
      return t.emails.newPollSubject(title);
  }
}

function bodyFor(kind: EventKind): string {
  switch (kind) {
    case "bolo":
      return t.emails.newBoloBody;
    case "event":
      return t.emails.newMeetingBody;
    case "votacio":
      return t.emails.newPollBody;
  }
}

interface LayoutInput {
  title: string;
  intro: string;
  url: string;
  details: DetailRow[];
}

/** Date/time and place rows; empty fields are skipped. */
function detailRows({ startsAt, location, placeNote, timeNote }: EventEmailInfo): DetailRow[] {
  const rows: DetailRow[] = [];
  if (startsAt) {
    const when = `${formatLongDate(startsAt)} · ${formatTime(startsAt)} h`;
    rows.push({ label: t.emails.when, value: timeNote ? `${when} (${timeNote})` : when });
  }
  if (location) {
    rows.push({ label: t.emails.where, value: placeNote ? `${location} (${placeNote})` : location });
  }
  return rows;
}

/** Shared branded layout: table-based with inline styles so it renders in Gmail, Outlook and Apple Mail. */
function renderLayout({ title, intro, url, details }: LayoutInput): { html: string; text: string } {
  const siteUrl = process.env.SITE_URL ?? "";
  // Mail clients can't load images from localhost: fall back to the public site.
  const isLocal = !siteUrl || /\/\/(localhost|127\.)/.test(siteUrl);
  const logo = `${isLocal ? PUBLIC_SITE_URL : siteUrl}/logo-white.png`;
  const html = `<!doctype html>
<html lang="ca">
<body style="margin:0;padding:0;background:#ebddc5">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ebddc5;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:Figtree,Helvetica,Arial,sans-serif;color:#201e1d">
        <tr><td align="center" style="background:#3a0b0a;border-radius:16px 16px 0 0;padding:28px 24px">
          <img src="${logo}" width="80" height="80" alt="${escapeHtml(t.emails.footer)}" style="display:block;margin:0 auto 14px;border:0;width:80px;height:80px">
          <div style="font-family:Anton,Impact,Arial,sans-serif;text-transform:uppercase;letter-spacing:1px;font-size:24px;line-height:1.2;color:#fdece9">${escapeHtml(title)}</div>
          <div style="margin-top:8px;font-size:13px;color:#f2aaa2">${escapeHtml(t.emails.footer)}</div>
        </td></tr>
        <tr><td style="background:#f5ead8;padding:28px 24px;font-size:16px;line-height:1.5">
          <p style="margin:0 0 12px;font-weight:600">${escapeHtml(t.emails.greeting)}</p>
          <p style="margin:0 0 20px">${escapeHtml(intro)}</p>
          ${
            details.length
              ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;background:#ebddc5;border-radius:12px"><tr><td style="padding:14px 16px">${details
                  .map(
                    (d, i) =>
                      `<div style="${i ? "margin-top:12px;" : ""}font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#82796a">${escapeHtml(d.label)}</div><div style="font-size:15px;font-weight:600">${escapeHtml(d.value)}</div>`,
                  )
                  .join("")}</td></tr></table>`
              : ""
          }
          <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr>
            <td align="center" style="background:#c62f28;border-radius:999px">
              <a href="${url}" style="display:inline-block;padding:13px 26px;color:#f5ead8;text-decoration:none;font-weight:700;font-size:15px">${escapeHtml(t.emails.cta)}</a>
            </td>
          </tr></table>
        </td></tr>
        <tr><td align="center" style="background:#f5ead8;border-top:1px solid #dcd3c4;border-radius:0 0 16px 16px;padding:14px 24px;font-size:12px;color:#82796a">
          ${escapeHtml(t.emails.footer)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const facts = details.map((d) => `${d.label}: ${d.value}`).join("\n");
  const text = `${title}\n\n${t.emails.greeting}\n${intro}\n\n${facts ? `${facts}\n\n` : ""}${t.emails.cta}: ${url}`;
  return { html, text };
}

/** Build the subject + HTML + plain-text for a "new event" notification. */
export function renderNewEventEmail(info: EventEmailInfo) {
  return {
    subject: subjectFor(info.kind, info.title),
    ...renderLayout({ title: info.title, intro: bodyFor(info.kind), url: info.url, details: detailRows(info) }),
  };
}

/** Build the subject + HTML + plain-text for the "you haven't answered yet" reminder. */
export function renderReminderEmail(info: EventEmailInfo) {
  return {
    subject: t.emails.remindSubject(info.title),
    ...renderLayout({ title: info.title, intro: t.emails.remindBody[info.kind], url: info.url, details: detailRows(info) }),
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
