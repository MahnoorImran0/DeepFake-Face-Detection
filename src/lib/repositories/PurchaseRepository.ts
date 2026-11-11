// frontend/repositories/PurchaseRepository.ts
import { prisma } from "@/lib/prisma";

export const PurchaseRepository = {
  hasActivePurchase: async (userId: string, modelVersionId: string) => {
    const purchase = await prisma.purchase.findFirst({
      where: { userId, modelVersionId, status: "active" },
    });
    return !!purchase;
  },
};