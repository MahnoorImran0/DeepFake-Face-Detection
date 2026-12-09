/*
  Warnings:

  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `userId` on the `DetectionHistory` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `Purchase` table. All the data in the column will be lost.
  - Added the required column `normalUserId` to the `Purchase` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "User_googleId_key";

-- DropIndex
DROP INDEX "User_email_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "User";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Admin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'local',
    "googleId" TEXT,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifyToken" TEXT,
    "verifyTokenExpiry" DATETIME,
    "resetToken" TEXT,
    "resetTokenExpiry" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "NormalUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'local',
    "googleId" TEXT,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifyToken" TEXT,
    "verifyTokenExpiry" DATETIME,
    "resetToken" TEXT,
    "resetTokenExpiry" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DetectionHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "adminId" TEXT,
    "normalUserId" TEXT,
    "modelVersionId" TEXT NOT NULL,
    "uploadedFileName" TEXT NOT NULL,
    "fileUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "predictionResult" TEXT,
    "confidenceScore" REAL,
    "framesProcessed" INTEGER,
    "processingTime" REAL,
    "errorMessage" TEXT,
    "videoFps" REAL,
    "videoFrameCount" INTEGER,
    "framesGenerated" INTEGER,
    "fileFormat" TEXT,
    "fileSizeBytes" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "DetectionHistory_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DetectionHistory_normalUserId_fkey" FOREIGN KEY ("normalUserId") REFERENCES "NormalUser" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DetectionHistory_modelVersionId_fkey" FOREIGN KEY ("modelVersionId") REFERENCES "ModelVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DetectionHistory" ("completedAt", "confidenceScore", "createdAt", "errorMessage", "fileFormat", "fileSizeBytes", "fileUrl", "framesGenerated", "framesProcessed", "id", "modelVersionId", "predictionResult", "processingTime", "status", "uploadedFileName", "videoFps", "videoFrameCount") SELECT "completedAt", "confidenceScore", "createdAt", "errorMessage", "fileFormat", "fileSizeBytes", "fileUrl", "framesGenerated", "framesProcessed", "id", "modelVersionId", "predictionResult", "processingTime", "status", "uploadedFileName", "videoFps", "videoFrameCount" FROM "DetectionHistory";
DROP TABLE "DetectionHistory";
ALTER TABLE "new_DetectionHistory" RENAME TO "DetectionHistory";
CREATE INDEX "DetectionHistory_adminId_idx" ON "DetectionHistory"("adminId");
CREATE INDEX "DetectionHistory_normalUserId_idx" ON "DetectionHistory"("normalUserId");
CREATE INDEX "DetectionHistory_modelVersionId_idx" ON "DetectionHistory"("modelVersionId");
CREATE TABLE "new_Purchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "normalUserId" TEXT NOT NULL,
    "modelVersionId" TEXT NOT NULL,
    "stripePaymentId" TEXT,
    "amount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "purchasedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Purchase_normalUserId_fkey" FOREIGN KEY ("normalUserId") REFERENCES "NormalUser" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Purchase_modelVersionId_fkey" FOREIGN KEY ("modelVersionId") REFERENCES "ModelVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Purchase" ("id", "modelVersionId", "purchasedAt", "status", "stripePaymentId") SELECT "id", "modelVersionId", "purchasedAt", "status", "stripePaymentId" FROM "Purchase";
DROP TABLE "Purchase";
ALTER TABLE "new_Purchase" RENAME TO "Purchase";
CREATE UNIQUE INDEX "Purchase_stripePaymentId_key" ON "Purchase"("stripePaymentId");
CREATE UNIQUE INDEX "Purchase_normalUserId_modelVersionId_key" ON "Purchase"("normalUserId", "modelVersionId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Admin_email_key" ON "Admin"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Admin_googleId_key" ON "Admin"("googleId");

-- CreateIndex
CREATE UNIQUE INDEX "NormalUser_email_key" ON "NormalUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "NormalUser_googleId_key" ON "NormalUser"("googleId");
