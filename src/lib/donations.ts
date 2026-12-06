import type Stripe from "stripe";
import { z } from "zod";

export const MIN_DOLLARS = 5;
export const MAX_DOLLARS = 10_000;
export const PRESETS = [10, 25, 50, 100] as const;

export const donationFormSchema = z.object({
  amount: z.coerce.number().int().min(MIN_DOLLARS).max(MAX_DOLLARS),
  frequency: z.enum(["once", "monthly"]),
});

export type DonationRecord = {
  kind: "donation";
  providerPaymentId: string;
  paymentIntentId: string | null;
  amountCents: number;
  currency: string;
  recurring: boolean;
  userId: string | null;
  customerId: string | null;
  sessionId: string | null;
  subscriptionId: string | null;
  livemode: boolean;
};
export type RefundRecord = { kind: "refund"; paymentIntentId: string; amountRefundedCents: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idOf = (v: string | { id: string } | null | undefined) => (v == null ? null : typeof v === "string" ? v : v.id);
const uuidOrNull = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);

/**
 * Maps a VERIFIED Stripe event to what the database should record.
 * One-time gifts come from Checkout; monthly gifts from each paid invoice.
 * `invoicePaymentIntent` resolves the payment intent of an invoice (needed to match refunds).
 */
export async function recordFromEvent(
  event: Stripe.Event,
  invoicePaymentIntent: (invoiceId: string) => Promise<string | null>,
): Promise<DonationRecord | RefundRecord | null> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object;
      if (s.mode !== "payment" || s.payment_status !== "paid") return null;
      const pi = idOf(s.payment_intent);
      if (!pi || !s.amount_total) return null;
      return {
        kind: "donation", providerPaymentId: pi, paymentIntentId: pi, amountCents: s.amount_total,
        currency: s.currency ?? "usd", recurring: false, userId: uuidOrNull(s.client_reference_id),
        customerId: idOf(s.customer), sessionId: s.id, subscriptionId: null, livemode: s.livemode,
      };
    }
    case "invoice.paid": {
      const inv = event.data.object;
      const sub = inv.parent?.subscription_details;
      if (!sub || !inv.id || inv.amount_paid <= 0) return null;
      return {
        kind: "donation", providerPaymentId: inv.id, paymentIntentId: await invoicePaymentIntent(inv.id),
        amountCents: inv.amount_paid, currency: inv.currency, recurring: true,
        userId: uuidOrNull(sub.metadata?.user_id), customerId: idOf(inv.customer), sessionId: null,
        subscriptionId: idOf(sub.subscription), livemode: inv.livemode,
      };
    }
    case "charge.refunded": {
      const ch = event.data.object;
      const pi = idOf(ch.payment_intent);
      return pi ? { kind: "refund", paymentIntentId: pi, amountRefundedCents: ch.amount_refunded } : null;
    }
    default:
      return null;
  }
}
