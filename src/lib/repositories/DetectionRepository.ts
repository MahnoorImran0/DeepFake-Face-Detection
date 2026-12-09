import { prisma } from "@/lib/prisma";

type Owner = {
  id: string;
  role: "admin" | "user";
};

function ownerFilter(owner: Owner) {
  return owner.role === "admin"
    ? { adminId: owner.id }
    : { userId: owner.id };
}

export const DetectionRepository = {
  create: (data: {
    owner: Owner;
    modelVersionId: string;
    uploadedFileName: string;
    fileUrl: string;
  }) =>
    prisma.detectionHistory.create({
      data: {
        ...(data.owner.role === "admin"
          ? { adminId: data.owner.id }
          : { userId: data.owner.id }),
        modelVersionId: data.modelVersionId,
        uploadedFileName: data.uploadedFileName,
        fileUrl: data.fileUrl,
        status: "pending",
      },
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

  findById: (id: string, owner: Owner) =>
    prisma.detectionHistory.findFirst({
      where: { id, ...ownerFilter(owner) },
      include: { modelVersion: true },
    }),

  findAllByOwner: (owner: Owner) =>
    prisma.detectionHistory.findMany({
      where: ownerFilter(owner),
      orderBy: { createdAt: "desc" },
      include: { modelVersion: true },
    }),

  delete: (id: string, owner: Owner) =>
    prisma.detectionHistory.deleteMany({
      where: { id, ...ownerFilter(owner) },
    }),

  createMetadata: (data: {
    owner: Owner;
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
        ...(data.owner.role === "admin"
          ? { adminId: data.owner.id }
          : { userId: data.owner.id }),
        modelVersionId: data.modelVersionId,
        uploadedFileName: data.uploadedFileName,
        predictionResult: data.predictionResult,
        confidenceScore: data.confidenceScore,
        framesProcessed: data.framesProcessed,
        processingTime: data.processingTime,
        videoFps: data.videoFps,
        videoFrameCount: data.videoFrameCount,
        framesGenerated: data.framesGenerated,
        fileFormat: data.fileFormat,
        fileSizeBytes: data.fileSizeBytes,
        status: "completed",
        completedAt: new Date(),
      },
    }),
};