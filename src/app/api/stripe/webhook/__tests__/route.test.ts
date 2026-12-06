import { beforeEach, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { NextRequest } from "next/server";

const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

const SECRET = "whsec_test_unit";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
process.env.STRIPE_SECRET_KEY = "sk_test_unit";
process.env.STRIPE_WEBHOOK_SECRET = SECRET;
process.env.SUPABASE_SECRET_KEY = "sb_secret_test";

const signer = new Stripe("sk_test_unit");
const USER = "00000000-0000-4000-8000-0000000000aa";

function event(type: string, object: Record<string, unknown>) {
  return { id: `evt_${Math.random().toString(36).slice(2)}`, object: "event", type, livemode: false, data: { object } };
}
function request(payload: object, opts: { sign?: boolean; tamper?: boolean } = {}) {
  const body = JSON.stringify(payload);
  const header = opts.sign === false ? undefined : signer.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
  return new NextRequest("http://localhost/api/stripe/webhook", {
    method: "POST",
    body: opts.tamper ? body.replace("2500", "999999") : body,
    headers: header ? { "stripe-signature": header } : {},
  });
}
const checkout = (extra: Record<string, unknown> = {}) =>
  event("checkout.session.completed", {
    id: "cs_test_1", object: "checkout.session", mode: "payment", payment_status: "paid", amount_total: 2500,
    currency: "usd", payment_intent: "pi_test_1", customer: "cus_test_1", client_reference_id: USER, livemode: false, ...extra,
  });

describe("Stripe webhook", () => {
  beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: true, error: null }); });

  it("rejects a request with no signature", async () => {
    const { POST } = await import("../route");
    const res = await POST(request(checkout(), { sign: false }));
    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a forged or altered event (fake 'she paid' message)", async () => {
    const { POST } = await import("../route");
    const res = await POST(request(checkout(), { tamper: true }));
    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("records a paid one-time donation with the server-set user id", async () => {
    const { POST } = await import("../route");
    const res = await POST(request(checkout()));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("record_donation", expect.objectContaining({
      p_provider_payment_id: "pi_test_1", p_payment_intent_id: "pi_test_1", p_amount_cents: 2500,
      p_currency: "usd", p_recurring: false, p_user_id: USER, p_customer_id: "cus_test_1", p_session_id: "cs_test_1",
    }));
  });

  it("ignores an unpaid checkout (e.g. a bank transfer still pending)", async () => {
    const { POST } = await import("../route");
    const res = await POST(request(checkout({ payment_status: "unpaid" })));
    expect(res.status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("drops a client_reference_id that is not a UUID", async () => {
    const { POST } = await import("../route");
    await POST(request(checkout({ client_reference_id: "admin'; drop table" })));
    expect(rpc.mock.calls[0][1].p_user_id).toBeUndefined();
  });

  it("records refunds by payment intent", async () => {
    const { POST } = await import("../route");
    await POST(request(event("charge.refunded", { id: "ch_1", object: "charge", payment_intent: "pi_test_1", amount_refunded: 2500 })));
    expect(rpc).toHaveBeenCalledWith("record_donation_refund", { p_payment_intent_id: "pi_test_1", p_amount_refunded_cents: 2500 });
  });

  it("acknowledges unrelated events without recording", async () => {
    const { POST } = await import("../route");
    const res = await POST(request(event("customer.created", { id: "cus_x", object: "customer" })));
    expect(res.status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns 500 when the database fails, so Stripe retries", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000", message: "down" } });
    const { POST } = await import("../route");
    const res = await POST(request(checkout()));
    expect(res.status).toBe(500);
  });
});
