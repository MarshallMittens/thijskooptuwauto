"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Images, RotateCcw, Trash2, X } from "lucide-react";

import { photoAngle, photoAngles } from "@/lib/applications/photo-angles";
import { MAX_PHOTOS } from "@/lib/applications/schema";
import { CAMERA_PHOTO_ACCEPT, LIBRARY_PHOTO_ACCEPT } from "@/lib/uploads/browser-image";
import { GuidedCamera } from "./guided-camera";
import { PhotoPreview } from "./photo-preview";
import { PhotoChoicePanel } from "./photo-choice-panel";

type Props = {
  photos: File[];
  disabled: boolean;
  onPhoto: (photo: File, replace?: File) => void;
  onSelect: (files: File[], replace?: File) => Promise<void>;
  onRemove: (photo: File) => void;
};

function label(photo: File, index: number) {
  return photoAngles[photoAngle(photo)]?.title ?? `Foto ${index + 1}`;
}

export function MobilePhotoStep({ photos, disabled, onPhoto, onSelect, onRemove }: Props) {
  const [session, setSession] = useState<{ replace?: File } | null>(null);
  const [review, setReview] = useState<File>();
  const [hint, setHint] = useState("");
  const overview = useRef<HTMLHeadingElement>(null);
  const reviewDialog = useRef<HTMLDialogElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const full = photos.length >= MAX_PHOTOS;
  const closeCamera = useCallback((message?: string) => {
    setSession(null);
    setHint(message ?? "");
    if (!message) requestAnimationFrame(() => {
      overview.current?.focus({ preventScroll: true });
      overview.current?.scrollIntoView({ block: "start" });
    });
  }, []);

  useEffect(() => {
    if (!review) return;
    const modal = reviewDialog.current!;
    if (!modal.showModal) {
      modal.setAttribute("open", "");
      return;
    }
    modal.showModal();
    return () => modal.close();
  }, [review]);

  function openCamera(replace?: File) {
    setReview(undefined);
    if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) {
      setHint("De begeleide camera werkt niet in deze browser. Maak een losse foto of kies uit je galerij.");
      return;
    }
    setHint("");
    setSession({ replace });
  }

  async function select(event: ChangeEvent<HTMLInputElement>, replace?: File) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    setHint("");
    try { await onSelect(files, replace); } finally {
      input.value = "";
      setReview(undefined);
    }
  }

  return (
    <>
      {!full && (
        <PhotoChoicePanel count={photos.length}>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" disabled={disabled} onClick={() => openCamera()} aria-label="Foto’s maken"
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-[#ff9418] bg-orange-50 p-2 text-center text-base text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-60 sm:min-h-28">
              <Camera className="mb-1 size-7 text-[#a64b00]" /><strong>Foto’s maken</strong>

            </button>
            <button type="button" disabled={disabled} onClick={() => gallery.current?.click()} aria-label="Foto’s kiezen"
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-2 text-center text-base text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-60 sm:min-h-28">
              <Images className="mb-1 size-7 text-[#a64b00]" /><strong>Foto’s kiezen</strong>

            </button>
            <input ref={gallery} id="photos" aria-label="Kies foto’s uit je apparaat" type="file" multiple hidden disabled={disabled}
              accept={LIBRARY_PHOTO_ACCEPT} onChange={(event) => void select(event)} />
          </div>
        </PhotoChoicePanel>
      )}
      {full && <PhotoChoicePanel count={photos.length}><p className="mt-3 text-sm font-bold">Je hebt het maximum bereikt.</p></PhotoChoicePanel>}
      {hint && <p role="status" className="mt-3 rounded-xl bg-orange-50 p-3 text-sm font-medium">{hint}</p>}
      <details className="mt-3 text-sm text-slate-600"><summary className="cursor-pointer py-2">Werkt de begeleide camera niet?</summary>
        <label className="relative inline-flex min-h-11 items-center gap-2 font-bold text-[#954500] underline focus-within:outline-2">
          <Camera size={16} />Losse foto maken
          <input id="camera-photo" type="file" aria-label="Maak een extra autofoto" disabled={disabled || full}
            accept={CAMERA_PHOTO_ACCEPT} capture="environment" className="absolute inset-0 h-full w-full opacity-0" onChange={(event) => void select(event)} />
        </label>
      </details>
      {photos.length > 0 && (
        <div className="mt-5">
          <h4 ref={overview} tabIndex={-1} className="scroll-mt-32 text-lg font-bold outline-none">Je foto’s</h4>
          <p className="mt-1 text-sm text-slate-600">{full && "Je hebt het maximum bereikt. "}Tik op een foto om die te bekijken, te vervangen of te verwijderen.</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((photo, index) => (
              <li key={index} className="min-w-0">
                <button type="button" className="w-full text-left text-sm font-bold" disabled={disabled} onClick={() => setReview(photo)}
                  aria-label={`Bekijk foto ${index + 1}, ${label(photo, index)}`}>
                  <PhotoPreview file={photo} alt={`Geselecteerde foto: ${photo.name}`} className="mb-1 aspect-[4/3] w-full rounded-xl object-cover" />
                  {label(photo, index)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {review && (
        <dialog ref={reviewDialog} aria-labelledby="review-title" onCancel={() => setReview(undefined)}
          className="fixed inset-0 m-auto max-h-[92dvh] w-[92vw] max-w-lg overflow-auto rounded-2xl bg-white p-4 text-slate-950 backdrop:bg-slate-950/75">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 id="review-title" className="text-lg font-bold">{label(review, photos.indexOf(review))}</h4>
            <button type="button" disabled={disabled} aria-label="Voorbeeld sluiten" className="grid size-11 shrink-0 place-items-center rounded-full bg-slate-100" onClick={() => setReview(undefined)}><X /></button>
          </div>
          <PhotoPreview file={review} alt="Grote weergave" className="max-h-[48dvh] w-full rounded-xl bg-slate-950 object-contain" />
          <div className="mt-4 grid gap-2 text-sm font-bold">
            <button type="button" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#ff9418]" disabled={disabled} onClick={() => openCamera(review)}><RotateCcw size={18} />Opnieuw maken</button>
            <label className="relative flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 focus-within:outline-2">
              <Images size={18} />Vervangen uit galerij
              <input type="file" disabled={disabled} aria-label="Vervangen uit galerij" accept={LIBRARY_PHOTO_ACCEPT} className="absolute inset-0 h-full w-full opacity-0" onChange={(event) => void select(event, review)} />
            </label>
            <button type="button" className="flex min-h-11 items-center justify-center gap-2 text-red-800" disabled={disabled} onClick={() => { setReview(undefined); onRemove(review); }}><Trash2 size={17} />Verwijderen</button>
          </div>
        </dialog>
      )}
      {session && <GuidedCamera photos={photos} replace={session.replace} onPhoto={onPhoto} onClose={closeCamera} />}
    </>
  );
}
