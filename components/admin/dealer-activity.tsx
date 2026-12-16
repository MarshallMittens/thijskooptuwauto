"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/browser";
import { formatAmsterdamDateTime } from "@/lib/time/format";
const schema=z.array(z.object({company_id:z.string().uuid(),last_seen_at:z.string().datetime({offset:true}).nullable(),is_online:z.boolean()}));
export type DealerActivity = z.infer<typeof schema>;
const ActivityContext=createContext<{items:DealerActivity;unavailable:boolean}>({items:[],unavailable:true});
export function DealerActivityProvider({initial,unavailable,children}:{initial:DealerActivity;unavailable:boolean;children:ReactNode}){
 const [state,setState]=useState({items:initial,unavailable});
 useEffect(()=>{
  const client=createClient();let stopped=false,pending=false;
  const refresh=async()=>{
   if(stopped||pending||document.visibilityState!=="visible")return;pending=true;
   try{const result=await client.rpc("get_admin_dealer_activity");const parsed=schema.safeParse(result.data);
    if(!stopped){if(result.error||!parsed.success)setState(old=>({...old,unavailable:true}));else setState({items:parsed.data,unavailable:false});}
   }catch{if(!stopped)setState(old=>({...old,unavailable:true}));}finally{pending=false;}
  };
  const timer=setInterval(()=>void refresh(),30_000);const visible=()=>void refresh();document.addEventListener("visibilitychange",visible);
  return()=>{stopped=true;clearInterval(timer);document.removeEventListener("visibilitychange",visible);};
 },[]);
 return <ActivityContext.Provider value={state}>{children}</ActivityContext.Provider>;
}
export function DealerActivityCell({companyId}:{companyId:string}){
 const {items,unavailable}=useContext(ActivityContext);const item=items.find(row=>row.company_id===companyId);
 return <div className="min-w-[155px] text-sm"><span className={unavailable?"font-semibold text-slate-500":item?.is_online?"font-bold text-emerald-700":"font-semibold text-slate-600"}>{unavailable?"Status onbekend":item?.is_online?"● Online":"Offline"}</span><span className="mt-1 block text-slate-500">{item?.last_seen_at?<><span className="block">Laatst actief</span><time dateTime={item.last_seen_at}>{formatAmsterdamDateTime(item.last_seen_at)}</time></>:"Nog geen activiteit gemeten"}</span></div>;
}
