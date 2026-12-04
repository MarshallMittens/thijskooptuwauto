"use client";

import { useActionState } from "react";

import { resendDealerConfirmation, type DealerConfirmationState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: DealerConfirmationState = {};

export function DealerConfirmationForm() {
  const [state, formAction, pending] = useActionState(resendDealerConfirmation, initialState);

  return (
    <form action={formAction} className="mt-5 space-y-4">
      <div className="space-y-2">
        <Label htmlFor="confirmation-email">E-mailadres</Label>
        <Input id="confirmation-email" name="email" type="email" autoComplete="email" required className="h-12" />
      </div>
      {state.error ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">{state.error}</p>
      ) : null}
      {state.message ? (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-900" role="status">{state.message}</p>
      ) : null}
      <Button type="submit" disabled={pending} className="h-12 w-full bg-[#f7941e] font-bold text-[#090909] hover:bg-[#ffad45]">
        {pending ? "Aanvragen…" : "Bevestigingsmail opnieuw versturen"}
      </Button>
    </form>
  );
}
