import type { Env } from './leetcode';

/** Shorter secrets are refused, so that a placeholder cannot protect a deploy. */
export const MIN_TOKEN_LENGTH = 24;

const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/**
 * Check the shared secret in `Authorization: Bearer <token>`. Hashing first
 * gives both sides the same length, and the loop always runs to the end, so the
 * time taken says nothing about how much of a guess was right.
 */
export async function checkToken(req: Request, env: Env): Promise<'ok' | 'denied' | 'not-configured'> {
  const secret = env.APP_TOKEN ?? '';
  if (secret.length < MIN_TOKEN_LENGTH) return 'not-configured';
  const given = /^Bearer (\S+)$/.exec(req.headers.get('Authorization') ?? '')?.[1] ?? '';
  const [a, b] = await Promise.all([digest(secret), digest(given)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0 ? 'ok' : 'denied';
}
