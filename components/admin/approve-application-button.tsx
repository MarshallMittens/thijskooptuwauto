"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { approveAndPublishApplicationAction } from "@/app/beheer/aanvragen/acceptance-actions";
import { Button } from "@/components/ui/button";

export function ApproveApplicationButton({ applicationId }: { applicationId: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();
  return <section className="mt-8 rounded-2xl border border-orange-200 bg-orange-50/40 p-6">
    <h2 className="text-xl font-black">Alles gecontroleerd?</h2>
    <p className="mb-4 mt-2 text-sm leading-6 text-slate-700">Verwijder ongewenste foto’s hieronder met het kruisje. Met ‘Akkoord en aanbieden’ keur je de aanvraag en de nieuwe foto’s in één keer goed en start je de veiling van 24 uur.</p>
    <Button type="button" className="min-h-11" disabled={pending || result?.ok} onClick={() => startTransition(async () => {
      try {
        const response = await approveAndPublishApplicationAction({ applicationId });
        setResult(response);
        if (response.ok) router.refresh();
      } catch { setResult({ ok: false, message: "Goedkeuren is niet gelukt. Probeer het opnieuw." }); }
    })}>{pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}Akkoord en aanbieden</Button>
    {result && <p role="status" className={`mt-4 rounded-lg p-3 text-sm font-semibold ${result.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>{result.message}</p>}
  </section>;
}
