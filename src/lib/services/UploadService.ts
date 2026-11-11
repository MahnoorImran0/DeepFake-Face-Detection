// frontend/lib/services/UploadService.ts
import { getImageKitClient } from "@/lib/imagekit";

const ALLOWED_TYPES = ["video/mp4", "video/quicktime", "video/x-msvideo"];
const MAX_SIZE_BYTES = 100 * 1024 * 1024; // 100MB

export class UploadValidationError extends Error {}

export const UploadService = {
  validate(file: { type: string; size: number }) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new UploadValidationError("Unsupported file type");
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new UploadValidationError("File exceeds maximum size of 100MB");
    }
  },

  async storeTemp(buffer: Buffer, fileName: string) {
    const result = await getImageKitClient().upload({
      file: buffer,
      fileName: `tmp_${Date.now()}_${fileName}`,
      folder: "/detection-temp",
      useUniqueFileName: true,
    });
    return { fileUrl: result.url, fileId: result.fileId };
  },

  async deleteTemp(fileId: string) {
    try {
      await getImageKitClient().deleteFile(fileId);
    } catch {
      // Cleanup is best-effort.
    }
  },
};
