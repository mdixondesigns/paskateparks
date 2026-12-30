"use client";

import { useEffect, useRef, useState } from "react";

import { MAX_CAPTION, MAX_PHOTOS_PER_UPLOAD, MAX_PICKED_BYTES } from "@/lib/photos";

import { LimitMessage } from "@/components/site/LimitMessage";

import { HumanCheck } from "./HumanCheck";
import { shrinkPhoto } from "./shrink";

interface Picked {
  key: number;
  file: File;
  preview: string;
  caption: string;
  error?: string;
}

const CANT_OPEN = "We couldn't open this photo. Try a JPEG or PNG.";
const ERROR_COPY: Record<string, string> = {
  not_image: CANT_OPEN,
  too_big: "This photo is too large.",
  no_park: "This park can't take photos right now.",
};
/** About the person, not the photo: stop, keep the photos, and say it once. */
const STOPS = ["check", "too_many", "not_allowed", "signed_out"] as const;
type Stop = (typeof STOPS)[number];

const FALLBACK = "This photo didn't upload. Check your connection and try again.";

interface Props {
  parkId: number;
  /** Set when the photo is of one amenity: one photo, no caption. */
  amenity?: string;
}

export function UploadForm({ parkId, amenity }: Props) {
  const max = amenity ? 1 : MAX_PHOTOS_PER_UPLOAD;
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [permission, setPermission] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [stop, setStop] = useState<Stop | null>(null);
  const [sent, setSent] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const nextKey = useRef(0);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const done = sent > 0 && photos.length === 0;

  // The form is replaced by the thank-you message, so move focus to it.
  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // so the same photo can be picked again
    const room = max - photos.length;
    const usable = files.filter((f) => f.size <= MAX_PICKED_BYTES);
    setNotice(
      usable.length < files.length
        ? "Some photos were too large to add."
        : usable.length > room
          ? `You can add ${max} ${max === 1 ? "photo" : "photos"} at a time.`
          : null,
    );
    setPhotos([
      ...photos,
      ...usable.slice(0, room).map((file) => ({
        key: nextKey.current++,
        file,
        preview: URL.createObjectURL(file),
        caption: "",
      })),
    ]);
  }

  function remove(photo: Picked) {
    URL.revokeObjectURL(photo.preview);
    setPhotos((all) => all.filter((p) => p.key !== photo.key));
  }

  async function send(photo: Picked): Promise<string> {
    const small = await shrinkPhoto(photo.file);
    if (!small) return "not_image";
    const body = new FormData();
    body.set("photo", small, "photo.jpg");
    body.set("parkId", String(parkId));
    body.set("caption", photo.caption);
    if (amenity) body.set("amenity", amenity);
    body.set("permission", "yes");
    try {
      const res = await fetch("/api/photo-submissions", { method: "POST", body });
      return ((await res.json()) as { result: string }).result;
    } catch {
      return "error";
    }
  }

  async function upload() {
    setNotice(null);
    setStop(null);
    for (const [i, photo] of photos.entries()) {
      setProgress(`Uploading ${i + 1} of ${photos.length}`);
      const result = await send(photo);
      if (result === "ok" || result === "live") {
        remove(photo);
        setSent((n) => n + 1);
        if (result === "ok") setWaiting((n) => n + 1);
        continue;
      }
      const stopped = STOPS.find((s) => s === result);
      if (stopped) {
        setStop(stopped);
        break;
      } else {
        const error = ERROR_COPY[result] ?? FALLBACK;
        setPhotos((all) => all.map((p) => (p.key === photo.key ? { ...p, error } : p)));
      }
    }
    setProgress(null);
  }

  if (done) {
    return (
      <div>
        <h2 ref={doneRef} tabIndex={-1} className="mb-2 text-lg font-bold outline-none">
          Thanks! We got {sent === 1 ? "your photo" : `your ${sent} photos`}.
        </h2>
        <p className="mb-4">
          {waiting === 0
            ? `${sent === 1 ? "It's" : "They're"} on the park page now. `
            : `We'll check ${waiting === 1 ? "it" : "them"} before adding ${waiting === 1 ? "it" : "them"} to the park page. `}
          You can see the status in{" "}
          <a href="/account" className="underline">
            your account
          </a>
          .
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(0);
            setWaiting(0);
          }}
          className="min-h-11 underline"
        >
          Add more photos
        </button>
      </div>
    );
  }

  const busy = progress !== null;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void upload();
      }}
      className="flex flex-col gap-5"
    >
      {photos.length < max ? (
        // The input covers the label, so its focus ring and tap area are the button's.
        <label className="relative flex min-h-24 items-center justify-center rounded-lg border-2 border-dashed border-neutral-500 font-bold focus-within:outline-2 focus-within:outline-offset-2 hover:bg-neutral-50">
          {amenity
            ? "Choose a photo"
            : photos.length === 0
              ? "Choose photos"
              : "Choose more photos"}
          {/* Leaving HEIC out makes iPhones convert to JPEG for us. */}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={max > 1}
            disabled={busy}
            onChange={pick}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      ) : null}
      {notice ? (
        <p role="alert" className="text-sm text-red-800">
          {notice}
        </p>
      ) : null}

      {photos.map((photo, i) => (
        <div key={photo.key} className="flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
          <img src={photo.preview} alt="" className="size-24 shrink-0 rounded object-cover" />
          <div className="min-w-0 flex-1">
            {amenity ? null : (
              <>
                <label htmlFor={`caption-${photo.key}`} className="mb-1 block text-sm font-bold">
                  Caption for photo {i + 1}{" "}
                  <span className="font-normal text-neutral-600">(optional)</span>
                </label>
                <input
                  id={`caption-${photo.key}`}
                  type="text"
                  maxLength={MAX_CAPTION}
                  value={photo.caption}
                  disabled={busy}
                  onChange={(e) =>
                    setPhotos((all) =>
                      all.map((p) => (p.key === photo.key ? { ...p, caption: e.target.value } : p)),
                    )
                  }
                  className="w-full rounded-lg border border-neutral-500 px-3 py-2 text-base"
                />
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => remove(photo)}
              aria-label={`Remove photo ${i + 1}`}
              className="min-h-11 text-sm underline disabled:opacity-50"
            >
              Remove
            </button>
            {photo.error ? (
              <p role="alert" className="text-sm text-red-800">
                {photo.error}
              </p>
            ) : null}
          </div>
        </div>
      ))}

      {photos.length > 0 ? (
        <>
          {/* Wording approved 2026-12-26. Keep it in step with the privacy page. */}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              required
              checked={permission}
              disabled={busy}
              onChange={(e) => setPermission(e.target.checked)}
              className="mt-0.5 size-5 shrink-0"
            />
            I took these photos or have permission from the person who did. Anyone easy to recognize
            is OK with being shown. Pennsylvania Skateparks can show the photos on its website and
            social media with my display name.
          </label>
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800 disabled:opacity-60"
          >
            {photos.length === 1 ? "Send photo" : `Send ${photos.length} photos`}
          </button>
        </>
      ) : null}
      {stop === "check" ? <HumanCheck onPass={() => void upload()} /> : null}
      {stop === "too_many" || stop === "not_allowed" ? (
        <p role="alert" className="font-medium">
          <LimitMessage reason={stop} />
        </p>
      ) : null}
      {stop === "signed_out" ? (
        <p role="alert" className="font-medium">
          You&apos;ve been signed out. Sign in again, then add your photos.
        </p>
      ) : null}
      <p role="status" className="text-center text-sm">
        {progress}
      </p>
    </form>
  );
}
