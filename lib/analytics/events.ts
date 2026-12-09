/**
 * Business events for the existing Google tag, loaded through GTM-M92M58DD.
 * This is event-only: no new script, config call or page-view tracking.
 * Attempt/receipt keys stay in this tab and are never sent to Analytics.
 */
type AnalyticsEvent =
  | { event: "generate_lead"; lead_type: "taxatie"; site_section: "publiek" }
  | { event: "taxatie_start"; site_section: "publiek" }
  | { event: "taxatie_step"; step_number: number; step_name: string; site_section: "publiek" }
  | { event: "taxatie_error"; error_stage: TaxatieErrorStage; site_section: "publiek" }
  | { event: "dealer_registration_complete"; site_section: "dealer" };

type AnalyticsWindow = Window & {
  gtag?: (command: "event", eventName: AnalyticsEvent["event"], parameters: Record<string, string | number>) => void;
};

// Verified destination of the existing production container in Tag Assistant.
export const GA_MEASUREMENT_ID = "G-28J293WH3D";
const productionHosts = new Set(["thijskooptuwauto.nl", "www.thijskooptuwauto.nl"]);
const STORAGE_PREFIX = "thijskooptuwauto.analytics.v1:";
const sentInMemory = new Set<string>();
const stepNames = ["kenteken", "voertuig", "staat", "fotos", "contact", "bevestigen"] as const;
const errorStages = ["foto_verwerken", "upload_voorbereiden", "foto_uploaden", "aanvraag_opslaan"] as const;
export type TaxatieErrorStage = typeof errorStages[number];

function pushEvent(event: AnalyticsEvent): boolean {
  if (typeof window === "undefined") return false;
  try {
    // Local/preview checks must never add test leads to the live property.
    if (!productionHosts.has(window.location.hostname)) return false;
    const analyticsWindow = window as AnalyticsWindow;
    if (typeof analyticsWindow.gtag !== "function") return false;
    const { event: eventName, ...parameters } = event;
    let referrerOrigin = "";
    if (typeof document !== "undefined" && document.referrer) {
      try {
        const referrer = new URL(document.referrer);
        if (referrer.protocol === "https:" || referrer.protocol === "http:") referrerOrigin = `${referrer.origin}/`;
      } catch {
        // An invalid referrer is omitted instead of forwarding arbitrary text.
      }
    }
    // The form routes are fixed. In particular, do not forward kenteken,
    // referentie, tokens, arbitrary paths or query strings from the current URL.
    const formPath = event.site_section === "dealer" ? "/dealer/registreren" : "/auto-aanmelden";
    analyticsWindow.gtag("event", eventName, {
      ...parameters,
      send_to: GA_MEASUREMENT_ID,
      page_location: `${window.location.origin}${formPath}`,
      page_referrer: referrerOrigin,
    });
    return true;
  } catch {
    // Tracking must never prevent an application, upload or registration.
    return false;
  }
}

function pushOnce(event: AnalyticsEvent, localKey: string): void {
  if (typeof window === "undefined" || !localKey) return;
  const storageKey = `${STORAGE_PREFIX}${event.event}:${localKey}`;
  if (sentInMemory.has(storageKey)) return;
  try {
    if (window.sessionStorage.getItem(storageKey) === "1") {
      sentInMemory.add(storageKey);
      return;
    }
  } catch {
    // Privacy settings can block storage; the in-memory guard still works.
  }

  if (!pushEvent(event)) return;
  sentInMemory.add(storageKey);
  try {
    window.sessionStorage.setItem(storageKey, "1");
  } catch {
    // Successful business actions remain independent of browser storage.
  }
}

export function trackTaxatieStart(attemptKey: string): void {
  pushOnce({ event: "taxatie_start", site_section: "publiek" }, attemptKey);
}

export function trackTaxatieStep(attemptKey: string, step: number): void {
  if (!attemptKey || !Number.isInteger(step) || step < 1 || step > stepNames.length) return;
  pushOnce({ event: "taxatie_step", step_number: step, step_name: stepNames[step - 1], site_section: "publiek" }, `${attemptKey}:${step}`);
}

/** Call only after the application's API confirms a completed, stored request. */
export function trackTaxatieComplete(attemptKey: string): void {
  pushOnce({ event: "generate_lead", lead_type: "taxatie", site_section: "publiek" }, attemptKey);
}

export function trackTaxatieError(stage: TaxatieErrorStage): void {
  if (!errorStages.includes(stage)) return;
  pushEvent({ event: "taxatie_error", error_stage: stage, site_section: "publiek" });
}

/** The receipt is returned only after register_company succeeds. */
export function trackDealerRegistrationComplete(receipt: string): void {
  pushOnce({ event: "dealer_registration_complete", site_section: "dealer" }, receipt);
}
