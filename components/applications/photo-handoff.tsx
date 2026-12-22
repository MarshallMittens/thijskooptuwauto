"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Smartphone } from "lucide-react";
import { RESUMED_KEY } from "@/lib/applications/session";

const desktopQuery = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";
function subscribe(callback: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function desktop() {
  // iPadOS with a trackpad can report a desktop pointer and a Mac user agent.
  const tablet = /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return !tablet && window.matchMedia(desktopQuery).matches;
}

type HandoffState =
  | { state: "loading" | "invalid" | "unavailable" }
  | { state: "ready"; url: string; until: string };

type Props = {
  attempt: string;
  vehicle: object;
  condition: object;
  onClaimed: () => void;
};

async function send(body: object) {
  const response = await fetch("/api/applications/handoff", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), keepalive: true, signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Overdracht niet beschikbaar");
  return await response.json() as { state: string; token?: string; expiresAt?: string };
}

export function PhotoHandoff(props: Props) {
  const visible = useSyncExternalStore(subscribe, desktop, () => false);
  if (!visible || sessionStorage.getItem(RESUMED_KEY) === props.attempt) return null;
  return <DesktopCode {...props} />;
}

function DesktopCode({ attempt, vehicle, condition, onClaimed }: Props) {
  const [generation, setGeneration] = useState(0);
  const [code, setCode] = useState<HandoffState>({ state: "loading" });
  useEffect(() => {
    let closed = false;
    let token: string | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;
    const cancel = (value: string) => {
      void send({ action: "cancel", attempt, token: value }).catch(() => undefined);
    };
    async function check() {
      if (closed) return;
      if (!document.hidden) {
        try {
          const result = await send({ action: "status", attempt, token });
          if (closed) return;
          if (result.state === "claimed") { onClaimed(); return; }
          if (result.state === "invalid") { setCode({ state: "invalid" }); return; }
        } catch { /* Retry a transient status failure without interrupting the photo picker. */ }
      }
      if (!closed) timer = setTimeout(check, 5000);
    }
    async function issue() {
      try {
        const result = await send({ action: "issue", attempt, payload: { vehicle, condition } });
        if (closed) {
          if (result.token) cancel(result.token);
          return;
        }
        if (result.state === "claimed") { onClaimed(); return; }
        if (!result.token || !result.expiresAt) throw new Error();
        token = result.token;
        const end = new Date(result.expiresAt);
        setCode({
          state: "ready", url: window.location.origin + "/auto-aanmelden/verder#" + token,
          until: end.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }),
        });
        timer = setTimeout(check, 3500);
        expiry = setTimeout(() => {
          clearTimeout(timer);
          setCode({ state: "invalid" });
        }, Math.max(0, end.getTime() - Date.now()));
      } catch {
        if (!closed) setCode({ state: "unavailable" });
      }
    }
    const start = setTimeout(issue, 0);
    return () => {
      closed = true;
      clearTimeout(start);
      clearTimeout(timer);
      clearTimeout(expiry);
      if (token) cancel(token);
    };
  }, [attempt, vehicle, condition, generation, onClaimed]);

  return (
    <aside aria-labelledby="handoff-title" className="mb-6 flex items-center justify-between gap-6 rounded-2xl border border-orange-200 bg-orange-50 p-5">
      <div>
        <Smartphone className="mb-3 size-7 text-[#a64b00]" aria-hidden="true" />
        <h3 id="handoff-title" className="text-xl font-black">Verder op je mobiel of tablet?</h3>
        <p className="mt-2 max-w-md leading-6 text-slate-700">Scan de QR-code met je camera en maak eenvoudig foto’s van je auto. Je ingevulde gegevens gaan mee.</p>
        <div className="mt-3 text-sm text-slate-700" aria-live="polite">
          {code.state === "loading" && "QR-code wordt klaargezet…"}
          {code.state === "ready" && <>De code werkt één keer, tot {code.until}. We bewaren je antwoorden tijdelijk voor deze overstap. Deel de code niet.</>}
          {(code.state === "invalid" || code.state === "unavailable") && <>
            <p>{code.state === "invalid" ? "De QR-code is verlopen." : "De QR-code is tijdelijk niet beschikbaar."} Je kunt hier gewoon verdergaan.</p>
            <button type="button" className="mt-2 font-bold text-[#954600] underline" onClick={() => { setCode({ state: "loading" }); setGeneration((n) => n + 1); }}>Nieuwe QR-code maken</button>
          </>}
        </div>
      </div>
      {code.state === "ready" && <QRCodeSVG value={code.url} title="Scan om op je telefoon of tablet verder te gaan" size={196} level="M" marginSize={4} className="shrink-0 rounded-xl" />}
    </aside>
  );
}
