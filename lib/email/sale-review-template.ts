export type SaleReviewEmailDetails = {
  fullName: string;
  reviewUrl: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

/** A neutral, one-time request for genuine feedback; never incentives or preselected ratings. */
export function buildSaleReviewEmail(details: SaleReviewEmailDetails, appUrl: string) {
  const fullName = details.fullName.trim().replace(/[\r\n]+/g, " ").slice(0, 120);
  const greeting = fullName ? "Beste " + fullName + "," : "Beste klant,";
  const logoUrl = new URL("/tkua-logo.png", appUrl).toString();
  const subject = "Bedankt voor de verkoop van uw auto – deel uw ervaring";
  const text = [
    greeting,
    "Bedankt dat u uw auto via Thijskooptuwauto heeft verkocht.",
    "Wij horen graag hoe u de verkoop heeft ervaren. Wilt u een minuut de tijd nemen om een eerlijke Google-review achter te laten? Ook als iets beter kon, horen wij dat graag.",
    "Uw ervaring delen op Google: " + details.reviewUrl,
    "Dit is een eenmalig verzoek naar aanleiding van de afgeronde verkoop. Geen interesse? U hoeft niets te doen. Als u liever geen reviewverzoeken ontvangt, kunt u dit laten weten via info@thijskooptuwauto.nl.",
    "Met vriendelijke groet,",
    "Thijs Bongers",
    "Thijskooptuwauto.nl",
    "info@thijskooptuwauto.nl",
  ].join("\n\n");

  const html = [
    '<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>" + escapeHtml(subject) + "</title></head>",
    '<body style="margin:0;padding:0;background:#f8f6f2;color:#111;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">',
    '<div style="display:none;max-height:0;overflow:hidden">Bedankt voor de verkoop van uw auto. Deel uw eerlijke ervaring via Google.</div>',
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8f6f2"><tr><td align="center" style="padding:24px 12px">',
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="640" style="width:100%;max-width:640px;border-radius:16px;overflow:hidden;background:#fff;border:1px solid #e2e8f0">',
    '<tr><td style="padding:22px 26px;background:#090909;border-bottom:4px solid #f7941e">',
    '<img src="' + escapeHtml(logoUrl) + '" width="90" height="91" alt="Thijskooptuwauto" style="display:block;width:90px;height:auto;border:0"></td></tr>',
    '<tr><td style="padding:30px 26px;font-size:16px;line-height:1.75">',
    '<h1 style="font-size:27px;line-height:1.2;margin:0 0 22px">Bedankt voor het vertrouwen!</h1>',
    '<p style="margin:0 0 18px">' + escapeHtml(greeting) + '</p>',
    '<p style="margin:0 0 18px">Bedankt dat u uw auto via Thijskooptuwauto heeft verkocht.</p>',
    '<p style="margin:0 0 24px">Wij horen graag hoe u de verkoop heeft ervaren. Wilt u een minuut de tijd nemen om een <strong>eerlijke Google-review</strong> achter te laten? Ook als iets beter kon, horen wij dat graag.</p>',
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:8px;background:#f7941e">',
    '<a href="' + escapeHtml(details.reviewUrl) + '" style="display:inline-block;padding:15px 22px;font-size:16px;font-weight:bold;text-decoration:none;color:#111">Schrijf een Google-review</a>',
    '</td></tr></table>',
    '<p style="margin:24px 0;color:#64748b;font-size:13px">Dit is een eenmalig verzoek na uw autoverkoop. Geen interesse? U hoeft niets te doen. U kunt aangeven geen reviewverzoeken meer te willen ontvangen via <a href="mailto:info@thijskooptuwauto.nl?subject=Geen%20reviewverzoeken" style="color:#a64b00">info@thijskooptuwauto.nl</a>.</p>',
    '<p style="margin:0 0 8px">Met vriendelijke groet,</p>',
    '<p style="margin:0;font-size:22px;font-weight:bold;color:#a64b00">Thijs Bongers</p>',
    '<p style="margin:0;font-weight:bold">Thijskooptuwauto.nl</p>',
    '</td></tr></table></td></tr></table></body></html>',
  ].join("");

  return { subject, text, html };
}
