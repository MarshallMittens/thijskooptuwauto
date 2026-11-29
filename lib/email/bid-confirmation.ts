import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { trySendScopedNotification } from "@/lib/email/scoped-notification";

export function trySendBidConfirmation(admin: SupabaseClient, bidId: string) {
  return trySendScopedNotification(admin, "bid.placed", "bid", bidId);
}
