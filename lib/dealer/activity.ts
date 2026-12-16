export const DEALER_ACTIVITY_INTERVAL_MS = 30_000;
export const DEALER_ACTIVITY_IDLE_MS = 5 * 60_000;
export function shouldReportDealerActivity(visible:boolean,lastInteraction:number,now:number) {
  return visible && now >= lastInteraction && now - lastInteraction < DEALER_ACTIVITY_IDLE_MS;
}
