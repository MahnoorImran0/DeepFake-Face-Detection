import { NextRequest, NextResponse } from "next/server";
import { createToken, setSessionCookie } from "@/lib/auth";
import { exchangeCodeForUser } from "@/lib/google";
import { UserService } from "@/lib/services/UserService";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.DOMAIN ||
    req.nextUrl.origin
  )
    .trim()
    .replace(/\/+$/, "");

  if (error || !code) {
    return NextResponse.redirect(`${base}/?error=google_auth_cancelled`);
  }

  try {
    const profile = await exchangeCodeForUser(code, req.nextUrl.origin);
    const { user, isExisting } = await UserService.findOrCreateGoogleUser(profile);

    const token = await createToken({
      userId: user.id,
      email: user.email,
      role: "user",
    });

    await setSessionCookie(token);

    return NextResponse.redirect(
      `${base}/home${isExisting ? "?auth=existing" : ""}`
    );
  } catch (err) {
    console.error("[google/callback]", err);
    return NextResponse.redirect(`${base}/?error=google_auth_failed`);
  }
}
