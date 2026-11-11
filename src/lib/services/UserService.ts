import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { sendVerificationEmail } from "@/lib/email";
import type { GoogleUserInfo } from "@/lib/google";

async function grantFreeModel(userId: string) {
  const freeModel = await prisma.modelVersion.findUnique({ where: { version: "v1.0" } });
  if (!freeModel) return;

  await prisma.purchase.upsert({
    where: {
      userId_modelVersionId: { userId, modelVersionId: freeModel.id },
    },
    update: { status: "active" },
    create: { userId, modelVersionId: freeModel.id, status: "active" },
  });
}

export const UserService = {
  async create(name: string, email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email: normalizedEmail, passwordHash, emailVerified: false, provider: "local" },
    });

    await grantFreeModel(user.id);

    try {
      await sendVerificationEmail(user.id, user.email);
    } catch (err) {
      console.error("[signup] Failed to send verification email:", err);
      const hint = err instanceof Error ? err.message : "Check SMTP settings.";
      throw new Error(
        `Account created but verification email could not be sent. ${hint} You can use "Resend verification email" on the login page.`
      );
    }

    return user;
  },

  async verifyCredentials(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !user.passwordHash) return null;
    const valid = await bcrypt.compare(password, user.passwordHash);
    return valid ? user : null;
  },

  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  },

  async findOrCreateGoogleUser(profile: GoogleUserInfo) {
    const byGoogleId = await prisma.user.findUnique({ where: { googleId: profile.id } });
    if (byGoogleId) return byGoogleId;

    const byEmail = await prisma.user.findUnique({ where: { email: profile.email } });
    if (byEmail) {
      return prisma.user.update({
        where: { id: byEmail.id },
        data: {
          googleId: profile.id,
          emailVerified: true,
          name: byEmail.name || profile.name || null,
        },
      });
    }

    const user = await prisma.user.create({
      data: {
        email: profile.email,
        name: profile.name || null,
        googleId: profile.id,
        provider: "google",
        emailVerified: profile.verified_email ?? true,
      },
    });

    await grantFreeModel(user.id);
    return user;
  },

  async deleteUser(userId: string) {
    await prisma.$transaction([
      prisma.detectionHistory.deleteMany({ where: { userId } }),
      prisma.purchase.deleteMany({ where: { userId } }),
      prisma.user.delete({ where: { id: userId } }),
    ]);
  },

  async verifyEmailToken(token: string) {
    const users = await prisma.user.findMany({
      where: {
        verifyToken: { not: null },
        verifyTokenExpiry: { gt: new Date() },
        emailVerified: false,
      },
    });

    for (const user of users) {
      if (user.verifyToken && (await bcrypt.compare(token, user.verifyToken))) {
        return prisma.user.update({
          where: { id: user.id },
          data: {
            emailVerified: true,
            verifyToken: null,
            verifyTokenExpiry: null,
          },
        });
      }
    }

    return null;
  },

  async resendVerification(email: string) {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user) return null;
    if (user.emailVerified) return user;
    if (user.provider === "google") return user;

    await sendVerificationEmail(user.id, user.email);
    return user;
  },

  async requestPasswordReset(email: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || user.provider === "google" || !user.passwordHash) {
      return null;
    }

    const { sendResetPasswordEmail } = await import("@/lib/email");
    await sendResetPasswordEmail(user.id, user.email);
    return user;
  },

  async resetPassword(token: string, newPassword: string) {
    const users = await prisma.user.findMany({
      where: {
        resetToken: { not: null },
        resetTokenExpiry: { gt: new Date() },
      },
    });

    for (const user of users) {
      if (user.resetToken && (await bcrypt.compare(token, user.resetToken))) {
        const passwordHash = await bcrypt.hash(newPassword, 10);
        return prisma.user.update({
          where: { id: user.id },
          data: {
            passwordHash,
            resetToken: null,
            resetTokenExpiry: null,
            emailVerified: true,
          },
        });
      }
    }

    return null;
  },
};
