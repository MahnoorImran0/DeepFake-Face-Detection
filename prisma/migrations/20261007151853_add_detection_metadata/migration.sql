-- AlterTable
ALTER TABLE "DetectionHistory" ADD COLUMN "fileFormat" TEXT;
ALTER TABLE "DetectionHistory" ADD COLUMN "fileSizeBytes" INTEGER;
ALTER TABLE "DetectionHistory" ADD COLUMN "framesGenerated" INTEGER;
ALTER TABLE "DetectionHistory" ADD COLUMN "videoFps" REAL;
ALTER TABLE "DetectionHistory" ADD COLUMN "videoFrameCount" INTEGER;
