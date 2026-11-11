// frontend/repositories/DetectionRepository.ts
import { prisma } from "@/lib/prisma";

export const DetectionRepository = {
  create: (data: {
    userId: string;
    modelVersionId: string;
    uploadedFileName: string;
    fileUrl: string;
  }) =>
    prisma.detectionHistory.create({
      data: { ...data, status: "pending" },
    }),

  updateResult: (
    id: string,
    data: {
      status: string;
      predictionResult?: string;
      confidenceScore?: number;
      framesProcessed?: number;
      processingTime?: number;
      errorMessage?: string;
    }
  ) =>
    prisma.detectionHistory.update({
      where: { id },
      data: { ...data, completedAt: new Date() },
    }),

  findById: (id: string, userId: string) =>
    prisma.detectionHistory.findFirst({
      where: { id, userId },
      include: { modelVersion: true },
    }),

  findAllByUser: (userId: string) =>
    prisma.detectionHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { modelVersion: true },
    }),

  delete: (id: string, userId: string) =>
    prisma.detectionHistory.deleteMany({ where: { id, userId } }),

  createMetadata: (data: {
    userId: string;
    modelVersionId: string;
    uploadedFileName: string;
    predictionResult: string;
    confidenceScore: number;
    framesProcessed: number;
    processingTime: number;
    videoFps?: number;
    videoFrameCount?: number;
    framesGenerated?: number;
    fileFormat?: string;
    fileSizeBytes?: number;
  }) =>
    prisma.detectionHistory.create({
      data: {
        ...data,
        status: "completed",
        completedAt: new Date(),
      },
    }),
};