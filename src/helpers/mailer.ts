/* ============================================================
   src/helpers/mailer.ts
   Sends verification and password-reset emails via Nodemailer.
   Add your SMTP credentials to .env.local (see .env.example).
   ============================================================ */
import nodemailer from "nodemailer";
import bcryptjs   from "bcryptjs";
import User       from "@/models/User";

export type EmailType = "VERIFY" | "RESET";

interface SendEmailOptions {
  email: string;
  emailType: EmailType;
  userId: string;
}

export async function sendEmail({
  email,
  emailType,
  userId,
}: SendEmailOptions): Promise<void> {
  // 1. Generate a hashed token and store it on the user document
  const rawToken   = `${userId}${Date.now()}`;
  const hashedToken = await bcryptjs.hash(rawToken, 10);
  const expiry      = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

  if (emailType === "VERIFY") {
    await User.findByIdAndUpdate(userId, {
      verifyToken:       hashedToken,
      verifyTokenExpiry: expiry,
    });
  } else {
    await User.findByIdAndUpdate(userId, {
      forgotPasswordToken:       hashedToken,
      forgotPasswordTokenExpiry: expiry,
    });
  }

  // 2. Build the action URL
  const domain  = process.env.DOMAIN ?? "http://localhost:3000";
  const path    = emailType === "VERIFY" ? "verify-email" : "reset-password";
  const url     = `${domain}/${path}?token=${encodeURIComponent(hashedToken)}`;

  // 3. Configure transport
  //    For production swap these env vars for your real SMTP provider
  //    (e.g. SendGrid, Mailgun, AWS SES).
  const transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST   ?? "smtp.gmail.com",
    port:   Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  // 4. Send
  const subject =
    emailType === "VERIFY"
      ? "Verify your DeepFake Face Detection account"
      : "Reset your DeepFake Face Detection password";

  const html =
    emailType === "VERIFY"
      ? `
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
      : `
        <h2>Reset your password</h2>
        <p>Click the link below to choose a new password.
           This link expires in 1 hour.</p>
        <a href="${url}" style="
          display:inline-block;padding:12px 24px;
          background:#0284c7;color:#fff;border-radius:8px;
          text-decoration:none;font-weight:bold;
        ">Reset Password</a>
        <p>Or copy this URL: <a href="${url}">${url}</a></p>
        <p>If you didn't request this, ignore this email.</p>
      `;

  await transporter.sendMail({
    from:    `"DeepFake Face Detection" <${process.env.SMTP_USER}>`,
    to:      email,
    subject,
    html,
  });
}
