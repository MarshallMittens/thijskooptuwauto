import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { trySendScopedNotification } from "@/lib/email/scoped-notification";

export function trySendApplicationConfirmation(admin: SupabaseClient, applicationId: string) {
  return trySendScopedNotification(admin, "application.received", "application", applicationId);
}
