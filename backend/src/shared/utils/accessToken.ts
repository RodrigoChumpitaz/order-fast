import { createHash, randomBytes, timingSafeEqual } from "crypto";

export function generateAccessToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashAccessToken(token) };
}

export function hashAccessToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function matchesAccessToken(token: string | undefined, hash: string | null | undefined) {
  if (!token || !hash) return false;
  const a = Buffer.from(hashAccessToken(token), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
