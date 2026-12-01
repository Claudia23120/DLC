"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { updateAvatarUrl } from "@/app/(app)/perfil/actions";
import { t } from "@/i18n/t";

const MAX_SIDE = 512;

/** Phone photos are several MB; avatars are shown at 40-90px. Downscale to a
 *  square JPEG before uploading so lists of members load fast. Falls back to the
 *  original file if the browser can't process it. */
async function shrinkImage(file: File): Promise<{ blob: Blob; type: string }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const side = Math.min(bitmap.width, bitmap.height);
    const out = Math.min(MAX_SIDE, side);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { blob: file, type: file.type };
    // Centered square crop.
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? { blob, type: "image/jpeg" } : { blob: file, type: file.type };
  } catch {
    return { blob: file, type: file.type };
  }
}

interface AvatarUploadProps {
  userId: string;
  name: string;
  currentUrl: string | null;
}

export function AvatarUpload({ userId, name, currentUrl }: AvatarUploadProps) {
  const [url, setUrl] = useState<string | null>(currentUrl);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError(null);
    const supabase = createClient();
    const path = userId;

    const { blob, type } = await shrinkImage(file);
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, blob, { upsert: true, contentType: type });

    if (uploadError) {
      setError(t.auth.genericError);
      return;
    }

    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    // The file keeps the same path on every upload, so version the URL: otherwise
    // browsers keep showing the old photo everywhere else it appears.
    const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

    startTransition(async () => {
      const result = await updateAvatarUrl(publicUrl);
      if (result?.error) {
        setError(result.error);
      } else {
        setUrl(publicUrl);
      }
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isPending}
        style={{
          position: "relative",
          background: "none",
          border: "none",
          padding: 0,
          cursor: isPending ? "default" : "pointer",
          borderRadius: "50%",
        }}
        title={t.profile.changePhoto}
      >
        <Avatar name={name} url={url} size={88} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: "rgba(0,0,0,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: isPending ? 1 : 0,
            transition: "opacity .15s",
          }}
          className="avatar-overlay"
        >
          {isPending ? (
            <span style={{ color: "#fff", fontSize: 11, fontFamily: "var(--font-heading)" }}>…</span>
          ) : (
            <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          )}
        </div>
      </button>
      <style>{`.avatar-overlay { pointer-events: none; } button:hover .avatar-overlay { opacity: 1 !important; }`}</style>
      <span style={{ fontSize: 12, opacity: 0.55 }}>{t.profile.changePhoto}</span>
      {error ? <p style={{ margin: 0, fontSize: 13, color: "var(--color-accent-500)" }}>{error}</p> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
