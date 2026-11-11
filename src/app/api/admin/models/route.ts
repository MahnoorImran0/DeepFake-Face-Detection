// frontend/app/api/admin/models/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const models = await prisma.modelVersion.findMany({
    include: { _count: { select: { purchases: true, detections: true } } },
  });

  return NextResponse.json({ models });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.role !== "admin") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const { id, isActive, price } = await req.json();

  const updated = await prisma.modelVersion.update({
    where: { id },
    data: { ...(isActive !== undefined && { isActive }), ...(price !== undefined && { price }) },
  });

  return NextResponse.json({ model: updated });
}