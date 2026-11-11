import { NextRequest, NextResponse } from "next/server";
import { UserService } from "@/lib/services/UserService";

export async function POST(req: NextRequest) {
  const { token, newPassword } = await req.json();

  if (!token || !newPassword) {
    return NextResponse.json({ message: "Token and new password are required" }, { status: 400 });
  }
  if (newPassword.length < 6) {
    return NextResponse.json({ message: "Password must be at least 6 characters" }, { status: 400 });
  }

  const user = await UserService.resetPassword(token, newPassword);
  if (!user) {
    return NextResponse.json(
      { message: "This reset link is invalid or has expired. Please request a new one." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    message: "Password reset successfully. You can now log in.",
  });
}
