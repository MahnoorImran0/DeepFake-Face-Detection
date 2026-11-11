// frontend/app/api/billing/webhook/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe";
import { PurchaseService } from "@/lib/services/PurchaseService";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature) {
    return NextResponse.json({ message: "Missing Stripe signature" }, { status: 400 });
  }

  if (!webhookSecret) {
    return NextResponse.json({ message: "Stripe webhook secret is not configured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = getStripeClient().webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    return NextResponse.json({ message: `Webhook error: ${err.message}` }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const { userId, modelVersionId } = session.metadata as {
      userId: string;
      modelVersionId: string;
    };

    await PurchaseService.grantAccess(userId, modelVersionId, session.payment_intent as string);
  }

  return NextResponse.json({ received: true });
}
