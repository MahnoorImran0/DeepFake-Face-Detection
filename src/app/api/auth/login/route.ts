import { NextRequest, NextResponse } from "next/server";
import { UserService } from "@/lib/services/UserService";
import { createToken, setSessionCookie } from "@/lib/auth";
import { apiErrorResponse } from "@/lib/apiError";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ message: "Email and password are required" }, { status: 400 });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await UserService.verifyCredentials(normalizedEmail, password);
    if (!user) {
      return NextResponse.json({ message: "Invalid email or password" }, { status: 401 });
    }

    if (!user.emailVerified) {
      return NextResponse.json(
        {
          message: "Please verify your email before logging in. Check your inbox for the verification link.",
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    const token = await createToken({ userId: user.id, email: user.email, role: user.role });
    await setSessionCookie(token);

    return NextResponse.json({
      message: "Logged in",
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (err) {
    return apiErrorResponse("auth.login", err);
  }
}
