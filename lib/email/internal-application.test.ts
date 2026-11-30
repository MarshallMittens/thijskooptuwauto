import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe,it,expect,vi } from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/config/app-url",()=>({getAppUrl:()=>"https://example.test"}));
import { loadInternalApplicationEmail } from "./internal-application";
const id="10000000-0000-4000-8000-000000000001",carId="10000000-0000-4000-8000-000000000002";
const recipient="staff@example.test";
const item={event_type:"application.internal_received",entity_type:"application",entity_id:id,recipient,idempotency_key:`application.internal_received:${id}:${createHash("md5").update(recipient).digest("hex")}`,payload:{application_id:id}};
function fixture(){
 const tables:Record<string,Record<string,unknown>[]>= {application_alert_recipients:[{email:recipient,enabled:true}],applications:[{id,vehicle_id:carId,public_reference:"abcdefabcdefabcdefabcdef"}],vehicles:[{id:carId,make:"Kia",model:"Ceed",registration_normalized:"12AB34"}]};
 const errors=new Set<string>();
 const from=vi.fn((table:string)=>{const filters:[string,unknown][]=[];const q={select(){return q;},eq(k:string,v:unknown){filters.push([k,v]);return q;},async maybeSingle(){return{error:errors.has(table)?{}:null,data:tables[table]?.find(r=>filters.every(([k,v])=>r[k]===v))??null};}};return q;});
 return{tables,errors,from,admin:{from}as unknown as SupabaseClient};
}
describe("interne melding van nieuwe aanvragen",()=>{
 it("toont de juiste auto met een beveiligde dossierlink, zonder klantcontactgegevens",async()=>{
  const f=fixture(),mail=await loadInternalApplicationEmail(f.admin,item);
  expect(mail.subject).toBe("Nieuwe autoaanvraag: Kia Ceed – 12-AB-34");
  expect(mail.html).toContain(`https://example.test/beheer/aanvragen/${id}`);
  expect(mail.text).toContain("abcdefabcdefabcdefabcdef");
  expect(mail.html).not.toContain(recipient);
 });
 it.each(["missing","disabled"])("weigert een %s ontvanger vóór aanvragen worden gelezen",async reason=>{
  const f=fixture();if(reason==="missing")f.tables.application_alert_recipients=[];else f.tables.application_alert_recipients[0].enabled=false;
  await expect(loadInternalApplicationEmail(f.admin,item)).rejects.toThrow("notification_not_eligible");expect(f.from).toHaveBeenCalledTimes(1);
 });
 it.each(["event_type","entity_type","entity_id","idempotency_key","recipient"])("weigert gemanipuleerd veld %s",async field=>{
  const f=fixture();await expect(loadInternalApplicationEmail(f.admin,{...item,[field]:"untrusted"})).rejects.toThrow("notification_invalid");expect(f.from).not.toHaveBeenCalled();
 });
 it.each(["application_alert_recipients","applications","vehicles"])("houdt tijdelijke databasefouten in %s herstelbaar",async table=>{
  const f=fixture();f.errors.add(table);await expect(loadInternalApplicationEmail(f.admin,item)).rejects.toThrow("notification_data_unavailable");
 });
 it("escapet voertuigtekst en voorkomt headerregels",async()=>{
  const f=fixture();f.tables.vehicles[0].make='<script>\r\nMerk';const result=await loadInternalApplicationEmail(f.admin,item);
  expect(result.html).not.toContain("<script>");expect(result.html).toContain("&lt;script&gt;");expect(result.subject).not.toMatch(/[\r\n]/);
 });
});
