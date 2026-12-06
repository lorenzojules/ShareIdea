import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { donationFormSchema, recordFromEvent } from "../donations";

const noPi = async () => null;

describe("donationFormSchema", () => {
  it("accepts whole dollars from $5 to $10,000", () => {
    expect(donationFormSchema.safeParse({ amount: "5", frequency: "once" }).success).toBe(true);
    expect(donationFormSchema.safeParse({ amount: "10000", frequency: "monthly" }).success).toBe(true);
  });
  it("rejects too small, too large, fractional and unknown frequency", () => {
    for (const v of [{ amount: "4", frequency: "once" }, { amount: "10001", frequency: "once" }, { amount: "7.5", frequency: "once" }, { amount: "10", frequency: "weekly" }]) {
      expect(donationFormSchema.safeParse(v).success).toBe(false);
    }
  });
});

describe("recordFromEvent", () => {
  it("maps a paid monthly invoice, taking the user id from subscription metadata", async () => {
    const ev = { type: "invoice.paid", data: { object: {
      id: "in_1", amount_paid: 1000, currency: "usd", customer: "cus_1", livemode: false,
      parent: { subscription_details: { subscription: "sub_1", metadata: { user_id: "00000000-0000-4000-8000-0000000000bb" } } },
    } } } as unknown as Stripe.Event;
    const rec = await recordFromEvent(ev, async (id) => (id === "in_1" ? "pi_9" : null));
    expect(rec).toMatchObject({ kind: "donation", providerPaymentId: "in_1", paymentIntentId: "pi_9", amountCents: 1000, recurring: true, subscriptionId: "sub_1" });
  });
  it("ignores invoices that are not from a subscription or paid nothing", async () => {
    const ev = { type: "invoice.paid", data: { object: { id: "in_2", amount_paid: 0, currency: "usd", parent: null } } } as unknown as Stripe.Event;
    expect(await recordFromEvent(ev, noPi)).toBeNull();
  });
  it("ignores subscription-mode checkouts (their invoices are recorded instead)", async () => {
    const ev = { type: "checkout.session.completed", data: { object: { id: "cs", mode: "subscription", payment_status: "paid", amount_total: 1000 } } } as unknown as Stripe.Event;
    expect(await recordFromEvent(ev, noPi)).toBeNull();
  });
});
