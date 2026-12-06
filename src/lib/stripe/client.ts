import "server-only";
import Stripe from "stripe";
import { donationConfig } from "./config";

let cached: Stripe | null = null;

/** The SDK pins its own API version, so upgrades are explicit package bumps. */
export function stripe(): Stripe {
  const { stripeSecretKey } = donationConfig();
  if (!stripeSecretKey) throw new Error("STRIPE_SECRET_KEY is not set");
  if (stripeSecretKey.startsWith("sk_live_") && process.env.NODE_ENV !== "production") {
    throw new Error("Refusing to use a live Stripe key outside production");
  }
  cached ??= new Stripe(stripeSecretKey, { appInfo: { name: "GCN donations" } });
  return cached;
}
