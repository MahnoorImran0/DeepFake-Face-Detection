// frontend/repositories/ModelRepository.ts
import { prisma } from "@/lib/prisma";

export const ModelRepository = {
  findByVersion: (version: string) =>
    prisma.modelVersion.findUnique({ where: { version } }),

  findActiveByVersion: (version: string) =>
    prisma.modelVersion.findFirst({ where: { version, isActive: true } }),
};