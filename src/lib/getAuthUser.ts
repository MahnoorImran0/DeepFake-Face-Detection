/* ============================================================
   src/lib/getAuthUser.ts
   Reads the auth cookie from a Next.js Request and returns
   the decoded payload, or null if missing / invalid.
   ============================================================ */
import { NextRequest } from "next/server";
import { verifyToken, JWTPayload } from "@/lib/jwt";

export async function getAuthUser(
  req: NextRequest
): Promise<JWTPayload | null> {
  const token = req.cookies.get("token")?.value;
  if (!token) return null;
  return verifyToken(token);
}
