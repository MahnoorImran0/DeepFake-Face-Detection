import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);

  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { message: "Forbidden" },
      { status: 403 }
    );
  }

  const detections = await prisma.detectionHistory.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: {
        select: { name: true, email: true },
      },
      admin: {
        select: { name: true, email: true },
      },
      modelVersion: {
        select: { version: true },
      },
    },
  });

  return NextResponse.json({ detections });
}
