import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const models = [
    {
      version: "v1.0",
      price: 0,
      description: "Basic deepfake detection model (free)",
      isActive: true,
    },
    {
      version: "v2.0",
      price: 9.99,
      description: "Enhanced detection with higher accuracy",
      isActive: true,
    },
    {
      version: "v3.0",
      price: 19.99,
      description: "Premium model with best accuracy",
      isActive: true,
    },
  ];

  for (const model of models) {
    await prisma.modelVersion.upsert({
      where: { version: model.version },
      update: {
        price: model.price,
        description: model.description,
        isActive: model.isActive,
      },
      create: model,
    });
  }

  const adminEmail = process.env.ADMIN_EMAIL || "admin@example.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  const bcrypt = await import("bcryptjs");
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "admin", passwordHash, name: "Admin", emailVerified: true, provider: "local" },
    create: {
      email: adminEmail,
      name: "Admin",
      passwordHash,
      role: "admin",
      emailVerified: true,
      provider: "local",
    },
  });

  const freeModel = await prisma.modelVersion.findUnique({ where: { version: "v1.0" } });
  if (freeModel) {
    await prisma.purchase.upsert({
      where: {
        userId_modelVersionId: { userId: admin.id, modelVersionId: freeModel.id },
      },
      update: { status: "active" },
      create: { userId: admin.id, modelVersionId: freeModel.id, status: "active" },
    });
  }

  console.log("Seeded model versions and admin user:", adminEmail);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
