import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { activityLogs, users } from '../db/schema.ts';

export type UserRole = 'admin' | 'teacher' | 'student';

export interface AuthenticatedUser {
  id: number;
  uid: string | null;
  email: string;
  username: string;
  fullName: string;
  role: UserRole;
  linkedEntityId: number | null;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

const RUNTIME_SECRET = process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signSessionToken(userId: number, role: UserRole): string {
  const payload = {
    userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SECRET).update(encoded).digest('base64url');
  return `duic.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): { userId: number; role: UserRole } | null {
  if (!token.startsWith('duic.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', RUNTIME_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.userId !== 'number' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return { userId: parsed.userId, role: parsed.role as UserRole };
  } catch {
    return null;
  }
}

export async function logActivity(params: {
  userId?: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  details: string;
}) {
  try {
    await db.insert(activityLogs).values({
      userId: params.userId ?? null,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: params.action,
      module: params.module,
      details: params.details,
    });
  } catch (err) {
    console.error('Activity log write failed:', err);
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    if (token.startsWith('duic.')) {
      const verified = verifySessionToken(token);
      if (!verified) {
        res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
        return;
      }
      const rows = await db.select().from(users).where(eq(users.id, verified.userId)).limit(1);
      const user = rows[0];
      if (!user || !user.isActive) {
        res.status(401).json({ error: 'Account inactive or not found.' });
        return;
      }
      req.authUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        role: user.role as UserRole,
        linkedEntityId: user.linkedEntityId ?? null,
      };
      next();
      return;
    }

    // Verify Firebase ID token
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').toLowerCase();
    const uid = decoded.uid;

    let existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!existing.length && email) {
      existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length) {
        await db
          .update(users)
          .set({ uid, lastLoginAt: new Date() })
          .where(eq(users.id, existing[0].id));
      }
    }

    if (!existing.length) {
      // Check if any admin exists; if none or first Google user, provision as admin
      const existingAdmins = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, 'admin'))
        .limit(1);

      const assignedRole: UserRole = existingAdmins.length === 0 ? 'admin' : 'student';
      const displayName = decoded.name || (email ? email.split('@')[0] : 'College User');
      const usernameBase = (email ? email.split('@')[0] : uid.slice(0, 8)).toLowerCase().replace(/[^a-z0-9._-]/g, '');

      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: email || `${uid}@darulilm.edu.pk`,
          username: `${usernameBase}_${uid.slice(0, 4)}`,
          fullName: displayName,
          role: assignedRole,
          isActive: true,
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email: email || `${uid}@darulilm.edu.pk`, lastLoginAt: new Date() },
        })
        .returning();

      const user = inserted[0];
      req.authUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        role: user.role as UserRole,
        linkedEntityId: user.linkedEntityId ?? null,
      };
      await logActivity({
        userId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'GOOGLE_REGISTER',
        module: 'Security',
        details: `Account linked via Google Sign-In (${user.email}) as ${user.role}`,
      });
      next();
      return;
    }

    const user = existing[0];
    if (!user.isActive) {
      res.status(403).json({ error: 'Account is deactivated. Contact college administration.' });
      return;
    }

    req.authUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      role: user.role as UserRole,
      linkedEntityId: user.linkedEntityId ?? null,
    };
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid authentication credentials' });
  }
};

export const requireRole = (...allowed: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!allowed.includes(req.authUser.role)) {
      res.status(403).json({ error: `Forbidden: Requires ${allowed.join(' or ')} role` });
      return;
    }
    next();
  };
};
