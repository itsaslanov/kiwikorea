"use client";

/* eslint-disable @next/next/no-img-element -- local blob: preview right after picking */
import { useEffect, useRef, useState } from "react";
import { Avatar, type AvatarSize } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { PROFILE_COPY as T, PROFILE_LIMITS } from "@/constants/profile";
import { cn } from "@/lib/cn";
import { compressAvatar } from "@/lib/image-compress";
import { requestAvatarUpload } from "@/lib/profile/actions";

// Avatar photo picker: onboarding (M16 / D15: 80 circle with camera, "Add a photo" + "Optional · JPG or PNG")
// and settings (M18: 76 / D17: 88 avatar with a 30px camera badge, "Change photo").
// Compresses in the browser, uploads with a presigned PUT, then hands the storage key to `onUploaded`.
type Props = {
  currentUrl?: string | null;
  size: AvatarSize;
  title: string;
  hint?: string;
  /** Onboarding shows a camera instead of the user icon while there's no photo. */
  emptyIcon?: "camera" | "user";
  onUploaded: (key: string) => void | Promise<void>;
  /** True from picking a file until the upload AND onUploaded have finished (e.g. to disable a submit button). */
  onBusyChange?: (busy: boolean) => void;
  className?: string;
  children?: React.ReactNode;
};

export function AvatarPicker({ currentUrl, size, title, hint, emptyIcon = "user", onUploaded, onBusyChange, className, children }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [serverError, setServerError] = useState<string | null>(null);
  // Each pick gets a number; only the latest pick may update status or call onUploaded,
  // so a slow earlier upload can't overwrite a newer choice.
  const latestOp = useRef(0);

  // Free each local preview URL once it's replaced or the picker unmounts.
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const op = ++latestOp.current;
    const isLatest = () => op === latestOp.current;
    setPreview(URL.createObjectURL(file));
    setStatus("uploading");
    setServerError(null);
    onBusyChange?.(true);
    try {
      const { blob, type } = await compressAvatar(file, PROFILE_LIMITS.avatarMaxPx);
      const res = await requestAvatarUpload({ contentType: type, size: blob.size });
      if (!res.key || !res.url) {
        if (isLatest()) setServerError(res.error ?? null);
        throw new Error(res.error);
      }
      const put = await fetch(res.url, { method: "PUT", body: blob, headers: { "Content-Type": type } });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);
      if (!isLatest()) return;
      await onUploaded(res.key);
      if (isLatest()) setStatus("idle");
    } catch {
      if (isLatest()) setStatus("error");
    } finally {
      if (isLatest()) onBusyChange?.(false);
    }
  }

  const shown = preview ?? currentUrl;

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <button type="button" onClick={() => input.current?.click()} className="relative shrink-0 rounded-full" aria-label={title}>
        {shown ? (
          <img src={shown} alt="" className={cn("rounded-full bg-surface object-cover", status === "uploading" && "opacity-60")} style={{ width: size, height: size }} />
        ) : emptyIcon === "camera" ? (
          <span className="flex items-center justify-center rounded-full bg-surface text-ink" style={{ width: size, height: size }}>
            <Icon name="camera" size={28} />
          </span>
        ) : (
          <Avatar size={size} />
        )}
        {emptyIcon === "user" && (
          <span className="absolute right-0 bottom-0 flex size-[30px] items-center justify-center rounded-full border border-line bg-card text-ink">
            <Icon name="camera" size={16} />
          </span>
        )}
      </button>
      <div className="flex min-w-0 flex-col gap-1">
        {children}
        <button type="button" onClick={() => input.current?.click()} className="type-label-m self-start text-ink-strong hover:underline">
          {status === "uploading" ? T.photoUploading : title}
        </button>
        {status === "error" ? <span className="type-body-s text-danger">{serverError ?? T.photoFailed}</span> : hint && <span className="type-body-s text-muted">{hint}</span>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={onPick} />
    </div>
  );
}
