import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAppUrl } from "@/lib/config/app-url";
import { formatRegistration } from "@/lib/applications/schema";

type Item = { event_type:string; entity_type:string; entity_id:string; recipient:string; idempotency_key:string; payload:unknown };
const applicationSchema=z.object({id:z.string().uuid(),vehicle_id:z.string().uuid(),public_reference:z.string().regex(/^[0-9a-f]{24}$/)});
const vehicleSchema=z.object({registration_normalized:z.string().min(1),make:z.string().nullable(),model:z.string().nullable()});
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);

export async function loadInternalApplicationEmail(admin:SupabaseClient,item:Item){
  if(item.event_type!=="application.internal_received"||item.entity_type!=="application"||!z.string().uuid().safeParse(item.entity_id).success
    ||!z.string().email().safeParse(item.recipient).success||item.recipient!==item.recipient.trim().toLowerCase()
    ||item.idempotency_key!==`application.internal_received:${item.entity_id}:${createHash("md5").update(item.recipient).digest("hex")}`
    ||!z.object({application_id:z.literal(item.entity_id)}).safeParse(item.payload).success)throw new Error("notification_invalid");
  const allowed=await admin.from("application_alert_recipients").select("email,enabled").eq("email",item.recipient).eq("enabled",true).maybeSingle();
  if(allowed.error)throw new Error("notification_data_unavailable");
  if(allowed.data?.email!==item.recipient||allowed.data.enabled!==true)throw new Error("notification_not_eligible");
  const result=await admin.from("applications").select("id,vehicle_id,public_reference").eq("id",item.entity_id).maybeSingle();
  if(result.error)throw new Error("notification_data_unavailable");
  if(!result.data)throw new Error("notification_not_eligible");
  const app=applicationSchema.safeParse(result.data);
  if(!app.success||app.data.id!==item.entity_id)throw new Error("notification_data_unavailable");
  const car=await admin.from("vehicles").select("registration_normalized,make,model").eq("id",app.data.vehicle_id).maybeSingle();
  const parsed=vehicleSchema.safeParse(car.data);
  if(car.error||!parsed.success)throw new Error("notification_data_unavailable");
  const current=await admin.from("application_alert_recipients").select("email,enabled").eq("email",item.recipient).eq("enabled",true).maybeSingle();
  if(current.error)throw new Error("notification_data_unavailable");
  if(current.data?.email!==item.recipient||current.data.enabled!==true)throw new Error("notification_not_eligible");
  const title=[parsed.data.make,parsed.data.model].filter(Boolean).join(" ").replace(/[\r\n]/g," ")||"Auto";
  const plate=formatRegistration(parsed.data.registration_normalized);
  const url=new URL(`/beheer/aanvragen/${app.data.id}`,getAppUrl()).toString();
  const logo=new URL("/tkua-logo.png",getAppUrl()).toString();
  const subject=`Nieuwe autoaanvraag: ${title} – ${plate}`;
  const text=`Er is een nieuwe autoaanvraag binnengekomen.\n\nAuto: ${title}\nKenteken: ${plate}\nAanvraagnummer: ${app.data.public_reference}\n\nBekijk de aanvraag en foto's in het beveiligde beheerportaal:\n${url}\n\nDeze aanvraag is nog niet automatisch goedgekeurd of aangeboden aan dealers.`;
  const html=`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#111"><table role="presentation" width="100%"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="640" style="width:100%;max-width:640px;background:white;border-radius:16px;overflow:hidden" cellpadding="0" cellspacing="0"><tr><td style="padding:24px;background:#090909;border-bottom:4px solid #ff8a00"><img src="${escape(logo)}" alt="Thijs koopt uw auto" width="96" style="display:block;border:0"></td></tr><tr><td style="padding:24px;font-size:16px;line-height:1.7"><h1 style="font-size:26px">Nieuwe autoaanvraag</h1><p>Er is een nieuwe aanvraag binnengekomen.</p><h2 style="font-size:22px">${escape(title)}</h2><p><strong>Kenteken: ${escape(plate)}</strong><br>Aanvraagnummer: ${escape(app.data.public_reference)}</p><p><a href="${escape(url)}" style="display:inline-block;padding:14px 20px;background:#ff8a00;border-radius:8px;color:#111;text-decoration:none;font-weight:bold">Bekijk de aanvraag</a></p><p>Bekijk de gegevens en foto's in het beveiligde beheerportaal. Deze aanvraag is nog niet automatisch goedgekeurd of aangeboden aan dealers.</p></td></tr></table></td></tr></table></body></html>`;
  return {subject,text,html};
}
