import Image from "next/image";
import { RemovePhotoButton } from "@/components/admin/remove-photo-button";

type ApplicationPhoto = { id: string; signedUrl: string | null; reviewStatus: string };

export function ApplicationPhotoGallery({ applicationId, photos }: { applicationId: string; photos: ApplicationPhoto[] }) {
  return <section className="mt-8">
    <h2 className="text-2xl font-black">Foto’s</h2>
    <p className="mt-2 text-sm text-slate-600">Controleer de foto’s op persoonsgegevens. Verwijder ongewenste foto’s met het kruisje. Je geeft daarna één akkoord voor de hele aanvraag.</p>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {photos.map((photo, index) => <article key={photo.id} data-testid={`application-photo-${photo.id}`} className="relative overflow-hidden rounded-xl border border-slate-200">
        <RemovePhotoButton applicationId={applicationId} photoId={photo.id} number={index + 1} />
        {photo.signedUrl ? <Image src={photo.signedUrl} alt={`Voertuigfoto ${index + 1}`} width={800} height={600} unoptimized className="aspect-[4/3] w-full object-cover" /> : <div className="grid aspect-[4/3] place-items-center bg-slate-100 text-sm text-slate-500">Foto niet beschikbaar</div>}
        {photo.reviewStatus === "rejected" && <p className="bg-slate-50 px-4 py-3 text-sm text-slate-600">Eerder afgewezen · niet in het aanbod</p>}
      </article>)}
    </div>
    {!photos.length && <p className="mt-4 text-sm text-slate-500">Er zijn geen foto’s toegevoegd.</p>}
  </section>;
}
