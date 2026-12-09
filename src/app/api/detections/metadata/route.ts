import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { DetectionRepository } from "@/lib/repositories/DetectionRepository";
import { ModelService, ModelAccessError } from "@/lib/services/ModelService";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);

  if (!user) {
    return NextResponse.json(
      { message: "Unauthorized" },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);

  if (!body?.uploadedFileName || !body?.modelVersion) {
    return NextResponse.json(
      { message: "Missing required fields" },
      { status: 400 }
    );
  }

  try {
    const model = await ModelService.verifyAccess(
      user.id,
      body.modelVersion,
      user.role
    );

    const record = await DetectionRepository.createMetadata({
      owner: {
        id: user.id,
        role: user.role,
      },
      modelVersionId: model.id,
      uploadedFileName: body.uploadedFileName,
      predictionResult: body.predictionResult ?? "Unknown",
      confidenceScore: Number(body.confidenceScore) || 0,
      framesProcessed: Number(body.framesProcessed) || 0,
      processingTime: Number(body.processingTime) || 0,
      videoFps: body.videoFps != null ? Number(body.videoFps) : undefined,
      videoFrameCount: body.videoFrameCount != null ? Number(body.videoFrameCount) : undefined,
      framesGenerated: body.framesGenerated != null ? Number(body.framesGenerated) : undefined,
      fileFormat: body.fileFormat ?? undefined,
      fileSizeBytes: body.fileSizeBytes != null ? Number(body.fileSizeBytes) : undefined,
    });

    return NextResponse.json({ id: record.id });
  } catch (error) {
    if (error instanceof ModelAccessError) {
      const status =
        error.code === "MODEL_NOT_FOUND" ? 400 :
        error.code === "MODEL_INACTIVE" ? 400 :
        error.code === "NOT_PURCHASED" ? 403 : 400;

      return NextResponse.json(
        { message: error.message, code: error.code },
        { status }
      );
    }

    console.error("[Detection Metadata API]", error);

    return NextResponse.json(
      { message: "Failed to save detection metadata" },
      { status: 500 }
    );
  }
}
