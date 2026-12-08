"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { markApplicationSoldAction } from "@/app/beheer/aanvragen/sold-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function MarkApplicationSoldButton({ applicationId, registration }: { applicationId: string; registration: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return <Dialog open={open} onOpenChange={(value) => { if (!pending) { setOpen(value); setError(""); } }}>
    <DialogTrigger asChild><Button type="button" className="min-h-11"><Check aria-hidden="true" />Als verkocht markeren</Button></DialogTrigger>
    <DialogContent showCloseButton={!pending}>
      <DialogHeader><DialogTitle>{registration} als verkocht markeren?</DialogTitle><DialogDescription>Bevestig dat de auto daadwerkelijk verkocht is. De auto verdwijnt uit het aanbod en een actieve biedronde stopt. Het dossier, foto’s en biedingen blijven bewaard. Deze verkoopstatus kan niet worden teruggedraaid.</DialogDescription></DialogHeader>
      <form onSubmit={(event) => { event.preventDefault(); startTransition(async () => {
        try {
          const result = await markApplicationSoldAction({ applicationId, confirmed: true });
          if (!result.ok) { setError(result.message); return; }
          if ("reviewScheduled" in result && result.reviewScheduled === false) {
            setError(result.message);
            router.refresh();
            return;
          }
          setOpen(false); router.refresh();
        } catch { setError("Opslaan is niet gelukt. Probeer het opnieuw."); }
      }); }} className="space-y-4">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <DialogFooter><Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Annuleren</Button><Button type="submit" disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" />}Ja, verkocht</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
