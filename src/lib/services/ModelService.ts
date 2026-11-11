// frontend/lib/services/ModelService.ts
import { ModelRepository } from "@/lib/repositories/ModelRepository";
import { PurchaseRepository } from "@/lib/repositories/PurchaseRepository";

export class ModelAccessError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

export const ModelService = {
  /**
   * Verifies model is active, user owns it, and payment is valid.
   * Throws ModelAccessError if any check fails.
   */
  async verifyAccess(userId: string, version: string) {
    const model = await ModelRepository.findByVersion(version);

    if (!model) {
      throw new ModelAccessError("Model version not found", "MODEL_NOT_FOUND");
    }
    if (!model.isActive) {
      throw new ModelAccessError("Model version is not active", "MODEL_INACTIVE");
    }

    if (model.price > 0) {
      const owns = await PurchaseRepository.hasActivePurchase(userId, model.id);
      if (!owns) {
        throw new ModelAccessError(
          "You do not have access to this model version",
          "NOT_PURCHASED"
        );
      }
    }

    return model;
  },
};