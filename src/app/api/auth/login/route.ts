import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserService } from "@/lib/services/UserService";
import { createToken, setSessionCookie } from "@/lib/auth";
import { apiErrorResponse } from "@/lib/apiError";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    // Check Admin account first.
    const admin = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    let account;
    let role: "admin" | "user";

    if (admin) {
      if (!admin.passwordHash) {
        return NextResponse.json(
          { message: "Invalid email or password" },
          { status: 401 }
        );
      }

      const valid = await bcrypt.compare(password, admin.passwordHash);

      if (!valid) {
        return NextResponse.json(
          { message: "Invalid email or password" },
          { status: 401 }
        );
      }

      account = admin;
      role = "admin";
    } else {
      const user = await UserService.verifyCredentials(
        normalizedEmail,
        password
      );

      if (!user) {
        return NextResponse.json(
          { message: "Invalid email or password" },
          { status: 401 }
        );
      }

      account = user;
      role = "user";
    }

    if (!account.emailVerified) {
      return NextResponse.json(
        {
          message: "Please verify your email before logging in. Check your inbox for the verification link.",
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    const token = await createToken({
      userId: account.id,
      email: account.email,
      role,
    });

    await setSessionCookie(token);

    return NextResponse.json({
      message: "Logged in",
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        role,
      },
    });
  } catch (err) {
    return apiErrorResponse("auth.login", err);
  }
}
