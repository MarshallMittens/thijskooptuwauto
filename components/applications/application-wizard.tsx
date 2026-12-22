"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Camera, Check, ChevronLeft, ChevronRight, Gauge, KeyRound, LoaderCircle, MessageSquare, Plus, ShieldCheck, Star, Wrench, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PhotoAnglePicker } from "@/components/applications/photo-angle-picker";
import { useMobilePhotoDevice } from "./use-mobile-photo-device";
import { anglePrefix, galleryPhoto, photoAngle } from "@/lib/applications/photo-angles";
import { PhotoPreview } from "@/components/applications/photo-preview";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { applicationPayloadSchema, formatRegistration, MAX_PHOTOS, normalizeRegistration, sellerPayloadSchema } from "@/lib/applications/schema";
import { collectVehicleOptions, MAX_CUSTOM_OPTIONS, MAX_CUSTOM_OPTION_LENGTH } from "@/lib/applications/vehicle-options";
import { LEGAL_DOWNLOAD, LEGAL_VERSION } from "@/lib/legal/documents";
import { kentekenFont } from "@/lib/fonts";
import { createClient } from "@/lib/supabase/browser";
import { CAMERA_PHOTO_ACCEPT, LIBRARY_PHOTO_ACCEPT, normalizePhotoInBrowser } from "@/lib/uploads/browser-image";
import { trackTaxatieComplete, trackTaxatieError, trackTaxatieStart, trackTaxatieStep, type TaxatieErrorStage } from "@/lib/analytics/events";
import { STORAGE_KEY, IDEMPOTENCY_KEY, RESUMED_KEY } from "@/lib/applications/session";

const MobilePhotoStep = dynamic(() => import("./mobile-photo-step").then((m) => m.MobilePhotoStep), { ssr: false });
const PhotoHandoff = dynamic(() => import("@/components/applications/photo-handoff").then((m) => m.PhotoHandoff), { ssr: false });
const stepLabels = ["Kenteken", "Voertuig", "Staat", "Foto’s", "Contact", "Bevestigen"];
const transportChoices = [{ label: "Zelf brengen", value: "zelf brengen" }, { label: "Transport regelen (kosten in overleg)", value: "transport regelen (kosten in overleg)" }, { label: "In overleg", value: "in overleg" }];
const transportRequiredMessage = "Maak een keuze bij ophalen of brengen.";
function hasTransportChoice(value: unknown) {
  return transportChoices.some((choice) => choice.value === value);
}
const subscribeToHydration = () => () => undefined;
const clientReady = () => true;
const serverReady = () => false;

type VehicleState = { registration: string; make: string; model: string; variant: string; year: string; fuelType: string; color: string; vehicleType: string };
type ConditionState = { batteryCapacity: string; tireDepth: string; brakeCondition: string; damageHistory: string; mileageKm: string; damageDescription: string; damageNotes: string; technicalIssues: string; technicalNotes: string; maintenanceDescription: string; maintenanceNotes: string; keyCount: string; exteriorRating: string; interiorRating: string; interiorNotes: string; smokeOrPets: string; maintenanceRecords: string; vatStatus: string; privatelyDriven: string; transport: string; options: string[]; customOptions: string[]; remarks: string };
type SellerState = { fullName: string; email: string; phone: string; postalCode: string };

const emptyCondition: ConditionState = { batteryCapacity: "", tireDepth: "", brakeCondition: "onbekend", damageHistory: "onbekend", mileageKm: "", damageDescription: "", damageNotes: "", technicalIssues: "", technicalNotes: "", maintenanceDescription: "", maintenanceNotes: "", keyCount: "2", exteriorRating: "", interiorRating: "", interiorNotes: "", smokeOrPets: "", maintenanceRecords: "", vatStatus: "", privatelyDriven: "", transport: "", options: [], customOptions: [""], remarks: "" };
const emptySeller: SellerState = { fullName: "", email: "", phone: "", postalCode: "" };

