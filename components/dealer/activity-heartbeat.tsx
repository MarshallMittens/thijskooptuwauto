"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/browser";
import { DEALER_ACTIVITY_INTERVAL_MS, shouldReportDealerActivity } from "@/lib/dealer/activity";

export function DealerActivityHeartbeat() {
 useEffect(()=>{
  const client=createClient(); let lastInteraction=Date.now(), lastAttempt=-Infinity, pending=false, stopped=false;
  async function report(){
   const now=Date.now();
   if(stopped||pending||now-lastAttempt<DEALER_ACTIVITY_INTERVAL_MS||!shouldReportDealerActivity(document.visibilityState==="visible",lastInteraction,now))return;
   lastAttempt=now;pending=true;
   try{await client.rpc("record_dealer_activity");}catch{/* Presence must not disrupt bidding or account access. */}finally{pending=false;}
  }
  const interact=()=>{lastInteraction=Date.now();void report();};
  const visibility=()=>{if(document.visibilityState==="visible")interact();};
  const events=["pointerdown","keydown","scroll","touchstart"] as const;
  for(const event of events)window.addEventListener(event,interact,{passive:true});
  document.addEventListener("visibilitychange",visibility);
  const timer=setInterval(()=>void report(),DEALER_ACTIVITY_INTERVAL_MS);void report();
  return()=>{stopped=true;clearInterval(timer);for(const event of events)window.removeEventListener(event,interact);document.removeEventListener("visibilitychange",visibility);};
 },[]);
 return null;
}
