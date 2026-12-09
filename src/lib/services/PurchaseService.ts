import { prisma } from "@/lib/prisma";

export const PurchaseService = {
  async grantAccess(
    userId: string,
    modelVersionId: string,
    stripePaymentId: string,
    amount: number
  ) {
    return prisma.purchase.upsert({
      where: { userId_modelVersionId: { userId, modelVersionId } },
      update: {
        status: "active",
        stripePaymentId,
        amount,
      },
      create: {
        userId,
        modelVersionId,
        stripePaymentId,
        amount,
        status: "active",
      },
    });
  },
};
