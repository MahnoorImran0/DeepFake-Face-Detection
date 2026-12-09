// frontend/app/api/detect/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { DetectionService } from "@/lib/services/DetectionService";
import { ModelAccessError } from "@/lib/services/ModelService";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { fileUrl, fileName, modelVersion } = await req.json();

  if (!fileUrl || !fileName || !modelVersion) {
    return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
  }

  try {
    const record = await DetectionService.submit(
  user.id,
  user.role,
  modelVersion,
  fileUrl,
  fileName
);
    return NextResponse.json({ detectionId: record.id, status: record.status });
  } catch (err) {
    if (err instanceof ModelAccessError) {
      return NextResponse.json({ message: err.message, code: err.code }, { status: 403 });
    }
    throw err;
  }
}