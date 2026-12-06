import { NextResponse, type NextRequest } from "next/server";
import { donationConfig } from "@/lib/stripe/config";
import { stripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordFromEvent } from "@/lib/donations";

// Stripe calls this when a payment succeeds or is refunded. It is the ONLY place a
// donation is recorded: a thank-you page can be skipped, faked or never reached.
export async function POST(request: NextRequest) {
  const { webhookEnabled, webhookSecret } = donationConfig();
  if (!webhookEnabled || !webhookSecret) {
    return NextResponse.json({ error: "donations not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing signature" }, { status: 400 });

  const body = await request.text(); // raw body: signature verification needs the exact bytes
  let event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  const record = await recordFromEvent(event, async (invoiceId) => {
    const inv = await stripe().invoices.retrieve(invoiceId, { expand: ["payments"] });
    const pay = inv.payments?.data.at(0)?.payment;
    const pi = pay?.payment_intent;
    return typeof pi === "string" ? pi : (pi?.id ?? null);
  });
  if (!record) return NextResponse.json({ received: true, ignored: event.type });

  const db = createAdminClient();
  const { error } =
    record.kind === "donation"
      ? await db.rpc("record_donation", {
          p_provider_payment_id: record.providerPaymentId,
          p_payment_intent_id: record.paymentIntentId ?? undefined,
          p_amount_cents: record.amountCents,
          p_currency: record.currency,
          p_recurring: record.recurring,
          p_user_id: record.userId ?? undefined,
          p_customer_id: record.customerId ?? undefined,
          p_session_id: record.sessionId ?? undefined,
          p_subscription_id: record.subscriptionId ?? undefined,
          p_livemode: record.livemode,
        })
      : await db.rpc("record_donation_refund", {
          p_payment_intent_id: record.paymentIntentId,
          p_amount_refunded_cents: record.amountRefundedCents,
        });

  if (error) {
    // Non-2xx makes Stripe retry later; recording is idempotent, so retries are safe.
    console.error("[stripe.webhook] record failed", event.id, error.code);
    return NextResponse.json({ error: "record failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
