import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const models = [
    {
      version: "v1.0",
      price: 0,
      description: "Overall verdict, confidence score & processing summary",
      isActive: true,
    },
    {
      version: "v2.0",
      price: 0,
      description: "Frame-level classification, confidence & face-crop previews",
      isActive: true,
    },
    {
      version: "v3.0",
      price: 0,
      description: "Frame-level analysis with Grad-CAM++ heatmaps & region boxes",
      isActive: true,
    },
    {
      version: "v4.0",
      price: 9.99,
      description: "Priority analysis with enhanced accuracy & full visual diagnostics",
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

  await prisma.admin.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash,
      name: "Admin",
      emailVerified: true,
      provider: "local",
    },
    create: {
      email: adminEmail,
      name: "Admin",
      passwordHash,
      emailVerified: true,
      provider: "local",
    },
  });

  console.log("Seeded model versions and admin account:", adminEmail);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
