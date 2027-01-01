import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { sendVerificationEmail } from "@/lib/email";
import type { GoogleUserInfo } from "@/lib/google";

async function grantFreeModel(userId: string) {
  const freeModel = await prisma.modelVersion.findUnique({
    where: { version: "v1.0" },
  });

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
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        emailVerified: false,
        provider: "local",
      },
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
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || !user.passwordHash) return null;

    const valid = await bcrypt.compare(password, user.passwordHash);
    return valid ? user : null;
  },

  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
  },

  async findOrCreateGoogleUser(profile: GoogleUserInfo) {
    const normalizedEmail = profile.email.toLowerCase().trim();

    const existingAdmin = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingAdmin) {
      throw new Error("This email belongs to an administrator account.");
    }

    const byGoogleId = await prisma.user.findUnique({
      where: { googleId: profile.id },
    });

    if (byGoogleId) return { user: byGoogleId, isExisting: true };

    const byEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (byEmail) {
      const updated = await prisma.user.update({
        where: { id: byEmail.id },
        data: {
          googleId: profile.id,
          emailVerified: true,
          name: profile.name || byEmail.name,
        },
      });
      return { user: updated, isExisting: true };
    }

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: profile.name || normalizedEmail.split("@")[0],
        googleId: profile.id,
        provider: "google",
        emailVerified: profile.verified_email ?? true,
      },
    });

    await grantFreeModel(user.id);
    return { user, isExisting: false };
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
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) return null;
    if (user.emailVerified) return user;
    if (user.provider === "google") return user;

    await sendVerificationEmail(user.id, user.email);
    return user;
  },

  async requestPasswordReset(email: string) {
    const normalizedEmail = email.toLowerCase().trim();

    const admin = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (admin) {
      if (!admin.passwordHash) return null;

      const { sendResetPasswordEmail } = await import("@/lib/email");
      await sendResetPasswordEmail("admin", admin.id, admin.email);
      return admin;
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.provider === "google" || !user.passwordHash) {
      return null;
    }

    const { sendResetPasswordEmail } = await import("@/lib/email");
    await sendResetPasswordEmail("user", user.id, user.email);
    return user;
  },

  async resetPassword(token: string, newPassword: string) {
    const admins = await prisma.admin.findMany({
      where: {
        resetToken: { not: null },
        resetTokenExpiry: { gt: new Date() },
      },
    });

    for (const admin of admins) {
      if (admin.resetToken && (await bcrypt.compare(token, admin.resetToken))) {
        const passwordHash = await bcrypt.hash(newPassword, 10);

        return prisma.admin.update({
          where: { id: admin.id },
          data: {
            passwordHash,
            resetToken: null,
            resetTokenExpiry: null,
            emailVerified: true,
          },
        });
      }
    }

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


