import Link from "next/link";

import { DealerConfirmationForm } from "@/components/auth/dealer-confirmation-form";

export default function ConfirmEmailPage() {
  return (
    <main className="auth-page">
      <section className="auth-card text-center">
        <span aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-full bg-[#edf4ff] text-2xl">✉</span>
        <h1 className="mt-6 text-3xl font-black tracking-[-0.04em]">Controleer je e-mail</h1>
        <p className="mt-3 leading-7 text-slate-600">Open de verificatielink en vul daarna de bedrijfsgegevens in. Goedkeuring gebeurt altijd handmatig.</p>
        <div className="mt-7 border-t border-slate-200 pt-6 text-left">
          <h2 className="text-xl font-extrabold">Geen bevestigingsmail ontvangen?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Controleer ook je spammap. Wacht even en vraag met hetzelfde e-mailadres een nieuwe link aan. Je hoeft geen nieuw account te maken.</p>
          <DealerConfirmationForm />
        </div>
        <p className="mt-6 text-sm leading-6 text-slate-600">Nog steeds niets ontvangen? <Link href="/contact" className="font-bold text-[#a64b00] hover:underline">Neem contact met ons op.</Link></p>
        <Link href="/inloggen" className="mt-5 inline-flex font-bold text-[#a64b00] hover:underline">Terug naar inloggen</Link>
      </section>
    </main>
  );
}
