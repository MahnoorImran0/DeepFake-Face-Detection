import { NextRequest, NextResponse } from "next/server";
import { getGoogleAuthUrl } from "@/lib/google";

export async function GET(req: NextRequest) {
  try {
    const url = getGoogleAuthUrl(req.nextUrl.origin);
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.json(
      { message: "Google login is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local" },
      { status: 500 }
    );
  }
}
