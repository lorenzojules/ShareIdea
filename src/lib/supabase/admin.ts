import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { donationConfig } from "@/lib/stripe/config";
import type { Database } from "./database.types";

/**
 * Service-role client. Bypasses RLS, so it is used ONLY by the Stripe webhook after
 * the signature is verified, and only to call the record_donation* functions.
 */
export function createAdminClient() {
  const { supabaseSecretKey } = donationConfig();
  if (!supabaseSecretKey) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(env.supabaseUrl, supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
