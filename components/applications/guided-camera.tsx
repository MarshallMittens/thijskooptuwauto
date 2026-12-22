"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, Plus, RotateCcw, X } from "lucide-react";

import { anglePrefix, DAMAGE, nextCameraAngle, photoAngle, photoAngles } from "@/lib/applications/photo-angles";
import { MAX_PHOTOS } from "@/lib/applications/schema";
import { captureCameraFrame } from "@/lib/uploads/browser-image";
import { PhotoAngleIllustration } from "./photo-angle-illustration";
import { PhotoPreview } from "./photo-preview";
import styles from "./guided-camera.module.css";

type Props = {
  photos: File[];
  replace?: File;
  onPhoto: (photo: File, replace?: File) => void;
  onClose: (message?: string) => void;
};

const interrupted = "De camera is gepauzeerd. Je foto’s zijn bewaard. Tik op ‘Foto’s maken’ om verder te gaan.";
const unavailable = "De camera is niet beschikbaar. Probeer het opnieuw of kies een losse foto of de galerij.";

export function GuidedCamera({ photos, replace, onPhoto, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const takingPhoto = useRef(false);
  const advance = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [feedback, setFeedback] = useState<"taking" | "saved" | "failed" | null>(null);
  const [angle, setAngle] = useState(() => replace ? photoAngle(replace) : nextCameraAngle(photos));
  const [last, setLast] = useState<File>();
  const [redo, setRedo] = useState<File>();
  const [reviewDamage, setReviewDamage] = useState(false);
  const busy = feedback === "taking" || feedback === "saved";
  const damage = angle === DAMAGE;
  const current = photoAngles[angle];
  const title = current?.title ?? "Extra foto";
  const priorDamage = photos.some((photo) => photoAngle(photo) === DAMAGE);

  useEffect(() => {
    const modal = dialog.current!;
    const player = video.current!;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    let active = true;
    let stream: MediaStream | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    modal.showModal();
    root.style.overflow = "hidden";

    function stop() {
      active = false;
      clearTimeout(timeout);
      clearTimeout(advance.current);
      stream?.getTracks().forEach((track) => track.stop());
      player.srcObject = null;
    }
    function exit(message: string) {
      if (!active) return;
      stop();
      onClose(message);
    }
    function hidden() {
      if (document.hidden) exit(interrupted);
    }
    function leave() { exit(interrupted); }
    async function start() {
      if (!active) return;
      try {
        const source = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 2400 }, height: { ideal: 1800 }, aspectRatio: { ideal: 4 / 3 } },
        });
        if (!active) {
          source.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = source;
        const track = source.getVideoTracks()[0];
        if (!track || track.readyState !== "live") return exit(unavailable);
        track.addEventListener("ended", leave, { once: true });
        player.srcObject = source;
        timeout = setTimeout(() => exit(unavailable), 12000);
        await player.play();
        clearTimeout(timeout);
      } catch (error) {
        exit(error instanceof DOMException && error.name === "NotAllowedError"
          ? "Geen toegang tot de camera. Geef deze site cameratoegang of gebruik de losse camera of galerij."
          : unavailable);
      }
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", leave);
    // Opening the dialog is the only trigger. Renders, rotations and new angles reuse the stream.
    queueMicrotask(start);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", leave);
      stop();
      modal.close();
      root.style.overflow = previousOverflow;
    };
  }, [onClose]);

  async function takePhoto() {
    const player = video.current;
    if (!player || !ready || takingPhoto.current || reviewDamage) return;
    const previous = replace ?? redo;
    if (!previous && photos.length >= MAX_PHOTOS) { onClose(); return; }
    takingPhoto.current = true;
    setFeedback("taking");
    try {
      const prefix = current ? anglePrefix(angle) : "";
      const file = await captureCameraFrame(player, prefix + (current?.image ?? "extra") + "-" + Date.now() + ".jpg");
      if (video.current !== player || !player.srcObject) return;
      onPhoto(file, previous);
      setFeedback("saved");
      advance.current = setTimeout(() => {
        if (replace || (!previous && photos.length + 1 >= MAX_PHOTOS)) {
          onClose();
          return;
        }
        setLast(file);
        setRedo(undefined);
        if (damage) setReviewDamage(true);
        else setAngle(nextCameraAngle([...photos, file]));
        setFeedback(null);
        takingPhoto.current = false;
      }, 520);
    } catch {
      takingPhoto.current = false;
      setFeedback("failed");
    }
  }

  function retake(file: File) {
    setFeedback(null);
    setReviewDamage(false);
    setAngle(photoAngle(file));
    setRedo(file);
  }

  return (
    <dialog ref={dialog} className={styles.camera} aria-labelledby="camera-angle" aria-describedby={current ? "camera-hint" : undefined}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className={styles.top}>
        <span className={styles.progress}>
          {replace || redo ? "Opnieuw" : damage ? "Extra" : `${angle + 1} / ${DAMAGE}`}
        </span>
        <div className={styles.guide}>
          <div className={styles.image}>
            {current ? <PhotoAngleIllustration angle={angle} compact /> : <Camera aria-hidden="true" size={40} />}
          </div>
          <h2 id="camera-angle" aria-live="polite">{title}</h2>
          {current && <p id="camera-hint" className={styles.hint}>{current.hint}</p>}
        </div>
        <button type="button" className={styles.close} aria-label="Camera sluiten" onClick={() => onClose()}><X /></button>
      </div>
      <div className={styles.viewfinder}>
        <video ref={video} muted playsInline autoPlay aria-label="Live camerabeeld"
          onPlaying={() => setReady(true)} onPause={() => setReady(false)}
          onError={() => onClose(unavailable)} />
        {reviewDamage && last && (
          <div className={styles.damagePreview}>
            <PhotoPreview file={last} className="h-full w-full object-contain" alt="Gemaakte schadefoto" />
          </div>
        )}
        <div className={styles.message} role="status">
          {!ready && <span>Camera openen…</span>}
          {feedback === "saved" && <span><Check size={19} /> Foto toegevoegd</span>}
          {feedback === "failed" && <span>Foto mislukt. Probeer het opnieuw.</span>}
        </div>
      </div>
      <div className={styles.controls}>
        {last && !redo && !replace ? (
          <button type="button" disabled={busy} className={styles.retake} onClick={() => retake(last)} aria-label="Vorige foto opnieuw maken">
            <span className={styles.thumbnail}><PhotoPreview file={last} className="size-full rounded-lg object-cover" alt="" /><RotateCcw aria-hidden="true" size={16} /></span>
            <span>Opnieuw</span>
          </button>
        ) : <span />}
        {reviewDamage
          ? <button type="button" className={styles.more} onClick={() => setReviewDamage(false)}><Plus aria-hidden="true" size={18} />Nog een foto</button>
          : <button type="button" className={styles.shutter} aria-label={`Maak foto van ${title.toLowerCase()}`} disabled={!ready || busy} onClick={() => void takePhoto()} />}
        {damage && !replace && !redo ? (
          <button type="button" className={styles.done} disabled={busy} onClick={() => onClose()}>
            {priorDamage || reviewDamage ? "Klaar" : "Overslaan"}
          </button>
        ) : <span />}
      </div>
    </dialog>
  );
}
