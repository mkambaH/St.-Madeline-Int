import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb } from './db.ts';
import { ROLE_PERMISSIONS, type Permission, type Role } from './domain.ts';

export interface TeachingEntry {
  id: number;
  class_id: number;
  subject: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
  permissions: Permission[];
  ownedClassIds: number[];
  teachingScope: TeachingEntry[];
  ownedRouteIds: number[];
}

export interface AuthenticatedRequest extends Request {
  currentUser?: AuthUser | null;
}

export const SESSION_COOKIE_NAME = 'school_session';

export function createSession(userId: number): string {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    new Date().toISOString()
  );
  return token;
}

export function deleteSession(token: string): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/**
 * Single source of truth for resolving the currently authenticated user.
 * Used by both route authorization middleware and PDF/view endpoints.
 */
export function resolveCurrentUser(req: Request): AuthUser | null {
  let token = '';
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token && req.cookies && typeof req.cookies[SESSION_COOKIE_NAME] === 'string') {
    token = req.cookies[SESSION_COOKIE_NAME];
  }
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as
    | { id: number; name: string; email: string; phone: string; role: Role; active: number }
    | undefined;

  if (!row || row.active !== 1) {
    return null;
  }

  const permissions = ROLE_PERMISSIONS[row.role] || [];
  const ownedClassRows = db
    .prepare('SELECT id FROM classes WHERE teacher_id = ?')
    .all(row.id) as Array<{ id: number }>;
  const teachingRows = db
    .prepare('SELECT id, class_id, subject FROM teaching WHERE user_id = ?')
    .all(row.id) as unknown as TeachingEntry[];
  const routeRows = db
    .prepare('SELECT id FROM transport_routes WHERE driver_id = ?')
    .all(row.id) as Array<{ id: number }>;

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    permissions,
    ownedClassIds: ownedClassRows.map((c) => c.id),
    teachingScope: teachingRows,
    ownedRouteIds: routeRows.map((r) => r.id),
  };
}

export function attachCurrentUser(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  req.currentUser = resolveCurrentUser(req);
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = req.currentUser ?? resolveCurrentUser(req);
  req.currentUser = user;
  if (!user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.currentUser ?? resolveCurrentUser(req);
    req.currentUser = user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!user.permissions.includes(permission)) {
      res.status(403).json({
        error: 'You do not have permission to access this module.',
        permission,
      });
      return;
    }
    next();
  };
}

/**
 * Class-level scoping helper:
 * - owner & admin: all classes
 * - employee: read-only directory across all classes
 * - class_teacher: ONLY classes where classes.teacher_id == user.id
 * - teacher: read directory across all classes (for 'read'), OR for assessments/homework/reports only classes present in `teaching`
 * - driver: none (transport routes only)
 */
export function canAccessClass(
  user: AuthUser,
  classId: number,
  capability: 'students.read' | 'attendance' | 'assessments' | 'homework' | 'reports' | 'notifications'
): boolean {
  if (!user.permissions.includes(capability)) return false;
  if (user.role === 'owner' || user.role === 'admin') return true;
  if (user.role === 'class_teacher') {
    return user.ownedClassIds.includes(classId);
  }
  if (user.role === 'employee') {
    return capability === 'students.read';
  }
  if (user.role === 'teacher') {
    if (capability === 'students.read' || capability === 'notifications') return true;
    return user.teachingScope.some((t) => t.class_id === classId);
  }
  return false;
}

export function canAccessSubject(user: AuthUser, classId: number, subject: string): boolean {
  if (user.role === 'owner' || user.role === 'admin') return true;
  if (user.role === 'class_teacher') {
    return user.ownedClassIds.includes(classId);
  }
  if (user.role === 'teacher') {
    return user.teachingScope.some((t) => t.class_id === classId && t.subject === subject);
  }
  return false;
}

export function getAccessibleClassIds(
  user: AuthUser,
  capability: 'students.read' | 'attendance' | 'assessments' | 'homework' | 'reports' | 'notifications'
): number[] | 'ALL' {
  if (!user.permissions.includes(capability)) return [];
  if (user.role === 'owner' || user.role === 'admin') return 'ALL';
  if (user.role === 'employee') return capability === 'students.read' ? 'ALL' : [];
  if (user.role === 'class_teacher') return user.ownedClassIds;
  if (user.role === 'teacher') {
    if (capability === 'students.read' || capability === 'notifications') return 'ALL';
    return Array.from(new Set(user.teachingScope.map((t) => t.class_id)));
  }
  return [];
}

export function verifyCsrfIfCookieAuth(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  // If using cookie auth, require X-Requested-With or same-origin Host check
  const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  if (hasCustomHeader) {
    next();
    return;
  }
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // invalid origin URL
    }
  }
  // Allow login/logout without cookie or if no session cookie was sent
  if (req.path === '/api/auth/login') {
    next();
    return;
  }
  res.status(403).json({ error: 'Cross-site request check failed' });
}
