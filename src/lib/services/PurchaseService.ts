// frontend/lib/services/PurchaseService.ts
import { prisma } from "@/lib/prisma";

export const PurchaseService = {
  async grantAccess(userId: string, modelVersionId: string, stripePaymentId: string) {
    return prisma.purchase.upsert({
      where: { userId_modelVersionId: { userId, modelVersionId } },
      update: { status: "active", stripePaymentId },
      create: { userId, modelVersionId, stripePaymentId, status: "active" },
    });
  },
};