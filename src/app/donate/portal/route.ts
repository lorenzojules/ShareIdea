import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe/client";
import { donationConfig } from "@/lib/stripe/config";

// Opens Stripe's hosted portal so a signed-in donor can update a card or cancel a monthly gift.
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return new NextResponse("Forbidden", { status: 403 });
  if (!donationConfig().checkoutEnabled) return NextResponse.redirect(new URL("/donate", request.url), 303);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.redirect(new URL("/login?next=/settings", request.url), 303);
  const { data: customer } = await supabase.rpc("my_stripe_customer");
  if (!customer) return NextResponse.redirect(new URL("/settings", request.url), 303);

  const session = await stripe().billingPortal.sessions.create({ customer, return_url: `${env.siteUrl}/settings` });
  return NextResponse.redirect(session.url, 303);
}
