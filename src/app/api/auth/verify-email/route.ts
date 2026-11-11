import { NextRequest, NextResponse } from "next/server";
import { UserService } from "@/lib/services/UserService";

export async function POST(req: NextRequest) {
  const { token } = await req.json();

  if (!token) {
    return NextResponse.json({ message: "Verification token is required" }, { status: 400 });
  }

  const user = await UserService.verifyEmailToken(token);
  if (!user) {
    return NextResponse.json(
      { message: "This verification link is invalid or has expired. Please sign up again or request a new link." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    message: "Email verified successfully. You can now log in.",
    email: user.email,
  });
}
