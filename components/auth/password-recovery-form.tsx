"use client";

import { useActionState } from "react";
import Link from "next/link";

import {
  requestPasswordReset,
  signOut,
  updatePassword,
  type PasswordRecoveryState,
} from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: PasswordRecoveryState = {};

export function PasswordRecoveryForm({ mode }: { mode: "request" | "update" }) {
  const action = mode === "request" ? requestPasswordReset : updatePassword;
  const [state, formAction, pending] = useActionState(action, initialState);

  if (mode === "update" && state.passwordChanged) {
    return <div className="mt-8 space-y-4">
      <p className="rounded-lg bg-emerald-50 p-4 text-emerald-900" role="status">{state.message}</p>
      <p className="rounded-lg bg-amber-50 p-4 text-amber-900" role="alert">{state.error}</p>
      <form action={signOut}><Button type="submit" className="h-12 w-full">Uitloggen</Button></form>
      <Link href="/inloggen" className="block font-bold text-[#a64b00] underline">Naar inloggen</Link>
    </div>;
  }

  return (
    <form action={formAction} className="mt-8 space-y-5">
      {mode === "request" ? (
        <div className="space-y-2">
          <Label htmlFor="recovery-email">E-mailadres</Label>
          <Input id="recovery-email" name="email" type="email" autoComplete="email" required className="h-12" />
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <Label htmlFor="new-password">Nieuw wachtwoord</Label>
            <Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required className="h-12" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password-confirmation">Herhaal nieuw wachtwoord</Label>
            <Input id="password-confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required className="h-12" />
          </div>
          <p className="text-sm text-slate-500">Gebruik een nieuw, uniek wachtwoord van minimaal 12 tekens, bij voorkeur met hoofdletters, kleine letters, cijfers en speciale tekens. Na wijzigen worden bestaande sessies afgemeld.</p>
          {state.needsCode && !state.needsNewLink && <div className="space-y-3 rounded-xl border border-orange-200 bg-orange-50/40 p-4"><p className="text-sm font-bold">Extra verificatie</p><p className="text-sm text-slate-600">Vraag een code aan en vul deze samen met je nieuwe wachtwoord in. Je hoeft je oude wachtwoord niet op te geven.</p><div className="space-y-2"><Label htmlFor="password-nonce">Verificatiecode</Label><Input id="password-nonce" name="nonce" type="text" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={10} required className="h-12" /></div></div>}
        </>
      )}
      {state.error ? <div className="space-y-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert"><p className="font-semibold">{state.error}</p>{state.errorCode && <p className="break-all text-xs">Foutcode: <code>{state.errorCode}</code></p>}{state.errorReference && <p className="text-xs">Foutreferentie voor de beheerder: <strong className="font-mono">{state.errorReference}</strong></p>}</div> : null}
      {state.message ? <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900" role="status">{state.message}</p> : null}
      {state.needsNewLink && mode === "update" && <Link href="/wachtwoord-vergeten" className="block font-bold text-[#a64b00] underline">Nieuwe herstellink aanvragen</Link>}
      <Button type="submit" disabled={pending || (mode === "update" && state.needsNewLink)} className="h-12 w-full bg-[#f7941e] text-base font-bold text-[#090909] hover:bg-[#ffad45]">
        {pending ? "Even geduld…" : mode === "request" ? "Herstellink aanvragen" : "Wachtwoord wijzigen"}
      </Button>
      {mode === "update" && state.needsCode && !state.needsNewLink && <Button type="submit" name="intent" value="send-code" formNoValidate variant="outline" disabled={pending} className="min-h-11 w-full">Verificatiecode aanvragen</Button>}
    </form>
  );
}
