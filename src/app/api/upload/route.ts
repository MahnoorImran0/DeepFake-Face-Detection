// frontend/app/api/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { UploadService, UploadValidationError } from "@/lib/services/UploadService";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ message: "No file provided" }, { status: 400 });
  }

  try {
    UploadService.validate({ type: file.type, size: file.size });
  } catch (err) {
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ message: err.message }, { status: 400 });
    }
    throw err;
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { fileUrl, fileId } = await UploadService.storeTemp(buffer, file.name);

  return NextResponse.json({ fileUrl, fileId, fileName: file.name });
}