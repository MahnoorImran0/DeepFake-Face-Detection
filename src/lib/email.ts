import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

function createRawToken() {
  return crypto.randomBytes(32).toString("hex");
}

function getSmtpConfig() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  const host = process.env.SMTP_HOST?.trim() ?? "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT ?? 587);
  const secure = process.env.SMTP_SECURE === "true";

  if (!user || !pass) {
    throw new Error("SMTP_USER and SMTP_PASS must be set in .env.local");
  }

  return { user, pass, host, port, secure };
}

function getTransporter() {
  const { user, pass, host, port, secure } = getSmtpConfig();

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    requireTLS: !secure && port === 587,
    tls: { minVersion: "TLSv1.2" },
  });
}

function getAppDomain() {
  return process.env.DOMAIN ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

function formatSmtpError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);

  if (message.includes("BadCredentials") || message.includes("535")) {
    return "Gmail rejected the login. Use a Google App Password (not your normal password), with 2-Step Verification enabled. Remove spaces from the app password in .env.local.";
  }
  if (message.includes("SMTP_USER and SMTP_PASS")) {
    return message;
  }
  if (message.includes("ECONNREFUSED") || message.includes("ETIMEDOUT")) {
    return "Could not connect to the SMTP server. Check SMTP_HOST and SMTP_PORT.";
  }

  return `Email could not be sent: ${message}`;
}

async function sendMail(to: string, subject: string, html: string) {
  const { user } = getSmtpConfig();
  const transporter = getTransporter();

  try {
    await transporter.verify();
  } catch (err) {
    throw new Error(formatSmtpError(err));
  }

  await transporter.sendMail({
    from: `"DeepFake Face Detection" <${user}>`,
    to,
    subject,
    html,
  });
}

export async function sendVerificationEmail(userId: string, email: string) {
  const rawToken = createRawToken();
  const hashedToken = await bcrypt.hash(rawToken, 10);
  const expiry = new Date(Date.now() + 1000 * 60 * 60);

  await prisma.user.update({
    where: { id: userId },
    data: { verifyToken: hashedToken, verifyTokenExpiry: expiry },
  });

  const url = `${getAppDomain()}/verify-email?token=${encodeURIComponent(rawToken)}`;

  await sendMail(
    email,
    "Verify your DeepFake Face Detection account",
    `
      <h2>Welcome to DeepFake Face Detection</h2>
      <p>Please verify your email address by clicking the link below.
         This link expires in 1 hour.</p>
      <a href="${url}" style="
        display:inline-block;padding:12px 24px;
        background:#0284c7;color:#fff;border-radius:8px;
        text-decoration:none;font-weight:bold;
      ">Verify Email</a>
      <p>Or copy this URL: <a href="${url}">${url}</a></p>
    `
  );
}

export async function sendResetPasswordEmail(
  accountType: "admin" | "user",
  accountId: string,
  email: string
) {
  const rawToken = createRawToken();
  const hashedToken = await bcrypt.hash(rawToken, 10);
  const expiry = new Date(Date.now() + 1000 * 60 * 60);

  if (accountType === "admin") {
    await prisma.admin.update({
      where: { id: accountId },
      data: { resetToken: hashedToken, resetTokenExpiry: expiry },
    });
  } else {
    await prisma.user.update({
      where: { id: accountId },
      data: { resetToken: hashedToken, resetTokenExpiry: expiry },
    });
  }

  const url = `${getAppDomain()}/reset-password?token=${encodeURIComponent(rawToken)}`;

  await sendMail(
    email,
    "Reset your DeepFake Face Detection password",
    `
      <h2>Reset your password</h2>
      <p>Click the link below to choose a new password.
         This link expires in 1 hour.</p>
      <a href="${url}" style="
        display:inline-block;padding:12px 24px;
        background:#0284c7;color:#fff;border-radius:8px;
        text-decoration:none;font-weight:bold;
      ">Reset Password</a>
      <p>Or copy this URL: <a href="${url}">${url}</a></p>
      <p>If you didn't request this, you can ignore this email.</p>
    `
  );
}
