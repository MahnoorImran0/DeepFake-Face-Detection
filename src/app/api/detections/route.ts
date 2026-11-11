// frontend/app/api/detections/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { DetectionRepository } from "@/lib/repositories/DetectionRepository";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const detections = await DetectionRepository.findAllByUser(user.id);
  return NextResponse.json({ detections });
}