function getIdempotencyKey() {
  if (typeof window === "undefined") return crypto.randomUUID();
  const existing = sessionStorage.getItem(IDEMPOTENCY_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  sessionStorage.setItem(IDEMPOTENCY_KEY, created);
  return created;
}

export function ApplicationWizard({ initialRegistration, autoLookup = false }: { initialRegistration: string; autoLookup?: boolean }) {
  const mobilePhotoDevice = useMobilePhotoDevice();
  const ready = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const [step, setStep] = useState(autoLookup ? 2 : 1);
  const [vehicle, setVehicle] = useState<VehicleState>({ registration: normalizeRegistration(initialRegistration).slice(0, 6), make: "", model: "", variant: "", year: "", fuelType: "", color: "", vehicleType: "" });
  const [condition, setCondition] = useState<ConditionState>(emptyCondition);
  const [seller, setSeller] = useState<SellerState>(emptySeller);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [transferred, setTransferred] = useState(false);
  const onClaimed = useCallback(() => {
    setTransferred(true);
    sessionStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(IDEMPOTENCY_KEY);
  }, []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [rdwMessage, setRdwMessage] = useState(autoLookup ? "Voertuiggegevens worden opgehaald…" : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(autoLookup);
  const [submitStatus, setSubmitStatus] = useState("");
  const [photoPreparation, setPhotoPreparation] = useState("");
  const [website, setWebsite] = useState("");
  const [idempotencyKey] = useState(getIdempotencyKey);
  const trackStart = useCallback(() => {
    if (sessionStorage.getItem(RESUMED_KEY) !== idempotencyKey) trackTaxatieStart(idempotencyKey);
  }, [idempotencyKey]);
  const autoLookupStarted = useRef(false);
  const photoSelectionBusy = useRef(false);
  const photoFeedback = useRef<HTMLDivElement>(null);
  const extraDetails = useRef<HTMLDetailsElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const preparingPhotos = photoPreparation !== "";

  useEffect(() => {
    if (step === 4 && error) photoFeedback.current?.scrollIntoView({ block: "center" });
  }, [error, step]);

  useEffect(() => {
    if (autoLookup) {
      sessionStorage.removeItem(RESUMED_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    const timeout = window.setTimeout(() => {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (!stored) return;
      try {
        const parsed = JSON.parse(stored) as { step?: number; vehicle?: VehicleState; condition?: ConditionState };
        if (parsed.vehicle) setVehicle({ ...parsed.vehicle, registration: normalizeRegistration(initialRegistration || parsed.vehicle.registration).slice(0, 6) });
        if (parsed.condition) {
          const customOptions = Array.isArray(parsed.condition.customOptions) ? parsed.condition.customOptions.filter((value): value is string => typeof value === "string").slice(0, MAX_CUSTOM_OPTIONS).map((value) => value.slice(0, MAX_CUSTOM_OPTION_LENGTH)) : [];
          setCondition({ ...emptyCondition, ...parsed.condition, transport: hasTransportChoice(parsed.condition.transport) ? parsed.condition.transport : "", customOptions: customOptions.length ? customOptions : [""] });
        }
        if (parsed.step && parsed.step >= 1 && parsed.step <= 4) setStep(parsed.step === 4 && !hasTransportChoice(parsed.condition?.transport) ? 3 : parsed.step);
      } catch {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [autoLookup, initialRegistration]);

  const persist = useCallback((nextStep: number) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ step: Math.min(nextStep, 4), vehicle, condition }));
  }, [condition, vehicle]);

  useEffect(() => {
    if (!ready || previousStep.current === step) return;
    const frame = window.requestAnimationFrame(() => {
      const heading = stepHeading.current;
      if (!heading) return;
      previousStep.current = step;
      heading.focus({ preventScroll: true });
      const wizard = heading.closest(".application-wizard");
      const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      const decoration = document.querySelector("header [data-header-decoration]")?.getBoundingClientRect().height ?? 0;
      const top = (wizard ?? heading).getBoundingClientRect().top + window.scrollY - headerHeight - Math.max(12, decoration - 12);
      window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [ready, step]);

  const move = useCallback((nextStep: number) => {
    trackStart();
    trackTaxatieStep(idempotencyKey, nextStep);
    setError("");
    setTermsAccepted(false);
    setStep(nextStep);
    persist(nextStep);
  }, [idempotencyKey, persist, trackStart]);

  const lookupRegistration = useCallback(async (registrationInput?: string) => {
    const registration = normalizeRegistration(registrationInput ?? vehicle.registration);
    if (!/^[A-Z0-9]{6,8}$/.test(registration)) { setError("Vul een volledig Nederlands kenteken in."); return; }
    trackStart();
    trackTaxatieStep(idempotencyKey, 1);
    setBusy(true); setError(""); setRdwMessage("");
    try {
      void fetch("/api/analytics/form-start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventKey: idempotencyKey, website }) }).catch(() => undefined);
      const response = await fetch("/api/rdw", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kenteken: registration }) });
      const result = await response.json() as { found?: boolean; unavailable?: boolean; vehicle?: Partial<VehicleState> };
      if (result.found && result.vehicle) {
        // Keep only editable fields. Raw RDW records and fetch metadata do not belong in a handoff.
        const { make, model, variant, year, fuelType, color, vehicleType } = result.vehicle;
        setVehicle((current) => ({
          registration, make: make ?? current.make, model: model ?? current.model,
          variant: variant ?? current.variant, year: year ? String(year) : current.year,
          fuelType: fuelType ?? current.fuelType, color: color ?? current.color,
          vehicleType: vehicleType ?? current.vehicleType,
        }));
        setRdwMessage("Beschikbare RDW-gegevens zijn opgehaald. Controleer ze in de volgende stap.");
      } else {
        setVehicle((current) => ({ ...current, registration }));
        setRdwMessage(result.unavailable ? "RDW is tijdelijk niet bereikbaar. Vul de gegevens handmatig in." : "Dit kenteken is niet gevonden. Vul de gegevens handmatig in.");
      }
      move(2);
    } catch {
      setVehicle((current) => ({ ...current, registration }));
      setRdwMessage("RDW is tijdelijk niet bereikbaar. Vul de gegevens handmatig in.");
      move(2);
    } finally { setBusy(false); }
  }, [idempotencyKey, move, vehicle.registration, website, trackStart]);

  useEffect(() => {
    if (!autoLookup || autoLookupStarted.current) return;
    autoLookupStarted.current = true;
    void lookupRegistration(initialRegistration);
  }, [autoLookup, initialRegistration, lookupRegistration]);

  const selectedOptions = collectVehicleOptions(condition.options ?? [], condition.customOptions);
  const conditionRemarks = [`Interieur: ${conditionLabels[condition.interiorRating]}.`, condition.interiorNotes ? `Toelichting interieur: ${condition.interiorNotes}` : "", condition.smokeOrPets ? `Rook- of dierenlucht: ${condition.smokeOrPets}.` : "", condition.vatStatus ? `Btw-status: ${condition.vatStatus}.` : "", condition.privatelyDriven ? `Particulier gereden: ${condition.privatelyDriven}.` : "", selectedOptions.length ? `Opties (opgegeven door aanbieder): ${selectedOptions.join(", ")}.` : "", condition.transport ? `Ophalen of brengen: ${condition.transport}.` : "", condition.remarks].filter(Boolean).join("\n");

  function validateStep() {
    if (step === 2 && (!vehicle.make.trim() || !vehicle.model.trim())) return "Vul minimaal merk en model in.";
    if (step === 3 && (!/^\d+$/.test(condition.mileageKm) || Number(condition.mileageKm) > 3_000_000)) return "Vul een geldige kilometerstand in.";
    if (step === 3 && (!/^\d+$/.test(condition.keyCount) || Number(condition.keyCount) > 10)) return "Vul een geldig aantal sleutels tussen 0 en 10 in.";
    if (step === 3 && (!/^[1-5]$/.test(condition.exteriorRating) || !/^[1-5]$/.test(condition.interiorRating))) return "Kies de staat van de buitenkant en het interieur.";
    if (step === 3 && !hasTransportChoice(condition.transport)) return transportRequiredMessage;
    if (step === 3 && condition.batteryCapacity !== "" && condition.batteryCapacity !== "n.v.t." && (!/^\d{1,3}$/.test(condition.batteryCapacity) || Number(condition.batteryCapacity) > 100)) return "Vul een accucapaciteit tussen 0 en 100 procent in.";
    if (step === 3 && condition.tireDepth !== "" && (!/^\d{1,2}([.,]\d{1,2})?$/.test(condition.tireDepth) || Number(condition.tireDepth.replace(",", ".")) > 30)) return "Vul een geldig bandenprofiel tussen 0 en 30 mm in.";
    if (step === 3 && conditionRemarks.length > 2000) return "De opties en opmerkingen zijn samen te lang. Kort de toelichtingen of extra opties in.";
    if (step === 4 && photos.length < 1) return "Voeg minimaal één foto toe.";
    if (step === 5) {
      const sellerResult = sellerPayloadSchema.safeParse(seller);
      if (!sellerResult.success) return sellerResult.error.issues[0]?.message ?? "Controleer je contactgegevens.";
    }
    return "";
  }

  function next() {
    const validationError = validateStep();
    if (validationError) {
      if (extraDetails.current && /accucapaciteit|bandenprofiel/.test(validationError)) {
        extraDetails.current.open = true;
        extraDetails.current.querySelector<HTMLInputElement>(validationError.includes("accucapaciteit") ? "#battery-capacity" : "#tire-depth")?.focus();
      }
      setError(validationError);
      return;
    }
    move(Math.min(6, step + 1));
  }

  function saveCapture(file: File, replace?: File) {
    setError("");
    setPhotos((current) => replace
      ? current.map((photo) => photo === replace ? file : photo)
      : current.length < MAX_PHOTOS ? [...current, file] : current);
    persist(4);
  }

  async function addPhotos(chosen: File[], prefix?: string, replace?: File) {
    if (!chosen.length || photoSelectionBusy.current) return;
    trackStart();
    trackTaxatieStep(idempotencyKey, 4);
    const retained = photos.filter((photo) => photo !== replace && (!prefix || !photo.name.startsWith(prefix)));
    const slot = replace && photoAngle(replace) >= 0 ? anglePrefix(photoAngle(replace)) : prefix;
    if (retained.length + chosen.length > MAX_PHOTOS) { setError(`Selecteer maximaal ${MAX_PHOTOS} foto’s.`); return; }
    photoSelectionBusy.current = true;
    setError("");
    try {
      const prepared: File[] = [];
      for (const [index, file] of chosen.entries()) {
        setPhotoPreparation(`Foto ${index + 1} van ${chosen.length} verwerken…`);
        const normalized = await normalizePhotoInBrowser(file);
        prepared.push(slot ? new File([normalized], slot + normalized.name, { type: normalized.type, lastModified: normalized.lastModified }) : galleryPhoto(normalized));
      }
      setPhotos((current) => replace
        ? current.map((photo) => photo === replace ? prepared[0] : photo)
        : [...(prefix ? current.filter((photo) => !photo.name.startsWith(prefix)) : current), ...prepared]);
      persist(4);
    } catch (cause) {
      trackTaxatieError("foto_verwerken");
      setError(cause instanceof Error ? cause.message : "De foto kon niet worden verwerkt. Kies de foto opnieuw.");
    } finally {
      photoSelectionBusy.current = false;
      setPhotoPreparation("");
    }
  }

  async function selectPhotos(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const chosen = Array.from(input.files ?? []);
    try { await addPhotos(chosen); } finally { input.value = ""; }
  }

  function trackInteraction() {
    trackStart();
    trackTaxatieStep(idempotencyKey, step);
  }

  function finishSubmission(reference: string) {
    trackTaxatieComplete(idempotencyKey);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(IDEMPOTENCY_KEY);
      sessionStorage.removeItem(RESUMED_KEY);
    } catch {
      // The application is already saved; storage failure must not hide success.
    }
    // A new document must apply the destination’s camera Permissions-Policy.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/auto-aanmelden/bedankt?referentie=${encodeURIComponent(reference)}`);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step !== 6 || busy || preparingPhotos) return;
    if (!termsAccepted) { setError("Ga eerst akkoord met de voorwaarden."); return; }
    if (!hasTransportChoice(condition.transport)) { move(3); setError(transportRequiredMessage); return; }
    setBusy(true); setError("");
    let errorStage: TaxatieErrorStage | undefined;
    try {
      const payloadResult = applicationPayloadSchema.safeParse({
        vehicle: { ...vehicle, year: vehicle.year ? Number(vehicle.year) : null },
        condition: {
          mileageKm: Number(condition.mileageKm),
          keyCount: Number(condition.keyCount),
          damageDescription: [`Buitenkant: ${conditionLabels[condition.exteriorRating]}.`, condition.damageDescription, condition.damageNotes].filter(Boolean).join("\n"),
          technicalIssues: [condition.technicalIssues, condition.technicalNotes, `Accucapaciteit: ${condition.batteryCapacity === "n.v.t." ? "n.v.t." : condition.batteryCapacity === "" ? "Onbekend" : `${condition.batteryCapacity}%`}`, `Bandenprofiel: ${condition.tireDepth === "" ? "Onbekend" : `${condition.tireDepth} mm`}`, `Remmen: ${condition.brakeCondition}`, `Schadeverleden: ${condition.damageHistory}`].filter(Boolean).join("\n"),
          maintenanceDescription: [condition.maintenanceDescription, condition.maintenanceNotes, condition.maintenanceRecords ? `Onderhoudsregistratie: ${condition.maintenanceRecords}.` : ""].filter(Boolean).join("\n"),
          remarks: conditionRemarks,
        },
        seller,
      });
      if (!payloadResult.success) {
        throw new Error(payloadResult.error.issues[0]?.message ?? "Controleer de ingevulde gegevens.");
      }

      const normalizedPhotos = photos;

      errorStage = "upload_voorbereiden";
      setSubmitStatus("Privé-upload voorbereiden…");
      const draftResponse = await fetch("/api/applications/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idempotencyKey, photoCount: normalizedPhotos.length, website }) });
      const draft = await draftResponse.json() as { error?: string; completed?: boolean; reference?: string; draftId?: string; draftToken?: string; uploads?: { path: string; token: string }[] };
      if (!draftResponse.ok) throw new Error(draft.error || "De upload kon niet worden gestart.");
      if (draft.completed && draft.reference) { finishSubmission(draft.reference); return; }
      if (!draft.draftId || !draft.draftToken || draft.uploads?.length !== normalizedPhotos.length) throw new Error("De uploadmachtiging is onvolledig.");

      const supabase = createClient();
      errorStage = "foto_uploaden";
      for (let index = 0; index < normalizedPhotos.length; index += 1) {
        setSubmitStatus(`Foto ${index + 1} van ${normalizedPhotos.length} uploaden…`);
        const upload = draft.uploads[index];
        const { error: uploadError } = await supabase.storage.from("vehicle-photos").uploadToSignedUrl(upload.path, upload.token, normalizedPhotos[index], { contentType: "image/jpeg" });
        if (uploadError) throw new Error("Een foto kon niet worden geüpload. Probeer het opnieuw.");
      }

      errorStage = "aanvraag_opslaan";
      setSubmitStatus("Aanvraag controleren en opslaan…");
      const finalizeResponse = await fetch("/api/applications/finalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idempotencyKey, draftId: draft.draftId, draftToken: draft.draftToken, photoPaths: draft.uploads.map((upload) => upload.path), payload: payloadResult.data, termsAccepted, termsVersion: LEGAL_VERSION, website }) });
      const finalized = await finalizeResponse.json() as { error?: string; reference?: string };
      if (!finalizeResponse.ok || !finalized.reference) throw new Error(finalized.error || "De aanvraag kon niet worden opgeslagen.");

      finishSubmission(finalized.reference);
    } catch (submissionError) {
      if (errorStage) trackTaxatieError(errorStage);
      setError(submissionError instanceof Error ? submissionError.message : "De aanvraag kon niet worden verstuurd.");
      setSubmitStatus("");
    } finally { setBusy(false); }
  }

  if (transferred) return (
    <section className="rounded-3xl border border-orange-200 bg-white p-8" role="status">
      <Check className="mb-4 size-9 text-[#a64b00]" aria-hidden="true" />
      <h2 className="text-2xl font-black">Je gegevens zijn overgenomen</h2>
      <p className="mt-3 text-slate-700">Ga verder op je mobiel of tablet om foto’s toe te voegen en je aanvraag af te ronden. Je kunt dit venster sluiten.</p>
    </section>
  );

  return (
    <form onSubmit={submit} onChangeCapture={trackInteraction} onClickCapture={(event) => { if (event.target instanceof Element && event.target.closest("button")) trackInteraction(); }} aria-busy={!ready || busy || preparingPhotos} className={`${kentekenFont.variable} application-wizard min-w-0 rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-[0_20px_70px_rgba(7,19,39,.08)] sm:p-8`} noValidate>
      <fieldset disabled={!ready} className="contents">
      <div className="flex items-center justify-between gap-4"><div><p className="text-sm font-bold text-[#a64b00]">Stap {step} van 6</p><h2 ref={stepHeading} tabIndex={-1} className="mt-1 text-2xl font-black focus:outline-none">{stepLabels[step - 1]}</h2></div><span className="text-sm text-slate-500">{Math.round((step / 6) * 100)}%</span></div>
      <Progress value={(step / 6) * 100} className="mt-4" aria-label={`Voortgang: stap ${step} van 6`} />
      <ol className="mt-5 hidden grid-cols-6 gap-2 text-center text-xs sm:grid">{stepLabels.map((label, index) => { const stepNumber = index + 1; const completed = stepNumber < step; const active = stepNumber === step; return <li key={label} className={active ? "font-bold text-[#a64b00]" : completed ? "font-semibold text-slate-700" : "text-slate-400"}><span className={`mx-auto mb-2 grid size-7 place-items-center rounded-full border transition-colors ${active ? "border-[#ff9418] bg-[#ff9418] text-black" : completed ? "border-[#a64b00] bg-[#a64b00] text-white" : "border-slate-200 bg-slate-50"}`}>{completed ? <Check className="size-4" aria-hidden="true" /> : stepNumber}</span>{label}</li>; })}</ol>

      <div className="mt-8">
        {step === 1 && <section aria-labelledby="step-1"><h3 id="step-1" className="text-xl font-bold">Wat is het kenteken?</h3><p className="mt-2 text-slate-600">We vragen alleen openbare technische voertuiggegevens op.</p><div className="mt-6 max-w-sm"><Label htmlFor="registration">Kenteken</Label><Input id="registration" className="license-plate-text mt-2 h-14 border-2 border-[#111111] bg-[#ffd400] text-center uppercase placeholder:text-black/20" value={formatRegistration(vehicle.registration)} placeholder="12-AB-34" maxLength={8} onChange={(event) => setVehicle({ ...vehicle, registration: normalizeRegistration(event.target.value).slice(0, 6) })} autoComplete="off" autoCapitalize="characters" spellCheck={false} /></div><Button type="button" className="mt-6" onClick={() => void lookupRegistration()} disabled={busy}>{busy && <LoaderCircle className="animate-spin" />}Gegevens ophalen</Button></section>}

        {step === 2 && <section aria-labelledby="step-2"><h3 id="step-2" className="text-xl font-bold">Controleer de voertuiggegevens</h3>{rdwMessage && <p className="mt-3 rounded-xl bg-orange-50 p-4 text-sm text-orange-950" role="status">{rdwMessage}</p>}<div className="mt-6 grid gap-5 sm:grid-cols-2"><Field label="Merk" id="make" value={vehicle.make} required onChange={(value) => setVehicle({ ...vehicle, make: value })} /><Field label="Model/handelsbenaming" id="model" value={vehicle.model} required onChange={(value) => setVehicle({ ...vehicle, model: value })} /><Field label="Uitvoering" id="variant" value={vehicle.variant} onChange={(value) => setVehicle({ ...vehicle, variant: value })} /><Field label="Voertuigtype" id="vehicleType" value={vehicle.vehicleType} onChange={(value) => setVehicle({ ...vehicle, vehicleType: value })} /><Field label="Bouwjaar" id="year" type="number" value={vehicle.year} onChange={(value) => setVehicle({ ...vehicle, year: value })} /><Field label="Brandstof" id="fuel" value={vehicle.fuelType} onChange={(value) => setVehicle({ ...vehicle, fuelType: value })} /><Field label="Kleur" id="color" value={vehicle.color} onChange={(value) => setVehicle({ ...vehicle, color: value })} /></div><div className="mt-6 grid gap-5 lg:grid-cols-2"><QuestionCard icon={<ShieldCheck />} title="Is er btw te berekenen over de verkoopprijs?" description="Kies ja als de auto met afzonderlijk vermelde btw wordt verkocht. Weet je het niet? Controleer dit bij je boekhouder."><ChoiceButtons label="Btw te berekenen" value={condition.vatStatus} choices={[{ label: "Ja, btw-auto", value: "btw-auto" }, { label: "Nee, marge-auto", value: "marge-auto" }, { label: "Weet ik niet", value: "onbekend" }]} onChange={(value) => setCondition({ ...condition, vatStatus: value })} /></QuestionCard><QuestionCard icon={<Gauge />} title="Is de auto particulier gereden?" description="Kies wat het beste bij het recente gebruik past."><ChoiceButtons label="Particulier gereden" value={condition.privatelyDriven} choices={[{ label: "Ja", value: "ja" }, { label: "Nee", value: "nee" }]} onChange={(value) => setCondition({ ...condition, privatelyDriven: value })} /></QuestionCard></div></section>}


        {step === 2 && <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="vehicle-options"><h3 id="vehicle-options" className="text-xl font-bold">Welke opties heeft je auto?</h3><p className="mt-2 text-sm leading-6 text-slate-600">Vink aan wat aanwezig is. Opties zoals airco en navigatie worden niet door de openbare RDW-koppeling geleverd. Controleer ze daarom zelf; niet aangevinkt betekent niet automatisch afwezig.</p><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{["Airco", "Climate control", "Navigatie", "Cruise control", "Adaptieve cruise control", "Parkeersensoren", "Achteruitrijcamera", "Trekhaak", "Stoelverwarming", "Lederen bekleding", "Elektrische ramen", "Elektrische spiegels", "Lichtmetalen velgen", "Panoramadak / schuifdak", "Bluetooth", "Apple CarPlay / Android Auto", "Keyless entry", "LED-koplampen"].map((option) => <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-sm font-semibold transition-colors hover:bg-orange-50 ${condition.options?.includes(option) ? "border-orange-400 bg-orange-50" : "border-slate-200"}`}><input type="checkbox" className="size-5 shrink-0 accent-orange-500" checked={condition.options?.includes(option) ?? false} onChange={(event) => setCondition({ ...condition, options: event.target.checked ? [...(condition.options ?? []), option] : (condition.options ?? []).filter((value) => value !== option) })} />{option}</label>)}</div>
          <div className="mt-6 border-t border-slate-200 pt-5">
            <h4 className="font-bold">Overige opties</h4>
            <p className="mt-1 text-sm text-slate-600">Staat een optie er niet tussen? Voeg deze zelf toe (optioneel).</p>
            <div className="mt-3 space-y-3">
              {condition.customOptions.map((option, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    aria-label={`Overige optie ${index + 1}`}
                    placeholder="Bijv. Head-up display"
                    maxLength={MAX_CUSTOM_OPTION_LENGTH}
                    className="h-12 min-w-0 flex-1"
                    value={option}
                    onChange={(event) => {
                      const value = event.target.value;
                      setCondition((current) => ({ ...current, customOptions: current.customOptions.map((item, itemIndex) => itemIndex === index ? value : item) }));
                    }}
                  />
                  {condition.customOptions.length > 1 && <Button type="button" variant="outline" className="size-12 shrink-0" aria-label={`Overige optie ${index + 1} verwijderen`} onClick={() => setCondition((current) => ({ ...current, customOptions: current.customOptions.filter((_, itemIndex) => itemIndex !== index) }))}><X aria-hidden="true" /></Button>}
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" className="mt-3 min-h-11 border-orange-400 text-[#a64b00]" disabled={condition.customOptions.length >= MAX_CUSTOM_OPTIONS} onClick={() => setCondition((current) => ({ ...current, customOptions: current.customOptions.length < MAX_CUSTOM_OPTIONS ? [...current.customOptions, ""] : current.customOptions }))}><Plus aria-hidden="true" />Nog een optie toevoegen</Button>
            {condition.customOptions.length >= MAX_CUSTOM_OPTIONS && <p className="mt-2 text-sm text-slate-600">Je kunt maximaal {MAX_CUSTOM_OPTIONS} extra opties toevoegen.</p>}
          </div>
        </section>}

        {step === 3 && <section aria-labelledby="step-3">
          <h3 id="step-3" className="text-xl font-bold">Technische staat van je auto</h3>
          <p className="mt-2 max-w-3xl leading-7 text-slate-600">Met een paar korte vragen krijgen we een goed beeld van je auto en eventuele kleine gebreken. Hoe meer je vertelt, hoe beter we je kunnen helpen met een passend voorstel. Wil je iets extra toelichten? Dat kan gewoon in de tekstvelden.</p>
          <p className="mt-3 text-sm font-semibold text-slate-700">Vragen met een * zijn verplicht.</p>

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <QuestionCard icon={<Gauge />} title="Kilometerstand *" description="De huidige stand op de teller">
              <div className="relative mt-4 max-w-xs"><Input id="mileage" type="number" inputMode="numeric" min={0} max={3000000} value={condition.mileageKm} onChange={(event) => setCondition({ ...condition, mileageKm: event.target.value })} required className="h-14 pr-12 text-lg font-bold" aria-label="Kilometerstand" /><span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm font-semibold text-slate-500">km</span></div>
            </QuestionCard>

            <QuestionCard icon={<KeyRound />} title="Hoeveel sleutels zijn er? *" description="Kies het aantal dat je bij de auto hebt">
              <fieldset className="mt-4 min-w-0"><legend className="sr-only">Aantal sleutels</legend><div className="grid grid-cols-4 gap-2">{["1", "2", "3", "4"].map((count) => <button key={count} type="button" aria-pressed={condition.keyCount === count} onClick={() => setCondition({ ...condition, keyCount: count })} className={`min-h-14 rounded-xl border-2 px-2 py-2 text-center transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 ${condition.keyCount === count ? "border-[#ff9418] bg-orange-50 text-[#7a3600] shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50/50"}`}><span className="block text-xl font-black">{count}{count === "4" ? "+" : ""}</span><span className="block text-[.7rem] font-semibold">{count === "1" ? "sleutel" : "sleutels"}</span></button>)}</div></fieldset>
              {Number(condition.keyCount) >= 4 ? <div className="mt-3"><Label htmlFor="keys">Exact aantal</Label><Input id="keys" type="number" inputMode="numeric" min={4} max={10} value={condition.keyCount} onChange={(event) => setCondition({ ...condition, keyCount: event.target.value })} required className="mt-2 h-11 max-w-28" /></div> : <input id="keys" type="hidden" value={condition.keyCount} readOnly />}
            </QuestionCard>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <QuestionCard icon={<Star />} title="Hoe ziet de buitenkant eruit? *" description="Kies de staat en licht eventuele schade of gebruikssporen toe.">
              <ChoiceButtons label="Staat buitenkant" value={condition.exteriorRating} choices={conditionChoices} onChange={(value) => setCondition({ ...condition, exteriorRating: value })} /><TextField label="Toelichting buitenkant (optioneel)" id="exterior-notes" value={condition.damageNotes} placeholder="Bijvoorbeeld: kras op de rechterdeur" onChange={(value) => setCondition({ ...condition, damageNotes: value })} />
            </QuestionCard>
            <QuestionCard icon={<Star />} title="Hoe ziet het interieur eruit? *" description="Denk aan stoelen, dashboard, bekleding en geurtjes">
              <ChoiceButtons label="Staat interieur" value={condition.interiorRating} choices={conditionChoices} onChange={(value) => setCondition({ ...condition, interiorRating: value })} /><TextField label="Toelichting interieur (optioneel)" id="interior-notes" value={condition.interiorNotes ?? ""} placeholder="Bijvoorbeeld: slijtage aan de bestuurdersstoel" onChange={(value) => setCondition({ ...condition, interiorNotes: value })} />
            </QuestionCard>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">

            <QuestionCard icon={<ChevronRight />} title="Ophalen of brengen? *" description="Kies één van de onderstaande opties (verplicht). We stemmen de afspraak en eventuele transportkosten vooraf met je af.">
              <ChoiceButtons label="Ophalen of brengen" value={condition.transport ?? ""} choices={transportChoices} onChange={(value) => { setCondition({ ...condition, transport: value }); if (error === transportRequiredMessage) setError(""); }} />
            </QuestionCard>
            <QuestionCard icon={<MessageSquare />} title="Nog iets dat we moeten weten?" description="Bijzonderheden die hierboven niet zijn genoemd">
              <TextField label="Overige opmerkingen (optioneel)" id="remarks" value={condition.remarks} placeholder="Typ hier je aanvullende informatie" onChange={(value) => setCondition({ ...condition, remarks: value })} />
            </QuestionCard>
          </div>
          <details ref={extraDetails} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50">
            <summary className="cursor-pointer rounded-2xl px-5 py-4 font-bold text-slate-700 focus-visible:outline-orange-500">Extra technische gegevens (optioneel)</summary>
            <div className="grid gap-5 p-4 pt-1 lg:grid-cols-2">
              <QuestionCard icon={<Wrench />} title="Zijn er technische gebreken?" description="Denk aan storingslampjes, motor of versnellingsbak">
                <ChoiceButtons label="Snelle keuze voor technische staat" value={condition.technicalIssues} choices={[{ label: "Geen gebreken", value: "Geen bekende technische gebreken" }, { label: "Start en rijdt", value: "Start en rijdt" }, { label: "Gebrek aanwezig", value: "Technisch gebrek aanwezig" }]} onChange={(value) => setCondition({ ...condition, technicalIssues: value })} />
                <TextField label="Toelichting (optioneel)" id="technical" value={condition.technicalNotes} placeholder="Bijvoorbeeld: motorlampje brandt" onChange={(value) => setCondition({ ...condition, technicalNotes: value })} />
              </QuestionCard>

              <QuestionCard icon={<Gauge />} title="Accucapaciteit" description="Resterende capaciteit van de aandrijfaccu (State of Health), indien bekend.">
                <label className="mt-4 flex items-center gap-2"><input type="checkbox" checked={condition.batteryCapacity === "n.v.t."} onChange={(event) => setCondition({ ...condition, batteryCapacity: event.target.checked ? "n.v.t." : "" })} /> Niet van toepassing</label>
                <div className="mt-3"><Label htmlFor="battery-capacity">Accucapaciteit (%)</Label><Input id="battery-capacity" type="number" min={0} max={100} step={1} disabled={condition.batteryCapacity === "n.v.t."} value={condition.batteryCapacity === "n.v.t." ? "" : condition.batteryCapacity} onChange={(event) => setCondition({ ...condition, batteryCapacity: event.target.value })} placeholder="Onbekend" className="mt-2 h-12" /></div>
              </QuestionCard>
              <QuestionCard icon={<Gauge />} title="Bandenprofiel" description="Vul de laagste bekende profieldiepte in millimeters in.">
                <div className="mt-4"><Label htmlFor="tire-depth">Bandenprofiel (mm)</Label><Input id="tire-depth" type="number" min={0} max={30} step="0.1" value={condition.tireDepth} onChange={(event) => setCondition({ ...condition, tireDepth: event.target.value })} placeholder="Onbekend" className="mt-2 h-12" /></div>
              </QuestionCard>
              <QuestionCard icon={<Wrench />} title="Staat van de remmen" description="Kies de bekende staat van de remmen.">
                <ChoiceButtons label="Remmen" value={condition.brakeCondition} choices={[{ label: "Goed", value: "goed" }, { label: "Matig", value: "matig" }, { label: "Versleten", value: "versleten" }, { label: "Onbekend", value: "onbekend" }]} onChange={(value) => setCondition({ ...condition, brakeCondition: value })} />
              </QuestionCard>
              <QuestionCard icon={<ShieldCheck />} title="Schadeverleden" description="Heeft de auto voor zover bekend eerder schade gehad?">
                <ChoiceButtons label="Schadeverleden" value={condition.damageHistory} choices={[{ label: "Ja", value: "ja" }, { label: "Nee", value: "nee" }, { label: "Onbekend", value: "onbekend" }]} onChange={(value) => setCondition({ ...condition, damageHistory: value })} />
              </QuestionCard>
              <QuestionCard icon={<ShieldCheck />} title="Hoe is de auto onderhouden?" description="Kies de optie die het beste past">
                <ChoiceButtons label="Onderhoudshistorie" value={condition.maintenanceDescription} choices={[{ label: "Dealer", value: "Dealeronderhouden" }, { label: "Vakgarage", value: "Onderhouden door vakgarage" }, { label: "Zelf/anders", value: "Zelf of anders onderhouden" }, { label: "Onbekend", value: "Onderhoudshistorie onbekend" }]} onChange={(value) => setCondition({ ...condition, maintenanceDescription: value })} />
                <TextField label="Toelichting (optioneel)" id="maintenance" value={condition.maintenanceNotes} placeholder="Bijvoorbeeld: laatste beurt uitgevoerd in mei" onChange={(value) => setCondition({ ...condition, maintenanceNotes: value })} />
              </QuestionCard>

              <QuestionCard icon={<ShieldCheck />} title="Zijn de onderhoudsboekjes aanwezig?" description="Een digitale registratie is net zo waardevol om te vermelden">
                <ChoiceButtons label="Onderhoudsboekjes" value={condition.maintenanceRecords} choices={[{ label: "Fysiek", value: "fysiek aanwezig" }, { label: "Digitaal", value: "digitaal aanwezig" }, { label: "Beide", value: "fysiek en digitaal aanwezig" }, { label: "Niet aanwezig", value: "niet aanwezig" }]} onChange={(value) => setCondition({ ...condition, maintenanceRecords: value })} />
              </QuestionCard>

              <QuestionCard icon={<MessageSquare />} title="Is er rook- of dierenlucht aanwezig?" description="Geuren zijn lastig op foto’s te beoordelen en daarom belangrijk om apart te noemen">
                <ChoiceButtons label="Rook- of dierenlucht" value={condition.smokeOrPets} choices={[{ label: "Nee", value: "niet aanwezig" }, { label: "Rooklucht", value: "rooklucht aanwezig" }, { label: "Dierenlucht", value: "dierenlucht aanwezig" }, { label: "Beide", value: "rook- en dierenlucht aanwezig" }]} onChange={(value) => setCondition({ ...condition, smokeOrPets: value })} />
              </QuestionCard>
            </div>
          </details>
        </section>}

        {step === 4 && <section aria-labelledby="step-4">
          {!mobilePhotoDevice && photos.length === 0 && <PhotoHandoff attempt={idempotencyKey} vehicle={vehicle} condition={condition} onClaimed={onClaimed} />}
          <h3 id="step-4" className="text-xl font-bold">Laat je auto duidelijk zien</h3>
          <div ref={photoFeedback} aria-live="polite">
            {photoPreparation && <p className="mt-4 flex items-center gap-2 rounded-xl bg-orange-50 p-4 font-semibold text-[#854000]" role="status"><LoaderCircle className="size-4 animate-spin" />{photoPreparation}</p>}
            {error && <p className="mt-4 rounded-xl bg-red-50 p-4 font-semibold text-red-800" role="alert">{error}</p>}
          </div>
          {mobilePhotoDevice ? (
            <MobilePhotoStep photos={photos} disabled={preparingPhotos} onPhoto={saveCapture}
              onSelect={(files, replace) => addPhotos(files, undefined, replace)}
              onRemove={(file) => setPhotos((current) => current.filter((photo) => photo !== file))} />
          ) : <>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label htmlFor="camera-photo" className="relative flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-[#ff9418] bg-orange-50 p-5 text-center transition-colors hover:bg-orange-100 active:bg-orange-200"><Camera className="size-7 text-[#a64b00]" /><span className="mt-2 font-bold">Maak een foto</span><span className="mt-1 text-xs text-slate-600">Op telefoon of tablet opent dit de camera</span><input id="camera-photo" disabled={preparingPhotos} aria-label="Maak een extra autofoto" type="file" accept={CAMERA_PHOTO_ACCEPT} capture="environment" className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" onChange={(event) => void selectPhotos(event)} /></label>

              <label htmlFor="photos" className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-5 text-center transition-colors hover:border-[#a64b00] hover:bg-orange-50 active:bg-orange-100"><Camera className="size-7 text-[#a64b00]" /><span className="mt-2 font-bold">Kies foto’s uit je apparaat</span><span className="mt-1 text-xs text-slate-500">JPEG, PNG of WebP · grote foto’s worden automatisch verkleind</span></label>
              <input id="photos" disabled={preparingPhotos} type="file" accept={LIBRARY_PHOTO_ACCEPT} multiple className="sr-only" onChange={(event) => void selectPhotos(event)} />
            </div>
            <p className="mt-5 max-w-3xl leading-7 text-slate-600">Met duidelijke foto’s kunnen garages je auto beter beoordelen. Gebruik de voorbeelden hieronder en laat eventuele schade van dichtbij zien.</p>
            <PhotoAnglePicker photos={photos} disabled={preparingPhotos} onRemove={(file) => setPhotos((current) => current.filter((photo) => photo !== file))} onSelect={(file, prefix) => addPhotos([file], prefix)} />
            <p className="mt-4 text-sm text-slate-600">Let erop dat gezichten, documenten, huisnummers en andere persoonsgegevens niet zichtbaar zijn.</p>
            <ul className="mt-4 space-y-2">{photos.map((photo, index) => <li key={`${photo.name}-${photo.size}-${index}`} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 rounded-lg bg-slate-50 p-3 text-sm"><PhotoPreview file={photo} alt={`Geselecteerde foto: ${photo.name}`} className="row-span-2 h-16 w-20 rounded-lg object-cover" /><span className="min-w-0 truncate">{photo.name}</span><button type="button" disabled={preparingPhotos} className="justify-self-start font-bold text-[#a64b00] underline disabled:opacity-60" onClick={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))}>Verwijderen</button></li>)}</ul>
          </>}
          <p className="mt-3 text-sm text-slate-500">Geselecteerd: {photos.length} van {MAX_PHOTOS}. Na vernieuwen moet je foto’s opnieuw kiezen.</p>
        </section>}

        {step === 5 && <section aria-labelledby="step-5"><h3 id="step-5" className="text-xl font-bold">Contactgegevens</h3><p className="mt-2 max-w-3xl leading-7 text-slate-600">Met deze gegevens kunnen we persoonlijk contact met je opnemen over een mogelijk bod. Je postcode helpt ons om de afstand tot een mogelijke koper te bepalen. Je contactgegevens zijn niet zichtbaar in het algemene dealeraanbod.</p><p className="mt-3 text-sm font-semibold text-slate-700">Velden met een * zijn verplicht. Zonder deze gegevens kunnen we je niet bereiken.</p><div className="mt-6 grid gap-5 sm:grid-cols-2"><Field label="Naam" id="fullName" value={seller.fullName} required autoComplete="name" onChange={(value) => setSeller({ ...seller, fullName: value })} /><Field label="E-mailadres" id="email" type="email" value={seller.email} required autoComplete="email" onChange={(value) => setSeller({ ...seller, email: value })} /><Field label="Telefoonnummer" id="phone" type="tel" value={seller.phone} required autoComplete="tel" onChange={(value) => setSeller({ ...seller, phone: value })} /><Field label="Postcode" id="postalCode" value={seller.postalCode} required autoComplete="postal-code" onChange={(value) => setSeller({ ...seller, postalCode: value })} /></div><div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#a64b00]" aria-hidden="true" /><div className="min-w-0"><h4 className="text-sm font-bold text-slate-950">Uw privacy is belangrijk voor ons</h4><p className="mt-1 text-sm leading-6 text-slate-600">Wij gaan zorgvuldig om met uw persoonsgegevens. We verwerken uw gegevens om uw aanvraag te beoordelen, contact met u op te nemen en de verdere afhandeling te verzorgen. Alleen voor een afgesproken vervolg worden noodzakelijke contactgegevens met de betrokken koper gedeeld. Aanmelden is geen toestemming voor nieuwsbrieven. Lees meer over de verwerking van uw gegevens en uw privacyrechten in onze <Link href="/privacy-en-voorwaarden#privacy" target="_blank" rel="noopener noreferrer" className="font-bold text-[#a64b00] underline">privacy-informatie (opent in een nieuw tabblad)</Link>.</p></div></div><div className="mt-7 rounded-2xl border border-orange-200 bg-orange-50/70 p-5"><h4 className="font-black text-slate-950">Mis ons persoonlijke voorstel niet</h4><ul className="mt-4 grid gap-3 text-sm font-semibold text-slate-700 sm:grid-cols-3"><Benefit>Vrijblijvend</Benefit><Benefit>Persoonlijk voorstel</Benefit><Benefit>Helemaal gratis</Benefit></ul></div><div className="absolute -left-[10000px]" aria-hidden="true"><Label htmlFor="website">Website</Label><Input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></div></section>}

        {step === 6 && <section aria-labelledby="step-6"><h3 id="step-6" className="text-xl font-bold">Klaar om je aanvraag te versturen?</h3><p className="mt-2 leading-7 text-slate-600">Bekijk je gegevens nog één keer rustig. Wil je iets aanpassen? Klik dan bij het onderdeel op ‘Wijzigen’.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><Summary title="Voertuig" onEdit={() => move(2)} lines={[vehicle.registration, `${vehicle.make} ${vehicle.model}`, [vehicle.year, vehicle.fuelType, vehicle.color].filter(Boolean).join(" · "), [condition.vatStatus, condition.privatelyDriven ? `particulier gereden: ${condition.privatelyDriven}` : ""].filter(Boolean).join(" · "), selectedOptions.length ? `Opties: ${selectedOptions.join(", ")}` : ""]} /><Summary title="Staat" onEdit={() => move(3)} lines={[`${condition.mileageKm} km`, `${condition.keyCount} sleutel(s)`, `Buitenkant: ${conditionLabels[condition.exteriorRating]} · Interieur: ${conditionLabels[condition.interiorRating]}`, condition.damageNotes ? `Buitenkant: ${condition.damageNotes}` : "", condition.interiorNotes ? `Interieur: ${condition.interiorNotes}` : "", condition.maintenanceRecords, condition.smokeOrPets, condition.transport ? `Ophalen of brengen: ${condition.transport}` : ""]} /><Summary title="Foto’s" onEdit={() => move(4)} lines={[`${photos.length} foto(’s) geselecteerd`, "Foto’s worden privé opgeslagen en eerst gecontroleerd."]} /><Summary title="Contact" onEdit={() => move(5)} lines={[seller.fullName, seller.email, seller.phone, seller.postalCode]} /></div><div className="mt-6 rounded-2xl bg-slate-50 p-5"><p className="font-bold text-slate-950">Tevreden met wat je hebt ingevuld?</p><p className="mt-2 text-sm leading-6 text-slate-600">Je aanvraag is gratis en vrijblijvend. Versturen is geen marketingtoestemming en garandeert geen bod of verkoop. Lees eerst de <Link href="/privacy-en-voorwaarden" target="_blank" rel="noopener noreferrer" className="font-bold text-[#a64b00] underline">algemene voorwaarden en privacyverklaring (opent in een nieuw tabblad)</Link>.</p>
          <label htmlFor="terms-accepted" className={`mt-4 flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border-2 p-4 text-sm font-semibold leading-6 ${termsAccepted ? "border-orange-400 bg-orange-50" : "border-slate-300 bg-white"}`}>
            <input id="terms-accepted" name="termsAccepted" type="checkbox" required disabled={busy || preparingPhotos} checked={termsAccepted} onChange={(event) => { setTermsAccepted(event.target.checked); if (error === "Ga eerst akkoord met de voorwaarden.") setError(""); }} className="mt-0.5 size-6 shrink-0 accent-orange-500" aria-describedby="terms-help" />
            <span>Ik ga akkoord met de algemene voorwaarden en heb de privacyverklaring gelezen. <span aria-hidden="true">*</span></span>
          </label>
          <p id="terms-help" className="mt-2 text-sm text-slate-600">Verplicht om je aanvraag te versturen. Versie {LEGAL_VERSION}. Je aanvraag blijft gratis en vrijblijvend. <a href={LEGAL_DOWNLOAD} download className="font-bold text-[#a64b00] underline">Download en bewaar de voorwaarden en privacyverklaring</a>.</p>
        </div></section>}
      </div>

      {step !== 1 && <p className="mt-6 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm font-semibold text-[#854000] sm:items-center"><Check className="mt-0.5 size-5 shrink-0 text-[#a64b00] sm:mt-0" aria-hidden="true" /><span><strong>{step === 3 ? "Bedankt zover!" : step >= 5 ? "Bijna klaar!" : "Goed bezig!"}</strong>{" "}{step === 3 ? "U bent over de helft van de aanvraag!" : step === stepLabels.length ? "Controleer je gegevens en verstuur je aanvraag." : `Nog slechts ${stepLabels.length - step} ${stepLabels.length - step === 1 ? "stap" : "stappen"} voor een volledige aanvraag.`}</span></p>}
      {error && step !== 4 && <p className="mt-6 rounded-xl bg-red-50 p-4 font-semibold text-red-800" role="alert">{error}</p>}
      {submitStatus && <p className="mt-6 flex items-center gap-2 rounded-xl bg-orange-50 p-4 text-orange-950" role="status" aria-live="polite"><LoaderCircle className="size-4 animate-spin" />{submitStatus}</p>}
      <div className="mt-8 flex flex-wrap justify-between gap-3 [&>button]:flex-1 sm:[&>button]:flex-none">
        <Button type="button" variant="outline" onClick={() => move(Math.max(1, step - 1))} disabled={step === 1 || busy || preparingPhotos}><ChevronLeft />Vorige</Button>
        {step > 1 && step < 6 ? <Button type="button" onClick={next} disabled={busy || preparingPhotos}>Volgende<ChevronRight /></Button> : null}
        {step === 6 ? <Button type="submit" disabled={!termsAccepted || busy || preparingPhotos}>{busy ? <LoaderCircle className="animate-spin" /> : <Check />}Aanvraag versturen</Button> : null}
      </div>
      </fieldset>
    </form>
  );
}

function Field({ label, id, value, onChange, type = "text", required, autoComplete }: { label: string; id: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; autoComplete?: string }) {
  return <div><Label htmlFor={id}>{label}{required ? " *" : ""}</Label><Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} autoComplete={autoComplete} className="mt-2 h-12" /></div>;
}

function TextField({ label, id, value, onChange, placeholder }: { label: string; id: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <div className="mt-4"><Label htmlFor={id}>{label}</Label><Textarea id={id} value={value} placeholder={placeholder} maxLength={1500} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-24 resize-y bg-white" /></div>;
}

function QuestionCard({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return <article className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition-shadow hover:shadow-sm sm:p-5"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-100 text-[#a64b00] [&_svg]:size-5" aria-hidden="true">{icon}</span><div className="min-w-0"><h4 className="font-bold text-slate-950">{title}</h4><p className="mt-1 text-sm leading-5 text-slate-600">{description}</p></div></div>{children}</article>;
}

function ChoiceButtons({ label, value, choices, onChange }: { label: string; value: string; choices: { label: string; value: string }[]; onChange: (value: string) => void }) {
  return <fieldset className="mt-4 min-w-0"><legend className="sr-only">{label}</legend><div className="flex flex-wrap gap-2">{choices.map((choice) => { const selected = value === choice.value; return <button key={choice.value} type="button" aria-pressed={selected} onClick={() => onChange(choice.value)} className={`min-h-11 max-w-full whitespace-normal rounded-2xl border px-3.5 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 ${selected ? "border-[#ff9418] bg-[#ff9418] text-black shadow-sm" : "border-slate-300 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50"}`}>{selected && <Check className="mr-1 inline size-4" aria-hidden="true" />}{choice.label}</button>; })}</div></fieldset>;
}

const conditionLabels: Record<string, string> = { "5": "Nieuw", "4": "Zo goed als nieuw", "3": "Normale gebruikssporen", "2": "Veel gebruikssporen", "1": "Beschadigd / herstel nodig" };
const conditionChoices = ["5", "4", "3", "2", "1"].map((value) => ({ value, label: conditionLabels[value] }));

function Benefit({ children }: { children: React.ReactNode }) {
  return <li className="flex items-center gap-2"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#ff9418] text-black"><Check className="size-4" aria-hidden="true" /></span>{children}</li>;
}

function Summary({ title, lines, onEdit }: { title: string; lines: string[]; onEdit: () => void }) {
  return <article className="min-w-0 rounded-xl border border-slate-200 p-4 [overflow-wrap:anywhere] sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">{title}</h4><button type="button" onClick={onEdit} className="text-sm font-bold text-[#a64b00] underline">Wijzigen</button></div>{lines.filter(Boolean).map((line) => <p key={line} className="mt-2 text-sm text-slate-600">{line}</p>)}</article>;
}
