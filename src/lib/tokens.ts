import { randomBytes } from 'crypto';

/**
 * Cryptographically secure URL-safe token.
 * 24 bytes = 192 bits of entropy -> 32 base64url characters.
 */
export function generateToken(bytes = 24): string {
  return randomBytes(bytes).toString('base64url');
}

export const TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;
