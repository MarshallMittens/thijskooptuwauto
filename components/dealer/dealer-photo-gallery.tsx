"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Photo = { id: string; url: string | null };

export function DealerPhotoGallery({ photos }: { photos: Photo[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const available = photos.flatMap((photo, index) => photo.url ? [{ id: photo.id, url: photo.url, number: index + 1 }] : []);
  const activeIndex = available.findIndex(photo => photo.id === activeId);
  const active = available[activeIndex];

  function move(direction: -1 | 1) {
    if (activeIndex < 0 || available.length < 2) return;
    setActiveId(available[(activeIndex + direction + available.length) % available.length].id);
  }

  return (
    <section className="mt-8 min-w-0" aria-labelledby="dealer-photos-title">
      <h2 id="dealer-photos-title" className="text-xl font-black">Voertuigfoto’s ({photos.length})</h2>
      {photos.length === 0 ? <p className="mt-3 text-slate-500">Er zijn geen goedgekeurde foto’s beschikbaar.</p> : (
        <>
          <p className="mt-2 text-sm text-slate-600">Klik op een foto om deze volledig te bekijken. Gebruik de pijlen om door de beschikbare foto’s te bladeren.</p>
          <div className="mt-4 grid min-w-0 grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {photos.map((photo, index) => photo.url ? (
              <button
                key={photo.id}
                type="button"
                aria-label={`Vergroot foto ${index + 1}`}
                onClick={event => { opener.current = event.currentTarget; setActiveId(photo.id); }}
                className="group relative min-w-0 cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a64b00]"
              >
                <Image src={photo.url} alt={`Voertuigfoto ${index + 1}`} width={900} height={600} unoptimized className="aspect-[3/2] w-full object-cover" />
                <span aria-hidden="true" className="absolute bottom-2 right-2 grid size-10 place-items-center rounded-lg bg-black/75 text-white group-hover:bg-black"><Expand className="size-5" /></span>
              </button>
            ) : (
              <div key={photo.id} className="grid aspect-[3/2] min-w-0 place-items-center rounded-xl bg-slate-100 p-3 text-center text-sm text-slate-500">Foto {index + 1} tijdelijk niet beschikbaar</div>
            ))}
          </div>
          {available.length < photos.length && <p className="mt-3 text-sm text-slate-600">Een of meer foto’s zijn tijdelijk niet beschikbaar. Vernieuw de pagina om ze opnieuw te laden.</p>}
        </>
      )}

      <Dialog open={Boolean(active)} onOpenChange={open => { if (!open) setActiveId(null); }}>
        {active && (
          <DialogContent
            className="max-w-[calc(100%-1rem)] gap-3 p-3 sm:max-w-5xl sm:p-5"
            onCloseAutoFocus={event => {
              event.preventDefault();
              const button = opener.current;
              if (button?.isConnected) button.focus();
            }}
            onKeyDown={event => {
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                move(event.key === "ArrowLeft" ? -1 : 1);
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>Voertuigfoto bekijken</DialogTitle>
              <DialogDescription aria-live="polite">Foto {activeIndex + 1} van {available.length}</DialogDescription>
            </DialogHeader>
            <div className="relative h-[min(60dvh,720px)] w-full overflow-hidden rounded-xl bg-black">
              <Image key={active.id} src={active.url} alt={`Vergrote voertuigfoto ${active.number}`} fill sizes="(min-width: 1024px) 960px, 100vw" unoptimized className="object-contain" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="outline" aria-label="Vorige foto" disabled={available.length < 2} onClick={() => move(-1)}><ChevronLeft aria-hidden="true" />Vorige</Button>
              <Button type="button" variant="outline" aria-label="Volgende foto" disabled={available.length < 2} onClick={() => move(1)}>Volgende<ChevronRight aria-hidden="true" /></Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
