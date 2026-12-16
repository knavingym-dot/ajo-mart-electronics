import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import {
  parseCookie,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '../lib/auth.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export type UserRole = 'User' | 'Admin';

export interface AuthenticatedUser {
  id: number;
  uid: string | null;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

async function resolveUserFromCookieOrBearer(req: Request): Promise<AuthenticatedUser | null> {
  // 1. Prefer HTTP-only session cookie
  const cookieToken = parseCookie(req.headers.cookie, SESSION_COOKIE_NAME);
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : null;

  const sessionToken = cookieToken || (bearerToken?.startsWith('mm1.') ? bearerToken : null);

  if (sessionToken) {
    const payload = verifySessionToken(sessionToken);
    if (!payload) {
      return null;
    }

    const found = await db
      .select({
        id: users.id,
        uid: users.uid,
        name: users.name,
        email: users.email,
        role: users.role,
        tokenVersion: users.tokenVersion,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    const row = found[0];
    if (!row || row.tokenVersion !== payload.tv) {
      return null;
    }

    return {
      id: row.id,
      uid: row.uid,
      name: row.name,
      email: row.email,
      role: row.role === 'Admin' ? 'Admin' : 'User',
      createdAt: row.createdAt,
    };
  }

  // 2. Fallback: Firebase ID token (ready for future OAuth integration if needed)
  if (bearerToken && adminAuth) {
    const decoded = await adminAuth.verifyIdToken(bearerToken);
    const email = (decoded.email ?? '').toLowerCase();
    if (!email) return null;

    const existing = await db
      .select({
        id: users.id,
        uid: users.uid,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    if (!existing[0]) return null;
    return {
      id: existing[0].id,
      uid: existing[0].uid,
      name: existing[0].name,
      email: existing[0].email,
      role: existing[0].role === 'Admin' ? 'Admin' : 'User',
      createdAt: existing[0].createdAt,
    };
  }

  return null;
}

export function verifyCsrfForCookieMutation(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const hasCookie = Boolean(parseCookie(req.headers.cookie, SESSION_COOKIE_NAME));
  if (!hasCookie) {
    next();
    return;
  }

  // Require custom header or matching Origin against Host / X-Forwarded-Host
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    ?.trim();

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // Invalid origin header
    }
  }

  res.status(403).json({ error: 'Cross-origin request validation failed.' });
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveUserFromCookieOrBearer(req);
    if (user) {
      req.authUser = user;
    }
  } catch {
    // Unauthenticated guest request continues without authUser
  }
  next();
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveUserFromCookieOrBearer(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    res.status(401).json({ error: 'Your session is invalid or expired. Please log in again.' });
  }
}

export function requireRole(role: UserRole) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.authUser.role !== role) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}
