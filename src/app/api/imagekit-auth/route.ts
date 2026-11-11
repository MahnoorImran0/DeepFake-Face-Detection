import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getImageKitAuthParams } from "@/lib/imagekit";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const authParams = getImageKitAuthParams();
  return NextResponse.json(authParams);
}
