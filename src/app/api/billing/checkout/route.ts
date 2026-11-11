// frontend/app/api/billing/checkout/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getStripeClient } from "@/lib/stripe";
import { ModelRepository } from "@/lib/repositories/ModelRepository";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { modelVersion } = await req.json();
  const model = await ModelRepository.findByVersion(modelVersion);

  if (!model || !model.isActive) {
    return NextResponse.json({ message: "Model version unavailable" }, { status: 400 });
  }

  const session = await getStripeClient().checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: `Deepfake Detection Model ${model.version}`,
            description: model.description ?? undefined,
          },
          unit_amount: Math.round(model.price * 100),
        },
        quantity: 1,
      },
    ],
    metadata: {
      userId: user.id,
      modelVersionId: model.id,
    },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?purchase=success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?purchase=cancelled`,
  });

  return NextResponse.json({ url: session.url });
}
