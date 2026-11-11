import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ModelRepository } from "@/lib/repositories/ModelRepository";
import { DetectionRepository } from "@/lib/repositories/DetectionRepository";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body?.uploadedFileName || !body?.modelVersion) {
    return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
  }

  const model = await ModelRepository.findByVersion(body.modelVersion);
  if (!model) {
    return NextResponse.json({ message: "Unknown model version" }, { status: 400 });
  }

  const record = await DetectionRepository.createMetadata({
    userId: user.id,
    modelVersionId: model.id,
    uploadedFileName: body.uploadedFileName,
    predictionResult: body.predictionResult ?? "—",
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
}
