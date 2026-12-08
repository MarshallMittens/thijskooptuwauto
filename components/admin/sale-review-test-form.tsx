"use client";

import { useState, useTransition } from "react";
import { sendSaleReviewTestAction } from "@/app/beheer/reviewmails/actions";

export function SaleReviewTestForm({ initialRecipient, configured }: { initialRecipient: string; configured: boolean }) {
  const [recipient, setRecipient] = useState(initialRecipient);
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form className="mt-6 max-w-xl space-y-4" onSubmit={(event) => {
      event.preventDefault();
      setMessage(null);
      startTransition(async () => {
        try {
          const result = await sendSaleReviewTestAction({ recipient });
          setMessage(result);
        } catch {
          setMessage({ ok: false, message: "Het verzenden van de proefmail is niet gelukt." });
        }
      });
    }}>
      <div>
        <label htmlFor="sale-review-test-email" className="mb-2 block text-sm font-bold">Ontvanger van de proefmail</label>
        <input id="sale-review-test-email" type="email" autoComplete="email" required maxLength={254}
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base"
          value={recipient} onChange={(event) => setRecipient(event.target.value)} />
      </div>
      {!configured && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        Eerst de echte directe Google-reviewlink instellen als GOOGLE_REVIEW_URL bij Vercel. Tot die tijd kunnen er geen proefmails worden verzonden.
      </p>}
      <button type="submit" disabled={pending || !configured}
        className="min-h-11 rounded-lg bg-[#f7941e] px-5 py-3 font-bold text-black disabled:opacity-50">
        {pending ? "Proefmail versturen…" : "Verstuur proefmail"}
      </button>
      {message && <p role="status" className={"rounded-lg p-3 text-sm " + (message.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900")}>{message.message}</p>}
    </form>
  );
}
