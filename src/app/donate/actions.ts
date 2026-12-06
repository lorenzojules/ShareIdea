"use server";

import { redirect } from "next/navigation";
import type Stripe from "stripe";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { donationConfig } from "@/lib/stripe/config";
import { stripe } from "@/lib/stripe/client";
import { donationFormSchema } from "@/lib/donations";
import { zodError, type ActionState } from "@/lib/actions";

export async function startCheckout(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!donationConfig().checkoutEnabled) return { error: "Donations are not set up yet." };
  const raw = form.get("amount") === "custom" ? form.get("custom") : form.get("amount");
  const parsed = donationFormSchema.safeParse({ amount: raw, frequency: form.get("frequency") });
  if (!parsed.success) return { error: zodError(parsed.error).replace(/^amount: /, "Amount: ") };
  const { amount, frequency } = parsed.data;
  const monthly = frequency === "monthly";

  // Identity comes from the verified session, never from the form.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = (data?.claims?.sub as string | undefined) ?? null;
  const email = (data?.claims?.email as string | undefined) ?? undefined;
  let customer: string | undefined;
  if (userId) {
    const { data: cus } = await supabase.rpc("my_stripe_customer");
    customer = cus ?? undefined;
  }

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: monthly ? "subscription" : "payment",
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: amount * 100,
        product_data: { name: monthly ? "Monthly donation to GCN" : "Donation to GCN" },
        ...(monthly ? { recurring: { interval: "month" as const } } : {}),
      },
    }],
    success_url: `${env.siteUrl}/donate/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.siteUrl}/donate?canceled=1`,
    ...(userId ? { client_reference_id: userId, metadata: { user_id: userId } } : {}),
    ...(customer ? { customer } : email ? { customer_email: email } : {}),
    ...(monthly
      ? { subscription_data: { metadata: userId ? { user_id: userId } : {} } }
      : { submit_type: "donate" as const, ...(customer ? {} : { customer_creation: "always" as const }) }),
  };

  let url: string | null;
  try {
    url = (await stripe().checkout.sessions.create(params)).url;
  } catch (e) {
    console.error("[donate] checkout session failed", e instanceof Error ? e.message : e);
    return { error: "Could not start the payment. Please try again." };
  }
  if (!url) return { error: "Could not start the payment. Please try again." };
  redirect(url);
}
