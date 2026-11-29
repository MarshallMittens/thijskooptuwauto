import { formatRegistration } from "../applications/schema";
import { formatAmsterdamDateTime } from "../time/format";

export const DEALER_LISTING_PHOTO_CID = "dealer-listing-photo";

export type DealerListingEmailDetails = {
  listingId: string;
  vehicle: {
    registration: string;
    make: string | null;
    model: string | null;
    variant: string | null;
    year: number | null;
    fuelType: string | null;
    color: string | null;
  };
  mileageKm: number | null;
  endsAt: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export function buildDealerListingEmail(details: DealerListingEmailDetails, appUrl: string) {
  const { vehicle } = details;
  const registration = formatRegistration(vehicle.registration);
  const vehicleTitle = [vehicle.make, vehicle.model].filter((value) => value?.trim()).join(" ") || "Auto";
  const subjectTitle = vehicleTitle.replace(/[\r\n]+/g, " ");
  const subject = `Nieuwe auto beschikbaar: ${subjectTitle} – ${registration}`;
  const logoUrl = new URL("/tkua-logo.png", appUrl).toString();
  const listingUrl = new URL(`/dealer/aanbod/${encodeURIComponent(details.listingId)}`, appUrl).toString();
  const deadline = formatAmsterdamDateTime(details.endsAt);
  const announcement = "Thijs heeft deze aanvraag goedgekeurd. De auto staat nu in het dealerportaal en je kunt een bod plaatsen.";
  const rows: [string, string][] = [
    ["Merk", vehicle.make ?? ""],
    ["Model", vehicle.model ?? ""],
    ["Uitvoering", vehicle.variant ?? ""],
    ["Bouwjaar", vehicle.year === null ? "" : String(vehicle.year)],
    ["Brandstof", vehicle.fuelType ?? ""],
    ["Kleur", vehicle.color ?? ""],
    ["Kilometerstand", details.mileageKm === null ? "" : `${details.mileageKm.toLocaleString("nl-NL")} km`],
  ].filter((row): row is [string, string] => Boolean(row[1].trim()));

  const text = [
    "Deze auto is beschikbaar",
    announcement,
    vehicleTitle,
    `Kenteken: ${registration}`,
    ...rows.map(([label, value]) => `${label}: ${value}`),
    `Bieden tot: ${deadline} (Nederlandse tijd)`,
    `Bekijk de auto en bied: ${listingUrl}`,
    "Bekijk alle gegevens, foto's en de actuele status in het dealerportaal.",
    "Met vriendelijke groet,",
    "Thijs Bongers",
    "Thijs koopt uw auto",
    "0314-642419",
    "info@thijskooptuwauto.nl",
  ].join("\n\n");

  const html = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#111111;-webkit-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">Nieuw aanbod: ${escapeHtml(vehicleTitle)}, kenteken ${escapeHtml(registration)}. Goedgekeurd door Thijs en beschikbaar in het dealerportaal.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
      <tr><td style="padding:24px;background-color:#090909;border-bottom:4px solid #ff8a00;border-radius:16px 16px 0 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="96" valign="middle"><img src="${escapeHtml(logoUrl)}" alt="Thijs koopt uw auto" width="96" height="97" style="display:block;width:96px;height:auto;border:0"></td>
          <td valign="middle" align="right" style="padding-left:16px;color:#ffffff;font-size:18px;font-weight:bold;line-height:1.5">Nieuw aanbod<br><span style="color:#ff9b27;font-size:14px;font-weight:normal">Voor aangesloten autobedrijven</span></td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:24px 24px 20px;font-size:16px;line-height:1.7">
        <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2;letter-spacing:-0.5px">Deze auto is beschikbaar</h1>
        <p style="margin:0">${announcement}</p>
      </td></tr>
      <tr><td align="center" style="padding:0 24px"><img src="cid:${DEALER_LISTING_PHOTO_CID}" alt="Foto van ${escapeHtml(vehicleTitle)}" width="320" style="display:block;width:100%;max-width:320px;height:auto;border:0;border-radius:8px"></td></tr>
      <tr><td style="padding:24px;font-size:16px;line-height:1.7">
        <h2 style="margin:0 0 16px;font-size:24px;line-height:1.3;overflow-wrap:anywhere">${escapeHtml(vehicleTitle)}</h2>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border:2px solid #111111;border-radius:8px;background-color:#f9cf00"><tr>
          <td style="padding:8px;background-color:#003f8f;border-radius:5px 0 0 5px;color:#ffffff;font-size:13px;font-weight:bold;text-align:center">NL</td>
          <td style="padding:4px 12px;color:#111111;font-family:'Arial Black',Arial,sans-serif;font-size:28px;font-weight:900;letter-spacing:2px;line-height:1.5;white-space:nowrap">${escapeHtml(registration)}</td>
        </tr></table>
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;font-size:16px;line-height:1.6"><caption style="text-align:left;padding-bottom:8px;font-weight:bold">Autogegevens</caption><tbody>
          ${rows.map(([label, value]) => `<tr><th scope="row" align="left" valign="top" style="width:42%;padding:10px 12px 10px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:normal">${escapeHtml(label)}</th><td valign="top" style="padding:10px 0;border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere">${escapeHtml(value)}</td></tr>`).join("")}
        </tbody></table>
        <p style="margin:24px 0 16px;padding:16px;background-color:#fff5e6;border:1px solid #ffd19b;border-radius:8px"><strong>Bieden tot</strong><br>${escapeHtml(deadline)} <span style="font-size:14px">(Nederlandse tijd)</span></p>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px"><tr><td style="border-radius:8px;background-color:#ff8a00"><a href="${escapeHtml(listingUrl)}" style="display:inline-block;padding:14px 20px;color:#111111;font-size:16px;font-weight:bold;line-height:1.5;text-decoration:none">Bekijk de auto en bied</a></td></tr></table>
        <p style="margin:0 0 24px;color:#475569;font-size:16px">Bekijk alle gegevens, foto's en de actuele status in het dealerportaal.</p>
        <p style="margin:0 0 8px">Met vriendelijke groet,</p>
        <p style="margin:0;font-size:22px;font-weight:bold;color:#a64b00">Thijs Bongers</p>
        <p style="margin:0 0 12px;font-weight:bold">Thijs koopt uw auto</p>
        <p style="margin:0;font-size:16px;line-height:1.8"><a href="tel:+31314642419" style="color:#a64b00;text-decoration:none">0314-642419</a><br><a href="mailto:info@thijskooptuwauto.nl" style="color:#a64b00;text-decoration:none">info@thijskooptuwauto.nl</a></p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  return { subject, html, text };
}
