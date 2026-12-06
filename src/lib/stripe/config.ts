import "server-only";

/** Server-only Stripe/Supabase-admin settings. Missing values disable donations instead of crashing the app. */
export function donationConfig() {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
  return {
    stripeSecretKey,
    webhookSecret,
    supabaseSecretKey,
    checkoutEnabled: Boolean(stripeSecretKey),
    webhookEnabled: Boolean(stripeSecretKey && webhookSecret && supabaseSecretKey),
  };
}
