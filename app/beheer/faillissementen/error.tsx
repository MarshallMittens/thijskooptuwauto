"use client";

import Link from "next/link";

export default function TrackerError({ reset }: { reset: () => void }) {
  return <main className="portal-page"><section className="portal-panel">
    <h1 className="text-2xl font-black">Faillissementen niet beschikbaar</h1>
    <p className="mt-3">De tracker kon niet veilig worden geladen. Controleer of de database voor deze omgeving is ingericht.</p>
    <div className="mt-5 flex gap-5">
      <button onClick={reset} className="font-bold underline">Opnieuw proberen</button>
      <Link href="/beheer" className="underline">Terug naar beheer</Link>
    </div>
  </section></main>;
}
