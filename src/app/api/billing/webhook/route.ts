import { NextRequest, NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe";
import { PurchaseService } from "@/lib/services/PurchaseService";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature) {
    return NextResponse.json(
      { message: "Missing Stripe signature" },
      { status: 400 }
    );
  }

  if (!webhookSecret) {
    return NextResponse.json(
      { message: "Stripe webhook secret is not configured" },
      { status: 500 }
    );
  }

  let event: Stripe.Event;

  try {
    event = getStripeClient().webhooks.constructEvent(
      body,
      signature,
      webhookSecret
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";

    return NextResponse.json(
      { message: `Webhook error: ${message}` },
      { status: 400 }
    );
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status !== "paid") {
      return NextResponse.json({ received: true });
    }

    const userId = session.metadata?.userId;
    const modelVersionId = session.metadata?.modelVersionId;
    const paymentIntent = session.payment_intent;

    if (
      !userId ||
      !modelVersionId ||
      typeof paymentIntent !== "string" ||
      session.amount_total == null
    ) {
      console.error("[Stripe Webhook] Missing or invalid payment details");

      return NextResponse.json(
        { message: "Invalid checkout session metadata or payment details" },
        { status: 400 }
      );
    }

    await PurchaseService.grantAccess(
      userId,
      modelVersionId,
      paymentIntent,
      session.amount_total / 100
    );
  }

  return NextResponse.json({ received: true });
}
