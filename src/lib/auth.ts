import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export const SESSION_COOKIE_NAME = 'mm_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const FALLBACK_DEV_SECRET = crypto
  .createHash('sha256')
  .update(
    `ajo-mart-session:${process.env['SQL_HOST'] || 'localhost'}:${process.env['SQL_DB_NAME'] || 'ajomart'}:${process.env['SQL_PASSWORD'] || 'local-dev'}`,
  )
  .digest();

function getSessionSecret(): Buffer {
  const configured = process.env['SESSION_SECRET'];
  if (configured && configured.trim().length >= 16) {
    return Buffer.from(configured.trim(), 'utf8');
  }
  return FALLBACK_DEV_SECRET;
}

export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const parts = storedHash.split(':');
    if (parts.length !== 2) {
      resolve(false);
      return;
    }
    const [salt, keyHex] = parts;
    if (!salt || !keyHex) {
      resolve(false);
      return;
    }
    const storedKey = Buffer.from(keyHex, 'hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      if (storedKey.length !== derivedKey.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(storedKey, derivedKey));
    });
  });
}

export interface SessionTokenPayload {
  sub: number;
  email: string;
  tv: number;
  exp: number;
}

export function signSessionToken(userId: number, email: string, tokenVersion: number): string {
  const payload: SessionTokenPayload = {
    sub: userId,
    email,
    tv: tokenVersion,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `mm1.${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token.startsWith('mm1.')) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [, encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest();
  const actualSig = Buffer.from(signature, 'base64url');

  if (expectedSig.length !== actualSig.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as SessionTokenPayload;

    if (
      typeof decoded.sub !== 'number' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.tv !== 'number' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

function isSecureContext(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const isForwardedHttps =
    typeof forwardedProto === 'string' && forwardedProto.split(',')[0]?.trim() === 'https';
  return req.secure || isForwardedHttps || process.env['NODE_ENV'] === 'production';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
  ];

  if (isSecureContext(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];

  if (isSecureContext(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.append('Set-Cookie', parts.join('; '));
}
