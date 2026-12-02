import { NextResponse } from "next/server";

// Private sellers no longer use a self-service account. Keep the retired endpoint
// explicit for old clients without creating an Auth user or sending an OTP.
export async function POST() {
  return NextResponse.json({ error: "Neem contact op met Thijs via info@thijskooptuwauto.nl of 0314-642419 voor vragen over je aanvraag." }, { status: 410 });
}
