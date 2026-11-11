/* ============================================================
   src/lib/jwt.ts
   Sign and verify JWT tokens using the Web Crypto API
   (Edge-compatible – no jsonwebtoken dependency needed).
   ============================================================ */

const SECRET = process.env.TOKEN_SECRET ?? "fallback_secret_change_me";

// ── Helpers ──────────────────────────────────────────────────

function base64url(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function importKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

// ── Public API ───────────────────────────────────────────────

export interface JWTPayload {
  id:       string;
  email:    string;
  username: string;
  exp?:     number;
}

/** Create a signed JWT that expires in `expiresInSeconds` (default 7 days). */
export async function signToken(
  payload: Omit<JWTPayload, "exp">,
  expiresInSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const header  = { alg: "HS256", typ: "JWT" };
  const body    = { ...payload, exp: Math.floor(Date.now() / 1000) + expiresInSeconds };

  const encodedHeader  = base64url(new TextEncoder().encode(JSON.stringify(header)));
  const encodedPayload = base64url(new TextEncoder().encode(JSON.stringify(body)));
  const signingInput   = `${encodedHeader}.${encodedPayload}`;

  const key = await importKey();
  const sig  = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(signingInput)
  );

  return `${signingInput}.${base64url(sig)}`;
}

/** Verify and decode a JWT. Returns null if invalid or expired. */
export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const [encodedHeader, encodedPayload, encodedSig] = token.split(".");
    if (!encodedHeader || !encodedPayload || !encodedSig) return null;

    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const key = await importKey();

    const sigBuffer = Buffer.from(
      encodedSig.replace(/-/g, "+").replace(/_/g, "/"),
      "base64"
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBuffer,
      new TextEncoder().encode(signingInput)
    );

    if (!valid) return null;

    const payload = JSON.parse(
      Buffer.from(encodedPayload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()
    ) as JWTPayload;

    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;

    return payload;
  } catch {
    return null;
  }
}
