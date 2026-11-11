import { NextRequest, NextResponse } from "next/server";
import { UserService } from "@/lib/services/UserService";

export async function POST(req: NextRequest) {
  const { email } = await req.json();

  if (!email?.trim()) {
    return NextResponse.json({ message: "Email is required" }, { status: 400 });
  }

  try {
    await UserService.requestPasswordReset(email);
    return NextResponse.json({
      message: "If that email is registered, you'll receive a reset link shortly.",
    });
  } catch (err) {
    console.error("[forgot-password]", err);
    return NextResponse.json(
      { message: "Could not send reset email. Check SMTP settings." },
      { status: 500 }
    );
  }
}
