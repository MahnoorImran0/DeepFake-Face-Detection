import { NextRequest, NextResponse } from "next/server";
import { UserService } from "@/lib/services/UserService";

export async function POST(req: NextRequest) {
  const { email } = await req.json();

  if (!email) {
    return NextResponse.json({ message: "Email is required" }, { status: 400 });
  }

  try {
    const user = await UserService.resendVerification(email);
    if (!user) {
      return NextResponse.json({ message: "If that email is registered, a verification link has been sent." });
    }
    if (user.emailVerified) {
      return NextResponse.json({ message: "This email is already verified. You can log in." });
    }
    return NextResponse.json({ message: "Verification email sent. Please check your inbox." });
  } catch {
    return NextResponse.json({ message: "Could not send verification email. Check SMTP settings." }, { status: 500 });
  }
}
