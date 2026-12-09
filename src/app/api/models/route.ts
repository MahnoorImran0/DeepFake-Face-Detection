import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PurchaseRepository } from "@/lib/repositories/PurchaseRepository";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const models = await prisma.modelVersion.findMany({
    where: { isActive: true },
    orderBy: { version: "asc" },
  });

  const modelsWithAccess = await Promise.all(
    models.map(async (model) => {
      const hasAccess =
        model.price === 0 || user.role === "admin" ||
        (await PurchaseRepository.hasActivePurchase(user.id, model.id));
      return {
        id: model.id,
        version: model.version,
        price: model.price,
        description: model.description,
        hasAccess,
      };
    })
  );

  return NextResponse.json({ models: modelsWithAccess });
}

