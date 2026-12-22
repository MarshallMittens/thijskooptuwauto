"use client";

import { useId, useState } from "react";
import { Camera, Check, Upload } from "lucide-react";
import { PhotoAngleIllustration } from "@/components/applications/photo-angle-illustration";
import { PhotoPreview } from "@/components/applications/photo-preview";
import { CAMERA_PHOTO_ACCEPT, LIBRARY_PHOTO_ACCEPT } from "@/lib/uploads/browser-image";
import { anglePrefix, photoAngles } from "@/lib/applications/photo-angles";

export function PhotoAnglePicker({ photos, onSelect, onRemove, disabled = false }: { photos: File[]; onSelect: (file: File, prefix: string) => Promise<void>; onRemove: (file: File) => void; disabled?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const pickerId = useId();
  return <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Foto’s per autohoek">
    {photoAngles.map(({ title, name, hint }, index) => {
      const prefix = anglePrefix(index);
      const selected = photos.find((photo) => photo.name.startsWith(prefix));
      return <div key={name} className={`flex flex-col overflow-hidden rounded-2xl border transition-colors ${selected || active === index ? "border-orange-400 bg-orange-50" : "border-slate-200 bg-white hover:border-orange-400"}`}>
        <button type="button" disabled={disabled} aria-expanded={active === index} onClick={() => setActive(active === index ? null : index)} className="group flex w-full flex-1 cursor-pointer flex-col items-center gap-3 px-4 py-5 text-center transition-colors hover:bg-orange-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-500 active:bg-orange-100 disabled:cursor-wait">
          {selected ? <PhotoPreview file={selected} /> : <PhotoAngleIllustration angle={index} />}
          <span className="flex flex-col gap-1.5 text-balance">
            <span className="font-bold leading-5">{title}</span>
            <span className="text-xs leading-5 text-slate-600">{hint}</span>
          </span>
          {selected ? (
            <span className="mt-auto flex max-w-full items-center gap-1 text-xs font-bold text-[#a64b00]">
              <Check className="size-4 shrink-0" /><span className="truncate">Foto toegevoegd · wijzigen</span>
            </span>
          ) : (
            <span className="mt-auto inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2 text-sm font-bold text-[#954500] group-hover:bg-orange-100 group-focus-visible:bg-orange-100">
              <Upload className="size-4" aria-hidden="true" />Foto toevoegen
            </span>
          )}
        </button>
        {selected && <div className="flex gap-2 px-3 pb-3"><button type="button" disabled={disabled} className="flex-1 rounded-lg bg-[#111] px-3 py-2 text-sm font-bold text-white hover:bg-[#a64b00] disabled:opacity-60" onClick={() => setActive(index)}>Vervangen</button><button type="button" disabled={disabled} className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-60" onClick={() => { onRemove(selected); setActive(null); }}>Verwijderen</button></div>}
        {active === index && <div className="grid grid-cols-2 gap-2 border-t border-orange-200 p-3">
          {[true, false].map((camera) => <label key={String(camera)} htmlFor={`${pickerId}-${index}-${camera ? "camera" : "library"}`} className="relative flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#111] px-2 py-3 text-center text-xs font-bold text-white focus-within:ring-2 focus-within:ring-orange-500 hover:bg-[#a64b00]">
            <Camera className="size-4 shrink-0" />{camera ? "Maak foto" : "Kies foto"}
            <input id={`${pickerId}-${index}-${camera ? "camera" : "library"}`} disabled={disabled} aria-label={`${camera ? "Maak" : "Kies"} foto: ${name}`} type="file" accept={camera ? CAMERA_PHOTO_ACCEPT : LIBRARY_PHOTO_ACCEPT} capture={camera ? "environment" : undefined} className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" onChange={async (event) => { const input = event.currentTarget; const file = input.files?.[0]; try { if (file) await onSelect(file, prefix); } finally { input.value = ""; } }} />
          </label>)}
        </div>}
      </div>;
    })}
  </div>;
}
