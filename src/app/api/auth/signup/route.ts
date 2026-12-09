import { NextRequest, NextResponse } from "next/server";
import { UserService } from "@/lib/services/UserService";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const { name, email, password } = await req.json();

  if (!name || !email || !password) {
    return NextResponse.json(
      { message: "All fields are required" },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { message: "Password must be at least 6 characters" },
      { status: 400 }
    );
  }

  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await UserService.findByEmail(normalizedEmail);
  const existingAdmin = await prisma.admin.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser || existingAdmin) {
    return NextResponse.json(
      { message: "Email is already registered" },
      { status: 409 }
    );
  }

  try {
    await UserService.create(name, normalizedEmail, password);

    return NextResponse.json({
      message:
        "Account created. Please check your email to verify your account before logging in.",
      requiresVerification: true,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Signup failed";

    return NextResponse.json({ message }, { status: 500 });
  }
}
