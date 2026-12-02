import express, { type Request, type Response } from 'express';
import { getDb, hashPassword, nextAdmissionNo, nextInvoiceNo, nextReceiptNo, verifyPassword } from './db.ts';
import {
  LEARNING_AREAS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  buildDefaultTemplateFields,
  computeChildAgeLabel,
  computeTrend,
  formatTZS,
  generateTeacherComment,
  getBand,
  numberToWordsTZS,
  sendNotification,
  type Role,
} from './domain.ts';
import {
  SESSION_COOKIE_NAME,
  attachCurrentUser,
  canAccessClass,
  canAccessSubject,
  createSession,
  deleteSession,
  getAccessibleClassIds,
  requireAuth,
  requirePermission,
  verifyCsrfIfCookieAuth,
  type AuthUser,
  type AuthenticatedRequest,
} from './auth.ts';
import { generateReceiptPdf, generateReportCardPdf } from './pdf.ts';

export function isDemoMode(): boolean {
  if (process.env.SCHOOL_DEMO !== undefined) {
    return process.env.SCHOOL_DEMO === '1';
  }
  return process.env.NODE_ENV !== 'production';
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nowTimeHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function monthName(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function getActiveTerm(db = getDb()) {
  return db.prepare('SELECT id, name, year, start_date, end_date, active FROM terms WHERE active = 1 LIMIT 1').get() as
    | { id: number; name: string; year: number; start_date: string; end_date: string; active: number }
    | undefined;
}

export function registerApiRoutes(app: express.Application): void {
  app.use(attachCurrentUser);
  app.use('/api', verifyCsrfIfCookieAuth);

  // =========================================================================
  // 1. AUTH & SESSION
  // =========================================================================
  app.get('/api/auth/demo-accounts', (_req: Request, res: Response) => {
    if (!isDemoMode()) {
      res.json({ demoMode: false, accounts: [] });
      return;
    }
    const db = getDb();
    const users = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role,
                (SELECT name FROM classes c WHERE c.teacher_id = u.id LIMIT 1) AS assigned_class
         FROM users u
         WHERE u.active = 1
         ORDER BY CASE u.role
           WHEN 'owner' THEN 1
           WHEN 'admin' THEN 2
           WHEN 'class_teacher' THEN 3
           WHEN 'teacher' THEN 4
           WHEN 'employee' THEN 5
           WHEN 'driver' THEN 6
           WHEN 'parent' THEN 7
           ELSE 8 END, u.id`
      )
      .all() as Array<{ id: number; name: string; email: string; role: Role; assigned_class: string | null }>;

    res.json({
      demoMode: true,
      demoPasswordHint: 'Demo@2026',
      accounts: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        roleLabel: ROLE_LABELS[u.role] || u.role,
        assignedClass: u.assigned_class,
      })),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Invalid email or password' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare('SELECT id, name, email, phone, role, password_hash, active FROM users WHERE LOWER(email) = ?')
      .get(email) as
      | { id: number; name: string; email: string; phone: string; role: Role; password_hash: string; active: number }
      | undefined;

    if (!userRow || userRow.active !== 1 || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = createSession(userRow.id);
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      partitioned: isHttps,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    const ownedClassIds = (
      db.prepare('SELECT id FROM classes WHERE teacher_id = ?').all(userRow.id) as Array<{ id: number }>
    ).map((c) => c.id);
    const teachingScope = db
      .prepare('SELECT id, class_id, subject FROM teaching WHERE user_id = ?')
      .all(userRow.id);
    const ownedRouteIds = (
      db.prepare('SELECT id FROM transport_routes WHERE driver_id = ?').all(userRow.id) as Array<{ id: number }>
    ).map((r) => r.id);

    res.json({
      token,
      user: {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone,
        role: userRow.role,
        roleLabel: ROLE_LABELS[userRow.role] || userRow.role,
        permissions: ROLE_PERMISSIONS[userRow.role] || [],
        ownedClassIds,
        teachingScope,
        ownedRouteIds,
      },
      activeTerm: getActiveTerm(db),
      demoMode: isDemoMode(),
    });
  });

  app.post('/api/auth/register-parent', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawAdmissions = req.body?.admission_nos;

    const admissionNos: string[] = Array.isArray(rawAdmissions)
      ? rawAdmissions.map((a) => String(a || '').trim().toUpperCase()).filter(Boolean)
      : String(rawAdmissions || '')
          .split(/[\s,;]+/)
          .map((a) => a.trim().toUpperCase())
          .filter(Boolean);

    if (!name || !email || !phone || !password || password.length < 6 || admissionNos.length === 0) {
      res.status(400).json({
        error: 'Full name, email, phone, password (min 6 chars), and at least one child admission number are required',
      });
      return;
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      return;
    }

    const normalizePhoneTail = (raw: string) => {
      const digits = raw.replace(/\D/g, '');
      return digits.length >= 9 ? digits.slice(-9) : digits;
    };
    const inputPhoneTail = normalizePhoneTail(phone);

    const verifiedStudents: Array<{ studentId: number; relation: string }> = [];
    for (const admNo of Array.from(new Set(admissionNos))) {
      const st = db
        .prepare("SELECT id FROM students WHERE UPPER(admission_no) = ? AND status = 'active'")
        .get(admNo) as { id: number } | undefined;
      if (!st) {
        res.status(403).json({
          error: `Child admission number ${admNo} was not found. Contact the school office to confirm your child’s admission number.`,
        });
        return;
      }

      const guardians = db
        .prepare('SELECT relation, phone, email FROM guardians WHERE student_id = ?')
        .all(st.id) as Array<{ relation: string; phone: string; email: string }>;

      const matched = guardians.find((g) => {
        const emailMatch = g.email && g.email.trim().toLowerCase() === email;
        const phoneMatch = inputPhoneTail.length >= 7 && normalizePhoneTail(g.phone) === inputPhoneTail;
        return Boolean(emailMatch || phoneMatch);
      });

      if (!matched) {
        res.status(403).json({
          error: `Could not verify guardian phone or email for child ${admNo}. Please contact the school office to update your guardian contact details.`,
        });
        return;
      }

      verifiedStudents.push({ studentId: st.id, relation: matched.relation || 'Parent' });
    }

    const nowIso = new Date().toISOString();
    let newUserId = 0;
    db.exec('BEGIN');
    try {
      newUserId = Number(
        db
          .prepare(
            `INSERT INTO users (name, email, phone, role, password_hash, active, created_at)
             VALUES (?, ?, ?, 'parent', ?, 1, ?)`
          )
          .run(name, email, phone, hashPassword(password), nowIso).lastInsertRowid
      );

      const insLink = db.prepare(
        `INSERT OR IGNORE INTO parent_students (user_id, student_id, relation, created_at)
         VALUES (?, ?, ?, ?)`
      );
      for (const vs of verifiedStudents) {
        insLink.run(newUserId, vs.studentId, vs.relation, nowIso);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const token = createSession(newUserId);
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      partitioned: isHttps,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      user: {
        id: newUserId,
        name,
        email,
        phone,
        role: 'parent' as Role,
        roleLabel: ROLE_LABELS.parent,
        permissions: ROLE_PERMISSIONS.parent,
        ownedClassIds: [],
        teachingScope: [],
        ownedRouteIds: [],
      },
      activeTerm: getActiveTerm(db),
      linkedCount: verifiedStudents.length,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const token = bearerToken || cookieToken;
    if (token) {
      deleteSession(token);
    }
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      partitioned: isHttps,
      path: '/',
    });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser;
    if (!user) {
      res.status(401).json({ error: 'Not authenticated', demoMode: isDemoMode() });
      return;
    }
    const db = getDb();
    res.json({
      user: {
        ...user,
        roleLabel: ROLE_LABELS[user.role] || user.role,
      },
      activeTerm: getActiveTerm(db),
      demoMode: isDemoMode(),
    });
  });

  // =========================================================================
  // 2. DASHBOARD
  // =========================================================================
  app.get('/api/dashboard', requirePermission('dashboard'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const today = todayIso();
    const activeTerm = getActiveTerm(db);

    const classesAll = db
      .prepare(
        `SELECT c.id, c.name, c.age_group, c.room, c.teacher_id, u.name AS teacher_name
         FROM classes c LEFT JOIN users u ON u.id = c.teacher_id ORDER BY c.id`
      )
      .all() as Array<{
      id: number;
      name: string;
      age_group: string;
      room: string;
      teacher_id: number | null;
      teacher_name: string | null;
    }>;

    // Driver gets a route-focused dashboard
    if (user.role === 'driver') {
      const routes = db
        .prepare(
          `SELECT r.*, COUNT(rs.student_id) AS assigned_count
           FROM transport_routes r
           LEFT JOIN route_students rs ON rs.route_id = r.id
           WHERE r.driver_id = ?
           GROUP BY r.id`
        )
        .all(user.id);
      const todayLogs = db
        .prepare(
          `SELECT tl.direction, COUNT(*) AS cnt
           FROM transport_logs tl
           JOIN transport_routes r ON r.id = tl.route_id
           WHERE r.driver_id = ? AND tl.date = ?
           GROUP BY tl.direction`
        )
        .all(user.id, today);

      res.json({
        role: user.role,
        activeTerm,
        today,
        kpis: {
          rollCount: (routes[0] as { assigned_count?: number } | undefined)?.assigned_count ?? 0,
          attendanceRate: null,
          collected: null,
          outstanding: null,
        },
        driverRoutes: routes,
        todayTransportCounts: todayLogs,
        classBreakdown: [],
        absentToday: [],
        largestBalances: [],
        recentReceipts: [],
        openHomework: [],
      });
      return;
    }

    const readScope = getAccessibleClassIds(user, 'students.read');
    const scopedClasses =
      readScope === 'ALL'
        ? classesAll
        : classesAll.filter((c) => readScope.includes(c.id));
    const scopedClassIds = scopedClasses.map((c) => c.id);

    let rollCount = 0;
    if (scopedClassIds.length > 0) {
      const placeholders = scopedClassIds.map(() => '?').join(',');
      const row = db
        .prepare(`SELECT COUNT(*) AS cnt FROM students WHERE status = 'active' AND class_id IN (${placeholders})`)
        .get(...scopedClassIds) as { cnt: number };
      rollCount = row.cnt;
    }

    // Latest marked attendance date (today if marked, otherwise most recent date)
    const latestAttRow = db.prepare('SELECT MAX(date) AS max_date FROM attendance').get() as { max_date: string | null };
    const attDate =
      (db.prepare('SELECT COUNT(*) AS cnt FROM attendance WHERE date = ?').get(today) as { cnt: number }).cnt > 0
        ? today
        : latestAttRow.max_date || today;

    let attendanceRate: number | null = null;
    const classBreakdown: Array<{
      id: number;
      name: string;
      ageGroup: string;
      teacherName: string | null;
      rollCount: number;
      markedCount: number;
      presentCount: number;
      attendancePct: number | null;
    }> = [];

    let totalMarked = 0;
    let totalPresentLike = 0;

    for (const cls of scopedClasses) {
      const cntRow = db
        .prepare(`SELECT COUNT(*) AS cnt FROM students WHERE status = 'active' AND class_id = ?`)
        .get(cls.id) as { cnt: number };
      const attStats = db
        .prepare(
          `SELECT
             COUNT(*) AS marked,
             SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS present_like
           FROM attendance WHERE class_id = ? AND date = ?`
        )
        .get(cls.id, attDate) as { marked: number; present_like: number | null };

      const ok = attStats.present_like || 0;
      totalMarked += attStats.marked;
      totalPresentLike += ok;

      classBreakdown.push({
        id: cls.id,
        name: cls.name,
        ageGroup: cls.age_group,
        teacherName: cls.teacher_name,
        rollCount: cntRow.cnt,
        markedCount: attStats.marked,
        presentCount: ok,
        attendancePct: attStats.marked > 0 ? Math.round((ok / attStats.marked) * 1000) / 10 : null,
      });
    }

    if (totalMarked > 0) {
      attendanceRate = Math.round((totalPresentLike / totalMarked) * 1000) / 10;
    }

    // Absent / sick list for attDate (only if attendance permission or owner/admin/class_teacher)
    let absentToday: Array<Record<string, unknown>> = [];
    if (user.permissions.includes('attendance') && scopedClassIds.length > 0) {
      const placeholders = scopedClassIds.map(() => '?').join(',');
      absentToday = db
        .prepare(
          `SELECT a.student_id, s.first_name, s.last_name, s.admission_no, c.name AS class_name,
                  a.status, a.note, g.phone AS guardian_phone, g.name AS guardian_name
           FROM attendance a
           JOIN students s ON s.id = a.student_id
           JOIN classes c ON c.id = a.class_id
           LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
           WHERE a.date = ? AND a.status IN ('absent', 'sick') AND a.class_id IN (${placeholders})
           ORDER BY c.id, s.first_name`
        )
        .all(attDate, ...scopedClassIds);
    }

    // Financial KPIs & lists: STRICTLY Owner only
    let collected: number | null = null;
    let outstanding: number | null = null;
    let largestBalances: Array<Record<string, unknown>> = [];
    let recentReceipts: Array<Record<string, unknown>> = [];

    if (user.permissions.includes('fees') && activeTerm) {
      const totalsRow = db
        .prepare(
          `SELECT
             COALESCE(SUM(i.total), 0) AS billed,
             COALESCE((SELECT SUM(p.amount) FROM payments p JOIN invoices i2 ON i2.id = p.invoice_id WHERE i2.term_id = ?), 0) AS paid
           FROM invoices i WHERE i.term_id = ?`
        )
        .get(activeTerm.id, activeTerm.id) as { billed: number; paid: number };
      collected = totalsRow.paid;
      outstanding = Math.max(0, totalsRow.billed - totalsRow.paid);

      largestBalances = db
        .prepare(
          `SELECT i.id AS invoice_id, i.invoice_no, s.id AS student_id, s.first_name, s.last_name,
                  s.admission_no, c.name AS class_name, i.total,
                  COALESCE(SUM(p.amount), 0) AS paid,
                  (i.total - COALESCE(SUM(p.amount), 0)) AS balance
           FROM invoices i
           JOIN students s ON s.id = i.student_id
           JOIN classes c ON c.id = s.class_id
           LEFT JOIN payments p ON p.invoice_id = i.id
           WHERE i.term_id = ?
           GROUP BY i.id
           HAVING balance > 0
           ORDER BY balance DESC, s.first_name
           LIMIT 6`
        )
        .all(activeTerm.id);

      recentReceipts = db
        .prepare(
          `SELECT p.id, p.receipt_no, p.amount, p.method, p.paid_on,
                  s.first_name, s.last_name, c.name AS class_name
           FROM payments p
           JOIN students s ON s.id = p.student_id
           JOIN classes c ON c.id = s.class_id
           ORDER BY p.id DESC
           LIMIT 6`
        )
        .all();
    }

    // Open homework
    let openHomework: Array<Record<string, unknown>> = [];
    if (user.permissions.includes('homework')) {
      const hwRows = db
        .prepare(
          `SELECT h.id, h.class_id, c.name AS class_name, h.subject, h.title, h.due_on,
                  COUNT(hs.id) AS total_rows,
                  SUM(CASE WHEN hs.status = 'done' THEN 1 ELSE 0 END) AS done_rows
           FROM homework h
           JOIN classes c ON c.id = h.class_id
           LEFT JOIN homework_status hs ON hs.homework_id = h.id
           GROUP BY h.id
           ORDER BY h.due_on DESC, h.id DESC
           LIMIT 12`
        )
        .all() as Array<Record<string, unknown>>;

      openHomework = hwRows
        .filter((r) => canAccessSubject(user, Number(r.class_id), String(r.subject)))
        .slice(0, 6);
    }

    res.json({
      role: user.role,
      activeTerm,
      today,
      attendanceDate: attDate,
      kpis: {
        rollCount,
        attendanceRate,
        collected,
        outstanding,
      },
      classBreakdown,
      absentToday,
      largestBalances,
      recentReceipts,
      openHomework,
    });
  });

  // =========================================================================
  // 3. STUDENTS & GUARDIANS
  // =========================================================================
  app.get('/api/classes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const classes = db
      .prepare(
        `SELECT c.id, c.name, c.age_group, c.room, c.teacher_id, u.name AS teacher_name
         FROM classes c LEFT JOIN users u ON u.id = c.teacher_id ORDER BY c.id`
      )
      .all() as Array<{ id: number; name: string; age_group: string; room: string; teacher_id: number | null; teacher_name: string | null }>;

    if (user.role === 'class_teacher') {
      res.json({ classes: classes.filter((c) => user.ownedClassIds.includes(c.id)) });
      return;
    }
    res.json({ classes });
  });

  app.get('/api/students', requirePermission('students.read'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const classIdParam = req.query.class_id ? Number(req.query.class_id) : null;

    if (classIdParam !== null && !Number.isNaN(classIdParam)) {
      if (!canAccessClass(user, classIdParam, 'students.read')) {
        res.status(403).json({ error: 'Access denied for the requested class' });
        return;
      }
    }

    const scope = getAccessibleClassIds(user, 'students.read');
    if (Array.isArray(scope) && scope.length === 0) {
      res.json({ students: [], classes: [] });
      return;
    }

    const whereClauses: string[] = ["s.status = 'active'"];
    const params: unknown[] = [];

    if (Array.isArray(scope)) {
      whereClauses.push(`s.class_id IN (${scope.map(() => '?').join(',')})`);
      params.push(...scope);
    }
    if (classIdParam !== null && !Number.isNaN(classIdParam)) {
      whereClauses.push('s.class_id = ?');
      params.push(classIdParam);
    }
    if (search) {
      const like = `%${search}%`;
      whereClauses.push('(s.first_name LIKE ? OR s.last_name LIKE ? OR s.admission_no LIKE ?)');
      params.push(like, like, like);
    }

    const students = db
      .prepare(
        `SELECT s.id, s.admission_no, s.first_name, s.last_name, s.dob, s.gender,
                s.class_id, c.name AS class_name, s.status, s.enrolled_on,
                g.name AS guardian_name, g.phone AS guardian_phone, g.relation AS guardian_relation
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
         WHERE ${whereClauses.join(' AND ')}
         ORDER BY c.id, s.first_name, s.last_name`
      )
      .all(...params);

    const allClasses = db.prepare('SELECT id, name, age_group FROM classes ORDER BY id').all() as Array<{
      id: number;
      name: string;
      age_group: string;
    }>;
    const visibleClasses = Array.isArray(scope)
      ? allClasses.filter((c) => scope.includes(c.id))
      : allClasses;

    res.json({ students, classes: visibleClasses });
  });

  app.post('/api/students', requirePermission('students.write'), (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const {
      first_name,
      last_name,
      dob,
      gender,
      class_id,
      notes,
      guardian_name,
      guardian_relation,
      guardian_phone,
      guardian_email,
      create_parent_account,
      parent_password,
    } = req.body || {};

    if (!first_name || !last_name || !dob || !gender || !class_id || !guardian_name || !guardian_phone) {
      res.status(400).json({ error: 'All child and primary guardian fields are required' });
      return;
    }

    const cls = db.prepare('SELECT id FROM classes WHERE id = ?').get(Number(class_id));
    if (!cls) {
      res.status(400).json({ error: 'Selected class does not exist' });
      return;
    }

    const cleanGuardianEmail = String(guardian_email || '').trim().toLowerCase();
    const wantsParentAccount = Boolean(create_parent_account);
    const rawParentPassword = String(parent_password || '');
    if (wantsParentAccount) {
      if (!cleanGuardianEmail || rawParentPassword.length < 6) {
        res.status(400).json({ error: 'Guardian email and a password (min 6 chars) are required to create a parent portal login' });
        return;
      }
    }

    const today = todayIso();
    const year = new Date().getFullYear();
    const activeTerm = getActiveTerm(db);
    const nowIso = new Date().toISOString();

    db.exec('BEGIN');
    try {
      const admNo = nextAdmissionNo(db, year);
      const studentId = Number(
        db
          .prepare(
            `INSERT INTO students (admission_no, first_name, last_name, dob, gender, class_id, status, enrolled_on, notes)
             VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`
          )
          .run(
            admNo,
            String(first_name).trim(),
            String(last_name).trim(),
            String(dob),
            String(gender),
            Number(class_id),
            today,
            String(notes || '').trim()
          ).lastInsertRowid
      );

      const rel = String(guardian_relation || 'Parent').trim();
      db.prepare(
        `INSERT INTO guardians (student_id, name, relation, phone, email, is_primary)
         VALUES (?, ?, ?, ?, ?, 1)`
      ).run(
        studentId,
        String(guardian_name).trim(),
        rel,
        String(guardian_phone).trim(),
        cleanGuardianEmail
      );

      let parentLinked = false;
      if (cleanGuardianEmail) {
        const existingUser = db
          .prepare('SELECT id, role FROM users WHERE LOWER(email) = ?')
          .get(cleanGuardianEmail) as { id: number; role: Role } | undefined;

        if (existingUser) {
          if (existingUser.role === 'parent') {
            db.prepare(
              `INSERT OR IGNORE INTO parent_students (user_id, student_id, relation, created_at)
               VALUES (?, ?, ?, ?)`
            ).run(existingUser.id, studentId, rel, nowIso);
            parentLinked = true;
          } else if (wantsParentAccount) {
            db.exec('ROLLBACK');
            res.status(409).json({ error: 'A staff account already uses that email address' });
            return;
          }
        } else if (wantsParentAccount) {
          const parentUserId = Number(
            db
              .prepare(
                `INSERT INTO users (name, email, phone, role, password_hash, active, created_at)
                 VALUES (?, ?, ?, 'parent', ?, 1, ?)`
              )
              .run(
                String(guardian_name).trim(),
                cleanGuardianEmail,
                String(guardian_phone).trim(),
                hashPassword(rawParentPassword),
                nowIso
              ).lastInsertRowid
          );
          db.prepare(
            `INSERT INTO parent_students (user_id, student_id, relation, created_at)
             VALUES (?, ?, ?, ?)`
          ).run(parentUserId, studentId, rel, nowIso);
          parentLinked = true;
        }
      }

      // Issue term invoice snapshot automatically if active term has mandatory fee items for class
      if (activeTerm) {
        const feeItems = db
          .prepare('SELECT name, amount FROM fee_items WHERE term_id = ? AND class_id = ? AND optional = 0')
          .all(activeTerm.id, Number(class_id)) as Array<{ name: string; amount: number }>;
        if (feeItems.length > 0) {
          const total = feeItems.reduce((sum, item) => sum + item.amount, 0);
          const invNo = nextInvoiceNo(db, activeTerm.year);
          const due = activeTerm.end_date;
          const invoiceId = Number(
            db
              .prepare(
                `INSERT INTO invoices (student_id, term_id, invoice_no, issued_on, due_on, total, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`
              )
              .run(studentId, activeTerm.id, invNo, today, due, total, nowIso).lastInsertRowid
          );
          const insItem = db.prepare('INSERT INTO invoice_items (invoice_id, description, amount) VALUES (?, ?, ?)');
          for (const item of feeItems) {
            insItem.run(invoiceId, item.name, item.amount);
          }
        }
      }

      db.exec('COMMIT');
      res.status(201).json({ id: studentId, admission_no: admNo, parentLinked });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.get('/api/students/:id', requirePermission('students.read'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const studentId = Number(req.params.id);
    if (Number.isNaN(studentId)) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const student = db
      .prepare(
        `SELECT s.*, c.name AS class_name, c.age_group, c.room
         FROM students s
         JOIN classes c ON c.id = s.class_id
         WHERE s.id = ?`
      )
      .get(studentId) as (Record<string, unknown> & { class_id: number }) | undefined;

    if (!student) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    if (!canAccessClass(user, student.class_id, 'students.read')) {
      res.status(403).json({ error: 'You cannot view children outside your assigned class' });
      return;
    }

    const guardians = db
      .prepare('SELECT * FROM guardians WHERE student_id = ? ORDER BY is_primary DESC, id')
      .all(studentId);

    const attStats = db
      .prepare(
        `SELECT
           COUNT(*) AS total_marked,
           SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS present_like
         FROM attendance WHERE student_id = ?`
      )
      .get(studentId) as { total_marked: number; present_like: number | null };
    const attendancePct =
      attStats.total_marked > 0
        ? Math.round(((attStats.present_like || 0) / attStats.total_marked) * 1000) / 10
        : null;

    const recentAttendance = db
      .prepare('SELECT date, status, note FROM attendance WHERE student_id = ? ORDER BY date DESC LIMIT 15')
      .all(studentId);

    // Assessments per learning area
    const areaRows = db
      .prepare(
        `SELECT a.subject, COUNT(s.id) AS cnt, AVG(s.score / a.max_score * 100.0) AS avg_pct
         FROM scores s
         JOIN assessments a ON a.id = s.assessment_id
         WHERE s.student_id = ?
         GROUP BY a.subject`
      )
      .all(studentId) as Array<{ subject: string; cnt: number; avg_pct: number }>;

    const areaMap = new Map(areaRows.map((r) => [r.subject, r]));
    const learningAreas = LEARNING_AREAS.map((area) => {
      const r = areaMap.get(area);
      const avg = r ? Math.round(r.avg_pct * 10) / 10 : null;
      const band = avg !== null ? getBand(avg) : null;
      return {
        subject: area,
        count: r ? r.cnt : 0,
        avgPct: avg,
        bandCode: band?.code ?? null,
        bandLabel: band?.label ?? null,
      };
    });

    const overallRow = db
      .prepare(
        `SELECT AVG(s.score / a.max_score * 100.0) AS avg_pct
         FROM scores s JOIN assessments a ON a.id = s.assessment_id
         WHERE s.student_id = ?`
      )
      .get(studentId) as { avg_pct: number | null };
    const overallAvg = overallRow.avg_pct !== null ? Math.round(overallRow.avg_pct * 10) / 10 : null;

    const hwSummary = db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN hs.status = 'done' THEN 1 ELSE 0 END) AS done_cnt
         FROM homework_status hs
         JOIN homework h ON h.id = hs.homework_id
         WHERE hs.student_id = ? AND h.due_on <= ?`
      )
      .get(studentId, todayIso()) as { total: number; done_cnt: number | null };

    const reports = db
      .prepare(
        `SELECT id, year, month, attendance_pct, avg_score, band, homework_pct, trend, generated_on
         FROM monthly_reports
         WHERE student_id = ?
         ORDER BY year DESC, month DESC`
      )
      .all(studentId);

    // Fee balance strictly Owner only
    let feesSummary: Record<string, unknown> | null = null;
    if (user.permissions.includes('fees')) {
      const activeTerm = getActiveTerm(db);
      const inv = activeTerm
        ? (db
            .prepare(
              `SELECT i.id, i.invoice_no, i.total,
                      COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid
               FROM invoices i WHERE i.student_id = ? AND i.term_id = ?`
            )
            .get(studentId, activeTerm.id) as { id: number; invoice_no: string; total: number; paid: number } | undefined)
        : undefined;
      if (inv) {
        feesSummary = {
          invoiceId: inv.id,
          invoiceNo: inv.invoice_no,
          total: inv.total,
          paid: inv.paid,
          balance: Math.max(0, inv.total - inv.paid),
        };
      }
    }

    res.json({
      student,
      guardians,
      attendancePct,
      totalMarkedDays: attStats.total_marked,
      recentAttendance,
      overallAvg,
      overallBand: overallAvg !== null ? getBand(overallAvg) : null,
      learningAreas,
      homework: {
        totalDue: hwSummary.total,
        doneCount: hwSummary.done_cnt || 0,
      },
      reports,
      fees: feesSummary,
    });
  });

  // =========================================================================
  // 4. ATTENDANCE
  // =========================================================================
  app.get('/api/attendance', requirePermission('attendance'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : todayIso();

    const allClasses = db.prepare('SELECT id, name, age_group FROM classes ORDER BY id').all() as Array<{
      id: number;
      name: string;
      age_group: string;
    }>;
    const accessibleClasses =
      user.role === 'class_teacher'
        ? allClasses.filter((c) => user.ownedClassIds.includes(c.id))
        : allClasses;

    let classId = req.query.class_id ? Number(req.query.class_id) : accessibleClasses[0]?.id;
    if (!classId || Number.isNaN(classId)) {
      res.status(400).json({ error: 'No class available' });
      return;
    }

    if (!canAccessClass(user, classId, 'attendance')) {
      res.status(403).json({ error: 'You cannot view attendance for another teacher’s class' });
      return;
    }

    const rows = db
      .prepare(
        `SELECT s.id AS student_id, s.admission_no, s.first_name, s.last_name,
                a.status, a.note,
                g.name AS guardian_name, g.phone AS guardian_phone
         FROM students s
         LEFT JOIN attendance a ON a.student_id = s.id AND a.date = ?
         LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
         WHERE s.class_id = ? AND s.status = 'active'
         ORDER BY s.first_name, s.last_name`
      )
      .all(date, classId);

    res.json({
      date,
      classId,
      classes: accessibleClasses,
      entries: rows,
    });
  });

  app.post('/api/attendance', requirePermission('attendance'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const classId = Number(req.body?.class_id);
    const date = typeof req.body?.date === 'string' ? req.body.date : todayIso();
    const records = Array.isArray(req.body?.records) ? req.body.records : [];

    if (!classId || Number.isNaN(classId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Valid class_id and date are required' });
      return;
    }

    if (!canAccessClass(user, classId, 'attendance')) {
      res.status(403).json({ error: 'You cannot mark attendance for another teacher’s class' });
      return;
    }

    const validStatuses = new Set(['present', 'absent', 'late', 'sick']);
    const upsertAtt = db.prepare(`
      INSERT INTO attendance (student_id, class_id, date, status, note, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_id, date) DO UPDATE SET
        status = excluded.status,
        note = excluded.note,
        recorded_by = excluded.recorded_by
    `);

    const checkExistingSms = db.prepare(
      `SELECT id FROM notifications
       WHERE student_id = ? AND trigger = 'Absence' AND subject = ? LIMIT 1`
    );
    const getStudentInfo = db.prepare(
      `SELECT s.id, s.first_name, s.last_name, s.class_id, g.name AS guardian_name, g.phone AS guardian_phone
       FROM students s
       LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
       WHERE s.id = ? AND s.class_id = ?`
    );
    const insertSms = db.prepare(
      `INSERT INTO notifications (student_id, channel, recipient, subject, body, status, trigger, created_at, sent_at, created_by)
       VALUES (?, 'SMS', ?, ?, ?, 'queued', 'Absence', ?, NULL, ?)`
    );

    let savedCount = 0;
    let queuedMessages = 0;
    const nowIso = new Date().toISOString();
    const smsSubject = `Attendance notice (${date})`;

    db.exec('BEGIN');
    try {
      for (const rec of records) {
        const studentId = Number(rec?.student_id);
        const status = String(rec?.status || '');
        const note = String(rec?.note || '').trim();
        if (!studentId || !validStatuses.has(status)) continue;

        const student = getStudentInfo.get(studentId, classId) as
          | {
              id: number;
              first_name: string;
              last_name: string;
              class_id: number;
              guardian_name: string | null;
              guardian_phone: string | null;
            }
          | undefined;
        if (!student) continue;

        upsertAtt.run(studentId, classId, date, status, note, user.id);
        savedCount++;

        if ((status === 'absent' || status === 'sick') && student.guardian_phone) {
          const alreadyDrafted = checkExistingSms.get(studentId, smsSubject);
          if (!alreadyDrafted) {
            const gName = student.guardian_name || 'Parent/Guardian';
            const reasonPhrase = status === 'sick' ? 'marked sick/unwell' : 'marked absent';
            const body = `Dear ${gName}, ${student.first_name} ${student.last_name} was ${reasonPhrase} today (${date}). Please reply or call the school office.`;
            insertSms.run(studentId, student.guardian_phone, smsSubject, body, nowIso, user.id);
            queuedMessages++;
          }
        }
      }
      db.exec('COMMIT');
      res.json({ ok: true, savedCount, queuedMessages, date, classId });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // =========================================================================
  // 5. ASSESSMENTS & SCORES
  // =========================================================================
  app.get('/api/assessments', requirePermission('assessments'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();

    const rows = db
      .prepare(
        `SELECT a.id, a.term_id, a.class_id, c.name AS class_name, a.subject, a.name,
                a.max_score, a.assessed_on,
                (SELECT COUNT(*) FROM students st WHERE st.class_id = a.class_id AND st.status = 'active') AS expected_count,
                COUNT(sc.id) AS scored_count,
                AVG(sc.score / a.max_score * 100.0) AS avg_pct
         FROM assessments a
         JOIN classes c ON c.id = a.class_id
         LEFT JOIN scores sc ON sc.assessment_id = a.id
         GROUP BY a.id
         ORDER BY a.assessed_on DESC, a.id DESC`
      )
      .all() as Array<Record<string, unknown> & { class_id: number; subject: string; avg_pct: number | null }>;

    const scoped = rows
      .filter((r) => canAccessSubject(user, r.class_id, r.subject))
      .map((r) => {
        const avg = r.avg_pct !== null ? Math.round(r.avg_pct * 10) / 10 : null;
        return {
          ...r,
          avg_pct: avg,
          band: avg !== null ? getBand(avg) : null,
        };
      });

    const allClasses = db.prepare('SELECT id, name FROM classes ORDER BY id').all() as Array<{ id: number; name: string }>;
    const allowedClassIds = getAccessibleClassIds(user, 'assessments');
    const visibleClasses =
      allowedClassIds === 'ALL'
        ? allClasses
        : allClasses.filter((c) => allowedClassIds.includes(c.id));

    res.json({
      assessments: scoped,
      classes: visibleClasses,
      learningAreas: LEARNING_AREAS,
      teachingScope: user.teachingScope,
    });
  });

  app.post('/api/assessments', requirePermission('assessments'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const classId = Number(req.body?.class_id);
    const subject = String(req.body?.subject || '');
    const name = String(req.body?.name || '').trim();
    const maxScore = req.body?.max_score ? Number(req.body.max_score) : 20;
    const assessedOn = typeof req.body?.assessed_on === 'string' ? req.body.assessed_on : todayIso();

    if (!classId || !LEARNING_AREAS.includes(subject as (typeof LEARNING_AREAS)[number]) || !name || maxScore <= 0) {
      res.status(400).json({ error: 'Class, valid learning area, name, and positive max score are required' });
      return;
    }

    if (!canAccessSubject(user, classId, subject)) {
      res.status(403).json({ error: 'You are not assigned to teach this learning area in this class' });
      return;
    }

    const activeTerm = getActiveTerm(db);
    if (!activeTerm) {
      res.status(400).json({ error: 'No active school term configured' });
      return;
    }

    const id = Number(
      db
        .prepare(
          `INSERT INTO assessments (term_id, class_id, subject, name, max_score, weight, assessed_on, created_by)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(activeTerm.id, classId, subject, name, maxScore, assessedOn, user.id).lastInsertRowid
    );

    res.status(201).json({ id });
  });

  app.get('/api/assessments/:id', requirePermission('assessments'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const assessmentId = Number(req.params.id);
    if (Number.isNaN(assessmentId)) {
      res.status(404).json({ error: 'Assessment not found' });
      return;
    }

    const assessment = db
      .prepare(
        `SELECT a.*, c.name AS class_name
         FROM assessments a
         JOIN classes c ON c.id = a.class_id
         WHERE a.id = ?`
      )
      .get(assessmentId) as (Record<string, unknown> & { class_id: number; subject: string; max_score: number }) | undefined;

    if (!assessment) {
      res.status(404).json({ error: 'Assessment not found' });
      return;
    }

    if (!canAccessSubject(user, assessment.class_id, assessment.subject)) {
      res.status(403).json({ error: 'You do not have access to this assessment' });
      return;
    }

    const students = db
      .prepare(
        `SELECT st.id AS student_id, st.admission_no, st.first_name, st.last_name,
                sc.score, sc.comment
         FROM students st
         LEFT JOIN scores sc ON sc.assessment_id = ? AND sc.student_id = st.id
         WHERE st.class_id = ? AND st.status = 'active'
         ORDER BY st.first_name, st.last_name`
      )
      .all(assessmentId, assessment.class_id);

    res.json({ assessment, students });
  });

  app.post('/api/assessments/:id/scores', requirePermission('assessments'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const assessmentId = Number(req.params.id);
    const entries = Array.isArray(req.body?.scores) ? req.body.scores : [];

    const assessment = db
      .prepare('SELECT id, class_id, subject, max_score FROM assessments WHERE id = ?')
      .get(assessmentId) as { id: number; class_id: number; subject: string; max_score: number } | undefined;

    if (!assessment) {
      res.status(404).json({ error: 'Assessment not found' });
      return;
    }
    if (!canAccessSubject(user, assessment.class_id, assessment.subject)) {
      res.status(403).json({ error: 'You do not have permission to enter scores for this assessment' });
      return;
    }

    const upsertScore = db.prepare(`
      INSERT INTO scores (assessment_id, student_id, score, comment)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(assessment_id, student_id) DO UPDATE SET
        score = excluded.score,
        comment = excluded.comment
    `);
    const deleteBlankScore = db.prepare('DELETE FROM scores WHERE assessment_id = ? AND student_id = ?');
    const checkStudentInClass = db.prepare("SELECT id FROM students WHERE id = ? AND class_id = ? AND status = 'active'");

    let savedCount = 0;
    db.exec('BEGIN');
    try {
      for (const item of entries) {
        const studentId = Number(item?.student_id);
        if (!studentId || !checkStudentInClass.get(studentId, assessment.class_id)) continue;

        const raw = item?.score;
        const comment = String(item?.comment || '').trim();
        if (raw === null || raw === undefined || String(raw).trim() === '') {
          // Blank means "not assessed" — never store as 0
          deleteBlankScore.run(assessmentId, studentId);
          continue;
        }
        const numeric = Number(raw);
        if (Number.isNaN(numeric)) continue;
        // Cap score between 0 and max_score
        const capped = Math.max(0, Math.min(assessment.max_score, numeric));
        upsertScore.run(assessmentId, studentId, capped, comment);
        savedCount++;
      }
      db.exec('COMMIT');
      res.json({ ok: true, savedCount, maxScore: assessment.max_score });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // =========================================================================
  // 6. HOMEWORK
  // =========================================================================
  app.get('/api/homework', requirePermission('homework'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();

    const rows = db
      .prepare(
        `SELECT h.*, c.name AS class_name, u.name AS teacher_name,
                COUNT(hs.id) AS total_rows,
                SUM(CASE WHEN hs.status = 'done' THEN 1 ELSE 0 END) AS done_rows
         FROM homework h
         JOIN classes c ON c.id = h.class_id
         LEFT JOIN users u ON u.id = h.teacher_id
         LEFT JOIN homework_status hs ON hs.homework_id = h.id
         GROUP BY h.id
         ORDER BY h.due_on DESC, h.id DESC`
      )
      .all() as Array<Record<string, unknown> & { class_id: number; subject: string }>;

    const scoped = rows.filter((r) => canAccessSubject(user, r.class_id, r.subject));

    const allClasses = db.prepare('SELECT id, name FROM classes ORDER BY id').all() as Array<{ id: number; name: string }>;
    const allowedClassIds = getAccessibleClassIds(user, 'homework');
    const visibleClasses =
      allowedClassIds === 'ALL'
        ? allClasses
        : allClasses.filter((c) => allowedClassIds.includes(c.id));

    res.json({ homework: scoped, classes: visibleClasses, learningAreas: LEARNING_AREAS });
  });

  app.post('/api/homework', requirePermission('homework'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const classId = Number(req.body?.class_id);
    const subject = String(req.body?.subject || '');
    const title = String(req.body?.title || '').trim();
    const instructions = String(req.body?.instructions || '').trim();
    const assignedOn = typeof req.body?.assigned_on === 'string' ? req.body.assigned_on : todayIso();
    const dueOn = typeof req.body?.due_on === 'string' ? req.body.due_on : todayIso();

    if (!classId || !LEARNING_AREAS.includes(subject as (typeof LEARNING_AREAS)[number]) || !title) {
      res.status(400).json({ error: 'Class, learning area, and title are required' });
      return;
    }
    if (!canAccessSubject(user, classId, subject)) {
      res.status(403).json({ error: 'You are not assigned to set homework for this class/learning area' });
      return;
    }

    db.exec('BEGIN');
    try {
      const hwId = Number(
        db
          .prepare(
            `INSERT INTO homework (class_id, subject, title, instructions, assigned_on, due_on, teacher_id)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(classId, subject, title, instructions, assignedOn, dueOn, user.id).lastInsertRowid
      );

      const students = db
        .prepare("SELECT id FROM students WHERE class_id = ? AND status = 'active'")
        .all(classId) as Array<{ id: number }>;
      const insRow = db.prepare("INSERT INTO homework_status (homework_id, student_id, status, note) VALUES (?, ?, 'pending', '')");
      for (const st of students) {
        insRow.run(hwId, st.id);
      }
      db.exec('COMMIT');
      res.status(201).json({ id: hwId, createdRows: students.length });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.get('/api/homework/:id', requirePermission('homework'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const hwId = Number(req.params.id);

    const task = db
      .prepare(
        `SELECT h.*, c.name AS class_name, u.name AS teacher_name
         FROM homework h
         JOIN classes c ON c.id = h.class_id
         LEFT JOIN users u ON u.id = h.teacher_id
         WHERE h.id = ?`
      )
      .get(hwId) as (Record<string, unknown> & { class_id: number; subject: string }) | undefined;

    if (!task) {
      res.status(404).json({ error: 'Homework task not found' });
      return;
    }
    if (!canAccessSubject(user, task.class_id, task.subject)) {
      res.status(403).json({ error: 'Access denied for this homework task' });
      return;
    }

    const entries = db
      .prepare(
        `SELECT hs.student_id, s.admission_no, s.first_name, s.last_name, hs.status, hs.note
         FROM homework_status hs
         JOIN students s ON s.id = hs.student_id
         WHERE hs.homework_id = ?
         ORDER BY s.first_name, s.last_name`
      )
      .all(hwId);

    res.json({ task, entries });
  });

  app.post('/api/homework/:id/status', requirePermission('homework'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const hwId = Number(req.params.id);
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];

    const task = db.prepare('SELECT id, class_id, subject FROM homework WHERE id = ?').get(hwId) as
      | { id: number; class_id: number; subject: string }
      | undefined;
    if (!task) {
      res.status(404).json({ error: 'Homework task not found' });
      return;
    }
    if (!canAccessSubject(user, task.class_id, task.subject)) {
      res.status(403).json({ error: 'Access denied for this homework task' });
      return;
    }

    const valid = new Set(['pending', 'done', 'partial', 'not done']);
    const upd = db.prepare(
      'UPDATE homework_status SET status = ?, note = ? WHERE homework_id = ? AND student_id = ?'
    );
    db.exec('BEGIN');
    try {
      for (const item of entries) {
        const studentId = Number(item?.student_id);
        const status = String(item?.status || 'pending');
        const note = String(item?.note || '').trim();
        if (!studentId || !valid.has(status)) continue;
        upd.run(status, note, hwId, studentId);
      }
      db.exec('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // =========================================================================
  // 7. MONTHLY REPORTS & PDF (Specific .pdf routes registered BEFORE :id!)
  // =========================================================================
  interface LoadedReportRow {
    id: number;
    student_id: number;
    class_id: number;
    year: number;
    month: number;
    first_name: string;
    last_name: string;
    admission_no: string;
    dob: string;
    class_name: string;
    age_group: string;
    class_teacher_name: string | null;
    attendance_pct: number;
    avg_score: number;
    band: 'EE' | 'ME' | 'AE' | 'BE';
    homework_pct: number;
    trend: string;
    teacher_comment: string;
    generated_on: string;
    child_age_label: string;
    area_numbers: string;
    area_language: string;
    area_theme_science: string;
    area_social_emotional: string;
    area_physical_education: string;
    area_healthcare: string;
    area_arts_craft: string;
    area_music: string;
    class_target_expectations: string;
    end_of_month_performance: string;
    extraordinary_achievement: string;
    teacher_name: string;
    return_by_note: string;
    shared_with_parent: number;
    parent_guardian_name: string;
    parent_feedback: string;
    parent_concerns: string;
    parent_goal_1: string;
    parent_goal_2: string;
    parent_goal_3: string;
    parent_signature: string;
    parent_feedback_date: string;
    parent_feedback_by: number | null;
    parent_feedback_submitted_at: string;
    [key: string]: unknown;
  }

  function loadReportDetail(reportId: number) {
    const db = getDb();
    const report = db
      .prepare(
        `SELECT mr.*, s.first_name, s.last_name, s.admission_no, s.class_id, s.dob,
                c.name AS class_name, c.age_group,
                u.name AS class_teacher_name
         FROM monthly_reports mr
         JOIN students s ON s.id = mr.student_id
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = c.teacher_id
         WHERE mr.id = ?`
      )
      .get(reportId) as LoadedReportRow | undefined;

    if (!report) return null;

    if (!report.child_age_label) {
      report.child_age_label = computeChildAgeLabel(report.dob, report.year, report.month);
    }
    if (!report.teacher_name) {
      report.teacher_name = report.class_teacher_name || 'Class Teacher';
    }

    const monthPrefix = `${report.year}-${String(report.month).padStart(2, '0')}`;
    const areaStats = db
      .prepare(
        `SELECT a.subject, COUNT(sc.id) AS assessment_count, AVG(sc.score / a.max_score * 100.0) AS avg_pct
         FROM scores sc
         JOIN assessments a ON a.id = sc.assessment_id
         WHERE sc.student_id = ? AND a.assessed_on LIKE ?
         GROUP BY a.subject`
      )
      .all(report.student_id, `${monthPrefix}%`) as Array<{
      subject: string;
      assessment_count: number;
      avg_pct: number;
    }>;

    const map = new Map(areaStats.map((a) => [a.subject, a]));
    const areas = LEARNING_AREAS.map((area) => {
      const r = map.get(area);
      const avg = r ? Math.round(r.avg_pct * 10) / 10 : null;
      const b = avg !== null ? getBand(avg) : null;
      return {
        subject: area,
        assessmentCount: r ? r.assessment_count : 0,
        avgPct: avg,
        bandCode: b?.code ?? '—',
        bandLabel: b?.label ?? 'Not assessed',
      };
    });

    return { report, areas };
  }

  function buildReportPdfPayload(data: NonNullable<ReturnType<typeof loadReportDetail>>) {
    const r = data.report;
    const mLabel = monthName(r.year, r.month);
    return {
      reportId: r.id,
      schoolName: 'St. Madeleine International School',
      studentName: `${r.first_name} ${r.last_name}`,
      admissionNo: r.admission_no,
      className: r.class_name,
      childAgeLabel: r.child_age_label || computeChildAgeLabel(r.dob, r.year, r.month),
      monthLabel: mLabel,
      monthUpper: mLabel.toUpperCase(),
      generatedOn: r.generated_on,
      attendancePct: r.attendance_pct,
      avgScore: r.avg_score,
      band: r.band,
      homeworkPct: r.homework_pct,
      trend: r.trend,
      areaNumbers: r.area_numbers || '',
      areaLanguage: r.area_language || '',
      areaThemeScience: r.area_theme_science || '',
      areaSocialEmotional: r.area_social_emotional || '',
      areaPhysicalEducation: r.area_physical_education || '',
      areaHealthcare: r.area_healthcare || '',
      areaArtsCraft: r.area_arts_craft || '',
      areaMusic: r.area_music || '',
      classTargetExpectations: r.class_target_expectations || '',
      endOfMonthPerformance: r.end_of_month_performance || '',
      extraordinaryAchievement: r.extraordinary_achievement || '',
      teacherComment: r.teacher_comment || '',
      teacherName: r.teacher_name || r.class_teacher_name || 'Class Teacher',
      returnByNote: r.return_by_note || '',
      parentGuardianName: r.parent_guardian_name || '',
      parentFeedback: r.parent_feedback || '',
      parentConcerns: r.parent_concerns || '',
      parentGoal1: r.parent_goal_1 || '',
      parentGoal2: r.parent_goal_2 || '',
      parentGoal3: r.parent_goal_3 || '',
      parentSignature: r.parent_signature || '',
      parentFeedbackDate: r.parent_feedback_date || '',
      areas: data.areas,
    };
  }

  function serializeReportResponse(data: NonNullable<ReturnType<typeof loadReportDetail>>) {
    const mLabel = monthName(data.report.year, data.report.month);
    return {
      report: {
        ...data.report,
        monthLabel: mLabel,
        monthUpper: mLabel.toUpperCase(),
        bandInfo: getBand(data.report.avg_score),
      },
      areas: data.areas,
    };
  }

  async function handleReportPdf(req: AuthenticatedRequest, res: Response): Promise<void> {
    const user = req.currentUser!;
    const reportId = Number(req.params.id);
    if (Number.isNaN(reportId)) {
      res.status(404).send('Report not found');
      return;
    }

    const data = loadReportDetail(reportId);
    if (!data) {
      res.status(404).send('Report not found');
      return;
    }
    if (!canAccessClass(user, data.report.class_id, 'reports')) {
      res.status(403).json({ error: 'Access denied for this report' });
      return;
    }

    const pdfBuffer = await generateReportCardPdf(buildReportPdfPayload(data));

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="report-${data.report.admission_no}-${data.report.year}-${String(data.report.month).padStart(2, '0')}.pdf"`
    );
    res.send(pdfBuffer);
  }

  // Register .pdf routes BEFORE :id routes!
  app.get('/reports/:id.pdf', requirePermission('reports'), (req: AuthenticatedRequest, res: Response, next) => {
    handleReportPdf(req, res).catch(next);
  });
  app.get('/api/reports/:id.pdf', requirePermission('reports'), (req: AuthenticatedRequest, res: Response, next) => {
    handleReportPdf(req, res).catch(next);
  });

  app.get('/api/reports', requirePermission('reports'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const allClasses = db.prepare('SELECT id, name, age_group FROM classes ORDER BY id').all() as Array<{
      id: number;
      name: string;
      age_group: string;
    }>;
    const allowedClassIds = getAccessibleClassIds(user, 'reports');
    const visibleClasses =
      allowedClassIds === 'ALL'
        ? allClasses
        : allClasses.filter((c) => allowedClassIds.includes(c.id));

    const classId = req.query.class_id ? Number(req.query.class_id) : visibleClasses[0]?.id;
    if (classId && !canAccessClass(user, classId, 'reports')) {
      res.status(403).json({ error: 'Access denied for this class reports' });
      return;
    }

    const latestRow = db
      .prepare('SELECT year, month FROM monthly_reports ORDER BY year DESC, month DESC LIMIT 1')
      .get() as { year: number; month: number } | undefined;
    const now = new Date();
    const year = req.query.year ? Number(req.query.year) : (latestRow?.year ?? now.getFullYear());
    const month = req.query.month ? Number(req.query.month) : (latestRow?.month ?? now.getMonth() + 1);

    const reports = classId
      ? (db
          .prepare(
            `SELECT mr.id, mr.student_id, mr.year, mr.month, mr.attendance_pct, mr.avg_score, mr.band,
                    mr.homework_pct, mr.trend, mr.generated_on, mr.shared_with_parent,
                    mr.teacher_name, mr.area_numbers, mr.area_language, mr.teacher_comment,
                    mr.parent_feedback_submitted_at,
                    s.admission_no, s.first_name, s.last_name, c.name AS class_name
             FROM monthly_reports mr
             JOIN students s ON s.id = mr.student_id
             JOIN classes c ON c.id = s.class_id
             WHERE s.class_id = ? AND mr.year = ? AND mr.month = ?
             ORDER BY s.first_name, s.last_name`
          )
          .all(classId, year, month) as Array<Record<string, unknown>>)
      : [];

    const classStudents = classId
      ? db
          .prepare(
            `SELECT id, admission_no, first_name, last_name
             FROM students
             WHERE class_id = ? AND status = 'active'
             ORDER BY first_name, last_name`
          )
          .all(classId)
      : [];

    res.json({
      reports: reports.map((r) => ({
        ...r,
        is_template_filled: Boolean(
          String(r.area_numbers || '').trim() &&
            String(r.area_language || '').trim() &&
            String(r.teacher_comment || '').trim()
        ),
        has_parent_feedback: Boolean(String(r.parent_feedback_submitted_at || '').trim()),
      })),
      students: classStudents,
      classes: visibleClasses,
      selectedClassId: classId || null,
      year,
      month,
    });
  });

  function computeStudentMonthMetrics(studentId: number, year: number, month: number) {
    const db = getDb();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const prevDate = new Date(year, month - 2, 1);
    const prevPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const monthEnd = `${year}-${String(month).padStart(2, '0')}-31`;
    const effectiveCutoff = monthEnd < todayIso() ? monthEnd : todayIso();

    const attRow = db
      .prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS ok
         FROM attendance WHERE student_id = ? AND date LIKE ?`
      )
      .get(studentId, `${monthPrefix}%`) as { total: number; ok: number | null };
    const attPct = attRow.total > 0 ? Math.round(((attRow.ok || 0) / attRow.total) * 1000) / 10 : 100;

    const scoreRow = db
      .prepare(
        `SELECT AVG(sc.score / a.max_score * 100.0) AS avg_pct
         FROM scores sc
         JOIN assessments a ON a.id = sc.assessment_id
         WHERE sc.student_id = ? AND a.assessed_on LIKE ?`
      )
      .get(studentId, `${monthPrefix}%`) as { avg_pct: number | null };
    const avgScore = scoreRow.avg_pct !== null ? Math.round(scoreRow.avg_pct * 10) / 10 : 0;

    const prevRow = db
      .prepare(
        `SELECT AVG(sc.score / a.max_score * 100.0) AS avg_pct
         FROM scores sc
         JOIN assessments a ON a.id = sc.assessment_id
         WHERE sc.student_id = ? AND a.assessed_on LIKE ?`
      )
      .get(studentId, `${prevPrefix}%`) as { avg_pct: number | null };
    const prevAvg = prevRow.avg_pct !== null ? Math.round(prevRow.avg_pct * 10) / 10 : null;

    const hwRow = db
      .prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN hs.status = 'done' THEN 1 ELSE 0 END) AS done_cnt
         FROM homework_status hs
         JOIN homework h ON h.id = hs.homework_id
         WHERE hs.student_id = ? AND h.due_on <= ?`
      )
      .get(studentId, effectiveCutoff) as { total: number; done_cnt: number | null };
    const hwPct = hwRow.total > 0 ? Math.round(((hwRow.done_cnt || 0) / hwRow.total) * 1000) / 10 : 100;

    const band = getBand(avgScore).code;
    const trend = computeTrend(scoreRow.avg_pct !== null ? avgScore : null, prevAvg);
    return { attPct, avgScore, hwPct, band, trend };
  }

  app.post('/api/reports/open', requirePermission('reports'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const studentId = Number(req.body?.student_id);
    const year = Number(req.body?.year);
    const month = Number(req.body?.month);

    if (!studentId || !year || !month || month < 1 || month > 12) {
      res.status(400).json({ error: 'Valid student_id, year, and month are required' });
      return;
    }

    const st = db
      .prepare(
        `SELECT s.id, s.first_name, s.dob, s.class_id, c.name AS class_name, u.name AS class_teacher_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = c.teacher_id
         WHERE s.id = ? AND s.status = 'active'`
      )
      .get(studentId) as
      | {
          id: number;
          first_name: string;
          dob: string;
          class_id: number;
          class_name: string;
          class_teacher_name: string | null;
        }
      | undefined;

    if (!st) {
      res.status(404).json({ error: 'Child not found' });
      return;
    }
    if (!canAccessClass(user, st.class_id, 'reports')) {
      res.status(403).json({ error: 'Access denied for creating reports for this class' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM monthly_reports WHERE student_id = ? AND year = ? AND month = ?')
      .get(studentId, year, month) as { id: number } | undefined;

    if (existing) {
      res.json({ id: existing.id, created: false });
      return;
    }

    const metrics = computeStudentMonthMetrics(studentId, year, month);
    const ageLabel = computeChildAgeLabel(st.dob, year, month);
    const teacherName = st.class_teacher_name || user.name;
    const today = todayIso();

    const id = Number(
      db
        .prepare(
          `INSERT INTO monthly_reports
            (student_id, year, month, attendance_pct, avg_score, band, homework_pct, trend, teacher_comment, generated_on,
             child_age_label, teacher_name, return_by_note, shared_with_parent)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, 0)`
        )
        .run(
          studentId,
          year,
          month,
          metrics.attPct,
          metrics.avgScore,
          metrics.band,
          metrics.hwPct,
          metrics.trend,
          today,
          ageLabel,
          teacherName,
          'Kindly review this progress report and submit your Parent Feedback Report below.'
        ).lastInsertRowid
    );

    res.status(201).json({ id, created: true });
  });

  app.post('/api/reports/generate', requirePermission('reports'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const classId = Number(req.body?.class_id);
    const year = Number(req.body?.year);
    const month = Number(req.body?.month);

    if (!classId || !year || !month || month < 1 || month > 12) {
      res.status(400).json({ error: 'Valid class_id, year, and month are required' });
      return;
    }
    if (!canAccessClass(user, classId, 'reports')) {
      res.status(403).json({ error: 'Access denied for generating reports for this class' });
      return;
    }

    const today = todayIso();
    const monthNameUpper = new Date(year, month - 1, 1)
      .toLocaleDateString('en-US', { month: 'long' })
      .toUpperCase();

    const clsMeta = db
      .prepare(
        `SELECT c.name AS class_name, u.name AS teacher_name
         FROM classes c LEFT JOIN users u ON u.id = c.teacher_id WHERE c.id = ?`
      )
      .get(classId) as { class_name: string; teacher_name: string | null } | undefined;

    const students = db
      .prepare("SELECT id, first_name, dob FROM students WHERE class_id = ? AND status = 'active'")
      .all(classId) as Array<{ id: number; first_name: string; dob: string }>;

    const upsert = db.prepare(`
      INSERT INTO monthly_reports
        (student_id, year, month, attendance_pct, avg_score, band, homework_pct, trend, teacher_comment, generated_on,
         child_age_label, area_numbers, area_language, area_theme_science, area_social_emotional,
         area_physical_education, area_healthcare, area_arts_craft, area_music,
         class_target_expectations, end_of_month_performance, extraordinary_achievement,
         teacher_name, return_by_note, shared_with_parent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(student_id, year, month) DO UPDATE SET
        attendance_pct = excluded.attendance_pct,
        avg_score = excluded.avg_score,
        band = excluded.band,
        homework_pct = excluded.homework_pct,
        trend = excluded.trend,
        teacher_comment = CASE WHEN monthly_reports.teacher_comment = '' THEN excluded.teacher_comment ELSE monthly_reports.teacher_comment END,
        child_age_label = CASE WHEN monthly_reports.child_age_label = '' THEN excluded.child_age_label ELSE monthly_reports.child_age_label END,
        teacher_name = CASE WHEN monthly_reports.teacher_name = '' THEN excluded.teacher_name ELSE monthly_reports.teacher_name END,
        return_by_note = CASE WHEN monthly_reports.return_by_note = '' THEN excluded.return_by_note ELSE monthly_reports.return_by_note END,
        generated_on = excluded.generated_on
    `);

    db.exec('BEGIN');
    try {
      for (const st of students) {
        const metrics = computeStudentMonthMetrics(st.id, year, month);
        const comment = generateTeacherComment(st.first_name, metrics.band, metrics.trend);
        const ageLabel = computeChildAgeLabel(st.dob, year, month);
        const tpl = buildDefaultTemplateFields(
          st.first_name,
          clsMeta?.class_name || 'Early Years',
          monthNameUpper,
          metrics.band
        );

        upsert.run(
          st.id,
          year,
          month,
          metrics.attPct,
          metrics.avgScore,
          metrics.band,
          metrics.hwPct,
          metrics.trend,
          comment,
          today,
          ageLabel,
          tpl.area_numbers,
          tpl.area_language,
          tpl.area_theme_science,
          tpl.area_social_emotional,
          tpl.area_physical_education,
          tpl.area_healthcare,
          tpl.area_arts_craft,
          tpl.area_music,
          tpl.class_target_expectations,
          tpl.end_of_month_performance,
          tpl.extraordinary_achievement,
          clsMeta?.teacher_name || user.name,
          tpl.return_by_note
        );
      }
      db.exec('COMMIT');
      res.json({ ok: true, count: students.length });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.get('/api/reports/:id', requirePermission('reports'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const reportId = Number(req.params.id);
    if (Number.isNaN(reportId)) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    const data = loadReportDetail(reportId);
    if (!data) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    if (!canAccessClass(user, data.report.class_id, 'reports')) {
      res.status(403).json({ error: 'Access denied for this report' });
      return;
    }
    res.json(serializeReportResponse(data));
  });

  app.put('/api/reports/:id', requirePermission('reports'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const reportId = Number(req.params.id);
    if (Number.isNaN(reportId)) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const existing = loadReportDetail(reportId);
    if (!existing) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    if (!canAccessClass(user, existing.report.class_id, 'reports')) {
      res.status(403).json({ error: 'You cannot edit reports outside your assigned class' });
      return;
    }

    const b = req.body || {};
    const cleanText = (val: unknown, maxLen = 4000) =>
      typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

    const childAgeLabel = cleanText(b.child_age_label, 40) || existing.report.child_age_label;
    const areaNumbers = cleanText(b.area_numbers);
    const areaLanguage = cleanText(b.area_language);
    const areaThemeScience = cleanText(b.area_theme_science);
    const areaSocialEmotional = cleanText(b.area_social_emotional);
    const areaPhysicalEducation = cleanText(b.area_physical_education);
    const areaHealthcare = cleanText(b.area_healthcare);
    const areaArtsCraft = cleanText(b.area_arts_craft);
    const areaMusic = cleanText(b.area_music);
    const classTargetExpectations = cleanText(b.class_target_expectations);
    const endOfMonthPerformance = cleanText(b.end_of_month_performance);
    const extraordinaryAchievement = cleanText(b.extraordinary_achievement);
    const teacherComment = cleanText(b.teacher_comment);
    const teacherName = cleanText(b.teacher_name, 120) || user.name;
    const returnByNote = cleanText(b.return_by_note, 300);
    const sharedWithParent = b.shared_with_parent !== undefined ? (b.shared_with_parent ? 1 : 0) : existing.report.shared_with_parent;

    db.prepare(
      `UPDATE monthly_reports
       SET child_age_label = ?,
           area_numbers = ?,
           area_language = ?,
           area_theme_science = ?,
           area_social_emotional = ?,
           area_physical_education = ?,
           area_healthcare = ?,
           area_arts_craft = ?,
           area_music = ?,
           class_target_expectations = ?,
           end_of_month_performance = ?,
           extraordinary_achievement = ?,
           teacher_comment = ?,
           teacher_name = ?,
           return_by_note = ?,
           shared_with_parent = ?,
           generated_on = ?
       WHERE id = ?`
    ).run(
      childAgeLabel,
      areaNumbers,
      areaLanguage,
      areaThemeScience,
      areaSocialEmotional,
      areaPhysicalEducation,
      areaHealthcare,
      areaArtsCraft,
      areaMusic,
      classTargetExpectations,
      endOfMonthPerformance,
      extraordinaryAchievement,
      teacherComment,
      teacherName,
      returnByNote,
      sharedWithParent,
      todayIso(),
      reportId
    );

    const updated = loadReportDetail(reportId)!;
    res.json(serializeReportResponse(updated));
  });

  // =========================================================================
  // 8. FEES, INVOICES, PAYMENTS & RECEIPT PDF (OWNER ONLY)
  // =========================================================================
  function loadReceiptDetail(paymentId: number) {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT p.*, i.id AS inv_id, i.invoice_no, i.issued_on, i.due_on, i.total AS invoice_total,
                s.id AS student_id, s.first_name, s.last_name, s.admission_no, c.name AS class_name,
                t.name AS term_name, t.year AS term_year,
                u.name AS received_by_name,
                (SELECT COALESCE(SUM(p2.amount), 0) FROM payments p2 WHERE p2.invoice_id = i.id AND p2.id <= p.id) AS total_paid_to_date
         FROM payments p
         JOIN invoices i ON i.id = p.invoice_id
         JOIN terms t ON t.id = i.term_id
         JOIN students s ON s.id = p.student_id
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = p.received_by
         WHERE p.id = ?`
      )
      .get(paymentId) as
      | {
          id: number;
          invoice_id: number;
          inv_id: number;
          student_id: number;
          receipt_no: string;
          paid_on: string;
          amount: number;
          method: string;
          reference: string;
          first_name: string;
          last_name: string;
          admission_no: string;
          class_name: string;
          term_name: string;
          term_year: number;
          invoice_no: string;
          issued_on: string;
          due_on: string;
          invoice_total: number;
          total_paid_to_date: number;
          received_by_name: string | null;
        }
      | undefined;

    if (!row) return null;

    const items = db
      .prepare('SELECT id, description, amount FROM invoice_items WHERE invoice_id = ? ORDER BY id')
      .all(row.inv_id) as Array<{ id: number; description: string; amount: number }>;

    const guardian = db
      .prepare('SELECT name, relation, phone FROM guardians WHERE student_id = ? ORDER BY is_primary DESC, id ASC LIMIT 1')
      .get(row.student_id) as { name: string; relation: string; phone: string } | undefined;

    return {
      row,
      items,
      guardian: guardian || null,
      balanceAfterPayment: Math.max(0, row.invoice_total - row.total_paid_to_date),
      amountInWords: numberToWordsTZS(row.amount),
      receivedByName: row.received_by_name || 'School Office',
    };
  }

  async function handleReceiptPdf(req: AuthenticatedRequest, res: Response): Promise<void> {
    const paymentId = Number(req.params.id);
    if (Number.isNaN(paymentId)) {
      res.status(404).send('Receipt not found');
      return;
    }

    const detail = loadReceiptDetail(paymentId);
    if (!detail) {
      res.status(404).send('Receipt not found');
      return;
    }

    const { row } = detail;
    const pdfBuffer = await generateReceiptPdf({
      receiptNo: row.receipt_no,
      schoolName: 'St. Madeleine International',
      paidOn: row.paid_on,
      amount: row.amount,
      method: row.method,
      reference: row.reference,
      studentName: `${row.first_name} ${row.last_name}`,
      admissionNo: row.admission_no,
      className: row.class_name,
      invoiceNo: row.invoice_no,
      invoiceTotal: row.invoice_total,
      totalPaidToDate: row.total_paid_to_date,
      balanceAfterPayment: detail.balanceAfterPayment,
      receivedByName: detail.receivedByName,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="receipt-${row.receipt_no}.pdf"`);
    res.send(pdfBuffer);
  }

  app.get('/fees/receipt/:id.pdf', requirePermission('fees'), (req: AuthenticatedRequest, res: Response, next) => {
    handleReceiptPdf(req, res).catch(next);
  });
  app.get('/api/fees/receipt/:id.pdf', requirePermission('fees'), (req: AuthenticatedRequest, res: Response, next) => {
    handleReceiptPdf(req, res).catch(next);
  });

  app.get('/api/fees/receipt/:id', requirePermission('fees'), (req: Request, res: Response) => {
    const paymentId = Number(req.params.id);
    if (Number.isNaN(paymentId)) {
      res.status(404).json({ error: 'Receipt not found' });
      return;
    }
    const detail = loadReceiptDetail(paymentId);
    if (!detail) {
      res.status(404).json({ error: 'Receipt not found' });
      return;
    }
    const { row, items, guardian, balanceAfterPayment, amountInWords, receivedByName } = detail;
    res.json({
      receipt: {
        id: row.id,
        receipt_no: row.receipt_no,
        paid_on: row.paid_on,
        amount: row.amount,
        amountInWords,
        method: row.method,
        reference: row.reference,
        received_by_name: receivedByName,
        invoice_id: row.invoice_id,
        invoice_no: row.invoice_no,
        issued_on: row.issued_on,
        due_on: row.due_on,
        invoice_total: row.invoice_total,
        total_paid_to_date: row.total_paid_to_date,
        balance_after_payment: balanceAfterPayment,
        student_id: row.student_id,
        student_name: `${row.first_name} ${row.last_name}`,
        admission_no: row.admission_no,
        class_name: row.class_name,
        term_name: row.term_name,
        term_year: row.term_year,
      },
      items,
      guardian,
    });
  });

  app.get('/api/fees', requirePermission('fees'), (req: Request, res: Response) => {
    const db = getDb();
    const activeTerm = getActiveTerm(db);
    if (!activeTerm) {
      res.json({ activeTerm: null, kpis: { billed: 0, collected: 0, outstanding: 0 }, classBars: [], invoices: [], feeItems: [], classes: [] });
      return;
    }

    const classFilter = req.query.class_id ? Number(req.query.class_id) : null;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';

    const invoicesRaw = db
      .prepare(
        `SELECT i.id, i.invoice_no, i.student_id, i.issued_on, i.due_on, i.total,
                s.first_name, s.last_name, s.admission_no, s.class_id, c.name AS class_name,
                COALESCE(SUM(p.amount), 0) AS paid
         FROM invoices i
         JOIN students s ON s.id = i.student_id
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN payments p ON p.invoice_id = i.id
         WHERE i.term_id = ?
         GROUP BY i.id`
      )
      .all(activeTerm.id) as Array<{
      id: number;
      invoice_no: string;
      student_id: number;
      issued_on: string;
      due_on: string;
      total: number;
      first_name: string;
      last_name: string;
      admission_no: string;
      class_id: number;
      class_name: string;
      paid: number;
    }>;

    const invoices = invoicesRaw
      .map((inv) => {
        const balance = Math.max(0, inv.total - inv.paid);
        const payStatus = balance === 0 ? 'paid' : inv.paid > 0 ? 'partial' : 'unpaid';
        return { ...inv, balance, payStatus };
      })
      .sort((a, b) => b.balance - a.balance || a.first_name.localeCompare(b.first_name));

    const billed = invoices.reduce((s, r) => s + r.total, 0);
    const collected = invoices.reduce((s, r) => s + r.paid, 0);
    const outstanding = Math.max(0, billed - collected);

    const classes = db.prepare('SELECT id, name FROM classes ORDER BY id').all() as Array<{ id: number; name: string }>;
    const classBars = classes.map((c) => {
      const clsInvs = invoices.filter((i) => i.class_id === c.id);
      const clsBilled = clsInvs.reduce((s, r) => s + r.total, 0);
      const clsPaid = clsInvs.reduce((s, r) => s + r.paid, 0);
      return {
        classId: c.id,
        className: c.name,
        billed: clsBilled,
        collected: clsPaid,
        outstanding: Math.max(0, clsBilled - clsPaid),
        pct: clsBilled > 0 ? Math.round((clsPaid / clsBilled) * 1000) / 10 : 0,
      };
    });

    const filteredInvoices = invoices.filter((inv) => {
      if (classFilter && inv.class_id !== classFilter) return false;
      if (statusFilter !== 'all' && inv.payStatus !== statusFilter) return false;
      return true;
    });

    const feeItems = db
      .prepare(
        `SELECT fi.*, c.name AS class_name
         FROM fee_items fi
         JOIN classes c ON c.id = fi.class_id
         WHERE fi.term_id = ?
         ORDER BY c.id, fi.optional, fi.id`
      )
      .all(activeTerm.id);

    res.json({
      activeTerm,
      kpis: { billed, collected, outstanding },
      classBars,
      invoices: filteredInvoices,
      feeItems,
      classes,
    });
  });

  app.post('/api/fees/items', requirePermission('fees'), (req: Request, res: Response) => {
    const db = getDb();
    const activeTerm = getActiveTerm(db);
    if (!activeTerm) {
      res.status(400).json({ error: 'No active term' });
      return;
    }
    const classId = Number(req.body?.class_id);
    const name = String(req.body?.name || '').trim();
    const amount = Math.round(Number(req.body?.amount || 0));
    const optional = req.body?.optional ? 1 : 0;
    if (!classId || !name || amount <= 0) {
      res.status(400).json({ error: 'Class, item name, and positive amount are required' });
      return;
    }
    // Note: updating fee structure never mutates already-issued invoice_items snapshots.
    const id = Number(
      db
        .prepare('INSERT INTO fee_items (term_id, class_id, name, amount, optional) VALUES (?, ?, ?, ?, ?)')
        .run(activeTerm.id, classId, name, amount, optional).lastInsertRowid
    );
    res.status(201).json({ id });
  });

  app.get('/api/fees/invoice/:id', requirePermission('fees'), (req: Request, res: Response) => {
    const db = getDb();
    const invoiceId = Number(req.params.id);
    const invoice = db
      .prepare(
        `SELECT i.*, s.first_name, s.last_name, s.admission_no, c.name AS class_name,
                t.name AS term_name, t.year AS term_year,
                g.name AS guardian_name, g.phone AS guardian_phone
         FROM invoices i
         JOIN students s ON s.id = i.student_id
         JOIN classes c ON c.id = s.class_id
         JOIN terms t ON t.id = i.term_id
         LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
         WHERE i.id = ?`
      )
      .get(invoiceId) as (Record<string, unknown> & { id: number; total: number }) | undefined;

    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }

    const items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id').all(invoiceId);
    const payments = db
      .prepare(
        `SELECT p.*, u.name AS received_by_name
         FROM payments p
         LEFT JOIN users u ON u.id = p.received_by
         WHERE p.invoice_id = ?
         ORDER BY p.id DESC`
      )
      .all(invoiceId) as Array<{ amount: number }>;

    const paid = payments.reduce((sum, p) => sum + p.amount, 0);
    const balance = Math.max(0, invoice.total - paid);

    res.json({
      invoice: {
        ...invoice,
        paid,
        balance,
      },
      items,
      payments,
    });
  });

  app.post('/api/fees/invoice/:id/payments', requirePermission('fees'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const invoiceId = Number(req.params.id);
    const amount = Math.round(Number(req.body?.amount || 0));
    const method = String(req.body?.method || 'M-Pesa');
    const reference = String(req.body?.reference || '').trim();
    const paidOn = typeof req.body?.paid_on === 'string' && req.body.paid_on ? req.body.paid_on : todayIso();

    const validMethods = new Set(['M-Pesa', 'Tigo Pesa', 'Airtel Money', 'Cash', 'Bank transfer']);
    if (!validMethods.has(method) || amount <= 0) {
      res.status(400).json({ error: 'Valid payment method and positive amount are required' });
      return;
    }

    const inv = db
      .prepare(
        `SELECT i.id, i.student_id, i.invoice_no, i.total,
                s.first_name, s.last_name,
                g.name AS guardian_name, g.phone AS guardian_phone,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid_so_far
         FROM invoices i
         JOIN students s ON s.id = i.student_id
         LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
         WHERE i.id = ?`
      )
      .get(invoiceId) as
      | {
          id: number;
          student_id: number;
          invoice_no: string;
          total: number;
          first_name: string;
          last_name: string;
          guardian_name: string | null;
          guardian_phone: string | null;
          paid_so_far: number;
        }
      | undefined;

    if (!inv) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }

    const currentBalance = Math.max(0, inv.total - inv.paid_so_far);
    if (currentBalance === 0) {
      res.status(400).json({ error: 'Invoice is already fully paid' });
      return;
    }

    const appliedAmount = Math.min(amount, currentBalance);
    const receiptNo = nextReceiptNo(db, new Date().getFullYear());
    const newBalance = Math.max(0, currentBalance - appliedAmount);

    db.exec('BEGIN');
    try {
      const paymentId = Number(
        db
          .prepare(
            `INSERT INTO payments (invoice_id, student_id, amount, method, reference, paid_on, receipt_no, received_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(invoiceId, inv.student_id, appliedAmount, method, reference, paidOn, receiptNo, user.id)
          .lastInsertRowid
      );

      if (inv.guardian_phone) {
        const gName = inv.guardian_name || 'Parent/Guardian';
        const body = `Dear ${gName}, received ${formatTZS(appliedAmount, true)} via ${method} for ${inv.first_name} ${inv.last_name} (${receiptNo}). Remaining balance: ${formatTZS(newBalance, true)}.`;
        db.prepare(
          `INSERT INTO notifications (student_id, channel, recipient, subject, body, status, trigger, created_at, sent_at, created_by)
           VALUES (?, 'SMS', ?, ?, ?, 'queued', 'Payment', ?, NULL, ?)`
        ).run(
          inv.student_id,
          inv.guardian_phone,
          `Fee receipt ${receiptNo}`,
          body,
          new Date().toISOString(),
          user.id
        );
      }

      db.exec('COMMIT');
      res.status(201).json({
        id: paymentId,
        receipt_no: receiptNo,
        amount: appliedAmount,
        balanceAfter: newBalance,
      });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // =========================================================================
  // 9. NOTIFICATIONS OUTBOX & COMPOSE
  // =========================================================================
  app.get('/api/notifications', requirePermission('notifications'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();

    const rows = db
      .prepare(
        `SELECT n.*, s.first_name, s.last_name, s.class_id, c.name AS class_name
         FROM notifications n
         LEFT JOIN students s ON s.id = n.student_id
         LEFT JOIN classes c ON c.id = s.class_id
         ORDER BY CASE n.status WHEN 'queued' THEN 0 ELSE 1 END, n.id DESC`
      )
      .all() as Array<Record<string, unknown> & { class_id: number | null }>;

    const scoped =
      user.role === 'class_teacher'
        ? rows.filter((r) => r.class_id !== null && user.ownedClassIds.includes(r.class_id))
        : rows;

    const allClasses = db.prepare('SELECT id, name FROM classes ORDER BY id').all() as Array<{ id: number; name: string }>;
    const visibleClasses =
      user.role === 'class_teacher'
        ? allClasses.filter((c) => user.ownedClassIds.includes(c.id))
        : allClasses;

    const students = db
      .prepare(
        `SELECT s.id, s.first_name, s.last_name, s.admission_no, s.class_id, c.name AS class_name,
                g.phone AS guardian_phone, g.name AS guardian_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
         WHERE s.status = 'active'
         ORDER BY c.id, s.first_name`
      )
      .all() as Array<Record<string, unknown> & { class_id: number }>;

    const visibleStudents =
      user.role === 'class_teacher'
        ? students.filter((s) => user.ownedClassIds.includes(s.class_id))
        : students;

    res.json({
      notifications: scoped,
      classes: visibleClasses,
      students: visibleStudents,
    });
  });

  app.post('/api/notifications', requirePermission('notifications'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const targetType = String(req.body?.target_type || 'student'); // 'student' | 'class'
    const targetId = Number(req.body?.target_id);
    const subject = String(req.body?.subject || 'School Notice').trim();
    const body = String(req.body?.body || '').trim();

    if (!targetId || !body) {
      res.status(400).json({ error: 'Recipient and message body are required' });
      return;
    }

    let targets: Array<{ id: number; first_name: string; class_id: number; guardian_phone: string | null }> = [];
    if (targetType === 'class') {
      if (!canAccessClass(user, targetId, 'notifications')) {
        res.status(403).json({ error: 'Access denied for composing to this class' });
        return;
      }
      targets = db
        .prepare(
          `SELECT s.id, s.first_name, s.class_id, g.phone AS guardian_phone
           FROM students s
           LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
           WHERE s.class_id = ? AND s.status = 'active'`
        )
        .all(targetId) as typeof targets;
    } else {
      const st = db
        .prepare(
          `SELECT s.id, s.first_name, s.class_id, g.phone AS guardian_phone
           FROM students s
           LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
           WHERE s.id = ?`
        )
        .get(targetId) as (typeof targets)[number] | undefined;
      if (!st) {
        res.status(404).json({ error: 'Child not found' });
        return;
      }
      if (!canAccessClass(user, st.class_id, 'notifications')) {
        res.status(403).json({ error: 'Access denied for this child' });
        return;
      }
      targets = [st];
    }

    const ins = db.prepare(
      `INSERT INTO notifications (student_id, channel, recipient, subject, body, status, trigger, created_at, sent_at, created_by)
       VALUES (?, 'SMS', ?, ?, ?, 'queued', 'Manual', ?, NULL, ?)`
    );

    const nowIso = new Date().toISOString();
    let queued = 0;
    db.exec('BEGIN');
    try {
      for (const t of targets) {
        if (!t.guardian_phone) continue;
        ins.run(t.id, t.guardian_phone, subject, body, nowIso, user.id);
        queued++;
      }
      db.exec('COMMIT');
      res.status(201).json({ ok: true, queued });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.post('/api/notifications/:id/send', requirePermission('notifications'), async (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const id = Number(req.params.id);
    const notif = db
      .prepare(
        `SELECT n.*, s.class_id
         FROM notifications n
         LEFT JOIN students s ON s.id = n.student_id
         WHERE n.id = ?`
      )
      .get(id) as
      | { id: number; channel: string; recipient: string; subject: string; body: string; status: string; class_id: number | null }
      | undefined;

    if (!notif) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (user.role === 'class_teacher' && (notif.class_id === null || !user.ownedClassIds.includes(notif.class_id))) {
      res.status(403).json({ error: 'Access denied for this message' });
      return;
    }

    const result = await sendNotification(notif);
    const newStatus = result.success ? 'sent' : 'failed';
    db.prepare('UPDATE notifications SET status = ?, sent_at = ? WHERE id = ?').run(
      newStatus,
      result.success ? new Date().toISOString() : null,
      notif.id
    );
    res.json({ ok: result.success, status: newStatus, error: result.error });
  });

  app.post('/api/notifications/send-bulk', requirePermission('notifications'), async (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const queued = db
      .prepare(
        `SELECT n.*, s.class_id
         FROM notifications n
         LEFT JOIN students s ON s.id = n.student_id
         WHERE n.status = 'queued'`
      )
      .all() as Array<{
      id: number;
      channel: string;
      recipient: string;
      subject: string;
      body: string;
      class_id: number | null;
    }>;

    const scoped =
      user.role === 'class_teacher'
        ? queued.filter((n) => n.class_id !== null && user.ownedClassIds.includes(n.class_id))
        : queued;

    let sentCount = 0;
    let failedCount = 0;
    const upd = db.prepare('UPDATE notifications SET status = ?, sent_at = ? WHERE id = ?');
    for (const item of scoped) {
      const result = await sendNotification(item);
      if (result.success) {
        upd.run('sent', new Date().toISOString(), item.id);
        sentCount++;
      } else {
        upd.run('failed', null, item.id);
        failedCount++;
      }
    }
    res.json({ ok: true, sentCount, failedCount });
  });

  // =========================================================================
  // 10. STAFF ACCOUNTS & TEACHER ASSIGNMENTS
  // =========================================================================
  app.get('/api/users', requirePermission('users'), (_req: Request, res: Response) => {
    const db = getDb();
    const users = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.role, u.active, u.created_at,
                (SELECT GROUP_CONCAT(c.name, ', ') FROM classes c WHERE c.teacher_id = u.id) AS assigned_classes
         FROM users u
         ORDER BY u.active DESC, u.id`
      )
      .all() as Array<Record<string, unknown> & { id: number; role: Role }>;

    const parentLinks = db
      .prepare(
        `SELECT ps.user_id, ps.student_id, ps.relation,
                s.admission_no, s.first_name, s.last_name, c.name AS class_name
         FROM parent_students ps
         JOIN students s ON s.id = ps.student_id
         JOIN classes c ON c.id = s.class_id
         WHERE s.status = 'active'
         ORDER BY s.first_name, s.last_name`
      )
      .all() as Array<{
      user_id: number;
      student_id: number;
      relation: string;
      admission_no: string;
      first_name: string;
      last_name: string;
      class_name: string;
    }>;

    const linksByUser = new Map<number, typeof parentLinks>();
    for (const link of parentLinks) {
      const list = linksByUser.get(link.user_id) || [];
      list.push(link);
      linksByUser.set(link.user_id, list);
    }

    const allStudents = db
      .prepare(
        `SELECT s.id, s.admission_no, s.first_name, s.last_name, c.name AS class_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         WHERE s.status = 'active'
         ORDER BY c.id, s.first_name, s.last_name`
      )
      .all();

    const classes = db
      .prepare(
        `SELECT c.id, c.name, c.age_group, c.room, c.teacher_id, u.name AS teacher_name
         FROM classes c LEFT JOIN users u ON u.id = c.teacher_id ORDER BY c.id`
      )
      .all();

    const teachingAssignments = db
      .prepare(
        `SELECT t.id, t.user_id, u.name AS user_name, u.role, t.class_id, c.name AS class_name, t.subject
         FROM teaching t
         JOIN users u ON u.id = t.user_id
         JOIN classes c ON c.id = t.class_id
         ORDER BY u.name, c.id, t.subject`
      )
      .all();

    res.json({
      users: users.map((u) => ({
        ...u,
        roleLabel: ROLE_LABELS[u.role] || u.role,
        linkedStudents: linksByUser.get(u.id) || [],
      })),
      classes,
      allStudents,
      teachingAssignments,
      learningAreas: LEARNING_AREAS,
      roles: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
    });
  });

  app.post('/api/users', requirePermission('users'), (req: Request, res: Response) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const role = String(req.body?.role || '') as Role;
    const password = String(req.body?.password || '');
    const studentIdsRaw = Array.isArray(req.body?.student_ids) ? req.body.student_ids : [];
    const studentIds: number[] = Array.from(
      new Set(studentIdsRaw.map((id: unknown) => Number(id)).filter((id: number) => Number.isInteger(id) && id > 0))
    );

    if (!name || !email || !password || password.length < 6 || !(role in ROLE_PERMISSIONS)) {
      res.status(400).json({ error: 'Name, valid email, role, and password (min 6 chars) are required' });
      return;
    }

    if (role === 'parent' && studentIds.length === 0) {
      res.status(400).json({ error: 'Please select at least one child to link to this parent account' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    if (studentIds.length > 0) {
      const ph = studentIds.map(() => '?').join(',');
      const validCount = (
        db.prepare(`SELECT COUNT(*) AS cnt FROM students WHERE id IN (${ph}) AND status = 'active'`).get(...studentIds) as {
          cnt: number;
        }
      ).cnt;
      if (validCount !== studentIds.length) {
        res.status(400).json({ error: 'One or more selected children were not found' });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    let id = 0;
    db.exec('BEGIN');
    try {
      id = Number(
        db
          .prepare(
            `INSERT INTO users (name, email, phone, role, password_hash, active, created_at)
             VALUES (?, ?, ?, ?, ?, 1, ?)`
          )
          .run(name, email, phone, role, hashPassword(password), nowIso).lastInsertRowid
      );

      if (role === 'parent' && studentIds.length > 0) {
        const insLink = db.prepare(
          `INSERT OR IGNORE INTO parent_students (user_id, student_id, relation, created_at)
           VALUES (?, ?, 'Parent', ?)`
        );
        for (const sid of studentIds) {
          insLink.run(id, sid, nowIso);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.status(201).json({ id });
  });

  app.put('/api/users/:id/children', requirePermission('users'), (req: Request, res: Response) => {
    const db = getDb();
    const targetId = Number(req.params.id);
    const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(targetId) as
      | { id: number; role: Role }
      | undefined;

    if (!target) {
      res.status(404).json({ error: 'User account not found' });
      return;
    }
    if (target.role !== 'parent') {
      res.status(400).json({ error: 'Child links can only be managed on Parent accounts' });
      return;
    }

    const studentIdsRaw = Array.isArray(req.body?.student_ids) ? req.body.student_ids : [];
    const studentIds: number[] = Array.from(
      new Set(studentIdsRaw.map((id: unknown) => Number(id)).filter((id: number) => Number.isInteger(id) && id > 0))
    );

    if (studentIds.length > 0) {
      const ph = studentIds.map(() => '?').join(',');
      const validCount = (
        db.prepare(`SELECT COUNT(*) AS cnt FROM students WHERE id IN (${ph}) AND status = 'active'`).get(...studentIds) as {
          cnt: number;
        }
      ).cnt;
      if (validCount !== studentIds.length) {
        res.status(400).json({ error: 'One or more selected children do not exist' });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM parent_students WHERE user_id = ?').run(targetId);
      const ins = db.prepare(
        `INSERT INTO parent_students (user_id, student_id, relation, created_at)
         VALUES (?, ?, 'Parent', ?)`
      );
      for (const sid of studentIds) {
        ins.run(targetId, sid, nowIso);
      }
      db.exec('COMMIT');
      res.json({ ok: true, count: studentIds.length });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.patch('/api/users/:id', requirePermission('users'), (req: AuthenticatedRequest, res: Response) => {
    const currentUser = req.currentUser!;
    const db = getDb();
    const targetId = Number(req.params.id);
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : undefined;

    if (active === 0 && targetId === currentUser.id) {
      res.status(400).json({ error: 'You cannot deactivate your own active account' });
      return;
    }

    const existing = db.prepare('SELECT id, role FROM users WHERE id = ?').get(targetId);
    if (!existing) {
      res.status(404).json({ error: 'Staff account not found' });
      return;
    }

    if (active !== undefined) {
      db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active, targetId);
      if (active === 0) {
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
      }
    }

    res.json({ ok: true });
  });

  app.patch('/api/classes/:id/teacher', requirePermission('users'), (req: Request, res: Response) => {
    const db = getDb();
    const classId = Number(req.params.id);
    const teacherId = req.body?.teacher_id ? Number(req.body.teacher_id) : null;
    const cls = db.prepare('SELECT id FROM classes WHERE id = ?').get(classId);
    if (!cls) {
      res.status(404).json({ error: 'Class not found' });
      return;
    }
    db.prepare('UPDATE classes SET teacher_id = ? WHERE id = ?').run(teacherId, classId);
    res.json({ ok: true });
  });

  app.post('/api/users/teaching', requirePermission('users'), (req: Request, res: Response) => {
    const db = getDb();
    const userId = Number(req.body?.user_id);
    const classId = Number(req.body?.class_id);
    const subject = String(req.body?.subject || '');

    if (!userId || !classId || !LEARNING_AREAS.includes(subject as (typeof LEARNING_AREAS)[number])) {
      res.status(400).json({ error: 'Valid staff member, class, and learning area are required' });
      return;
    }

    db.prepare(
      `INSERT OR IGNORE INTO teaching (user_id, class_id, subject) VALUES (?, ?, ?)`
    ).run(userId, classId, subject);

    res.status(201).json({ ok: true });
  });

  app.delete('/api/users/teaching/:id', requirePermission('users'), (req: Request, res: Response) => {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('DELETE FROM teaching WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // =========================================================================
  // 11. TRANSPORT
  // =========================================================================
  app.get('/api/transport', requirePermission('transport'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : todayIso();

    const allRoutes = db
      .prepare(
        `SELECT r.*, u.name AS driver_name, u.phone AS driver_phone
         FROM transport_routes r
         LEFT JOIN users u ON u.id = r.driver_id
         ORDER BY r.id`
      )
      .all() as Array<Record<string, unknown> & { id: number; driver_id: number | null }>;

    const visibleRoutes =
      user.role === 'driver'
        ? allRoutes.filter((r) => r.driver_id === user.id)
        : allRoutes;

    const requestedRouteId = req.query.route_id ? Number(req.query.route_id) : visibleRoutes[0]?.id;

    if (
      user.role === 'driver' &&
      requestedRouteId &&
      !user.ownedRouteIds.includes(requestedRouteId)
    ) {
      res.status(403).json({ error: 'Drivers can only view their own assigned route manifest' });
      return;
    }

    const manifest = requestedRouteId
      ? db
          .prepare(
            `SELECT s.id AS student_id, s.admission_no, s.first_name, s.last_name,
                    c.name AS class_name, g.name AS guardian_name, g.phone AS guardian_phone,
                    (SELECT at_time FROM transport_logs tl WHERE tl.route_id = rs.route_id AND tl.student_id = s.id AND tl.date = ? AND tl.direction = 'pickup') AS pickup_time,
                    (SELECT at_time FROM transport_logs tl WHERE tl.route_id = rs.route_id AND tl.student_id = s.id AND tl.date = ? AND tl.direction = 'dropoff') AS dropoff_time
             FROM route_students rs
             JOIN students s ON s.id = rs.student_id
             JOIN classes c ON c.id = s.class_id
             LEFT JOIN guardians g ON g.student_id = s.id AND g.is_primary = 1
             WHERE rs.route_id = ? AND s.status = 'active'
             ORDER BY c.id, s.first_name`
          )
          .all(date, date, requestedRouteId)
      : [];

    const allStudents =
      user.role === 'owner' || user.role === 'admin'
        ? db
            .prepare(
              `SELECT s.id, s.first_name, s.last_name, s.admission_no, c.name AS class_name
               FROM students s JOIN classes c ON c.id = s.class_id
               WHERE s.status = 'active' ORDER BY c.id, s.first_name`
            )
            .all()
        : [];

    res.json({
      date,
      routes: visibleRoutes,
      selectedRouteId: requestedRouteId || null,
      manifest,
      allStudents,
    });
  });

  app.post('/api/transport/logs', requirePermission('transport'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const routeId = Number(req.body?.route_id);
    const studentId = Number(req.body?.student_id);
    const date = typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      ? req.body.date
      : todayIso();
    const direction = String(req.body?.direction || '');

    if (!routeId || !studentId || !['pickup', 'dropoff'].includes(direction)) {
      res.status(400).json({ error: 'Valid route_id, student_id, and direction (pickup/dropoff) are required' });
      return;
    }

    if (user.role === 'driver' && !user.ownedRouteIds.includes(routeId)) {
      res.status(403).json({ error: 'You cannot log boarding for another driver’s route' });
      return;
    }

    const assigned = db
      .prepare('SELECT id FROM route_students WHERE route_id = ? AND student_id = ?')
      .get(routeId, studentId);
    if (!assigned) {
      res.status(400).json({ error: 'Child is not assigned to this transport route' });
      return;
    }

    const atTime = nowTimeHm();
    // Second tap on same direction replaces first timestamp
    db.prepare(
      `INSERT INTO transport_logs (route_id, student_id, date, direction, at_time, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(route_id, student_id, date, direction) DO UPDATE SET
         at_time = excluded.at_time,
         recorded_by = excluded.recorded_by`
    ).run(routeId, studentId, date, direction, atTime, user.id);

    res.json({ ok: true, at_time: atTime });
  });

  app.post('/api/transport/assign', requirePermission('users'), (req: Request, res: Response) => {
    const db = getDb();
    const routeId = Number(req.body?.route_id);
    const studentId = Number(req.body?.student_id);
    const action = String(req.body?.action || 'add');
    if (!routeId || !studentId) {
      res.status(400).json({ error: 'route_id and student_id are required' });
      return;
    }
    if (action === 'remove') {
      db.prepare('DELETE FROM route_students WHERE route_id = ? AND student_id = ?').run(routeId, studentId);
    } else {
      db.prepare('INSERT OR IGNORE INTO route_students (route_id, student_id) VALUES (?, ?)').run(routeId, studentId);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // 12. AUTHENTICATED PARENT GALLERY & TEACHER HUB
  // =========================================================================
  const HUB_EVENTS_BASE: Array<{
    key: string;
    dateTime: string;
    title: string;
    description: string;
    baseCount: number;
  }> = [
    {
      key: 'picnic',
      dateTime: 'Sat, Dec 12 · 9:30 AM',
      title: 'Autumn Family Picnic',
      description:
        'Courtyard lawn gathering with acoustic guitar, leaf printing, and warm pastries for parents and little ones.',
      baseCount: 24,
    },
    {
      key: 'story',
      dateTime: 'Wed, Dec 16 · 10:00 AM',
      title: 'Bilingual Story Morning',
      description:
        'Parents are invited to read favorite picture books aloud in the Pre-K Discovery Library.',
      baseCount: 11,
    },
    {
      key: 'showcase',
      dateTime: 'Fri, Dec 18 · 9:00 AM',
      title: 'Winter Atelier Showcase',
      description:
        'Walk through our gallery of student clay sculptures, watercolor journals, and holiday songs.',
      baseCount: 32,
    },
  ];

  function hasHubAccess(user: AuthUser): boolean {
    return user.permissions.includes('parent_hub') || user.permissions.includes('teacher_hub');
  }

  function sanitizeHubImageUrl(raw: unknown): { ok: boolean; value: string | null; error?: string } {
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { ok: true, value: null };
    }
    const str = String(raw).trim();
    if ((str.startsWith('/src/assets/images/') || str.startsWith('/assets/')) && !str.includes('..')) {
      return { ok: true, value: str };
    }
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(str)) {
      if (str.length > 2_800_000) {
        return { ok: false, value: null, error: 'Image is too large (max ~2 MB)' };
      }
      return { ok: true, value: str };
    }
    return { ok: false, value: null, error: 'Unsupported photo format. Choose a campus photo or PNG/JPG/WebP image.' };
  }

  app.get('/api/hub/gallery', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    if (!hasHubAccess(user)) {
      res.status(403).json({ error: 'Hub access is restricted to parents and educators' });
      return;
    }

    const db = getDb();
    const postsRaw = db
      .prepare(
        `SELECT p.id, p.author_id, p.author_name, p.studio, p.category, p.title, p.body,
                p.image_url, p.audience, p.created_at,
                (SELECT COUNT(*) FROM hub_post_likes l WHERE l.post_id = p.id) AS like_count,
                EXISTS(SELECT 1 FROM hub_post_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked_by_me
         FROM hub_posts p
         ORDER BY p.created_at DESC, p.id DESC`
      )
      .all(user.id) as Array<{
      id: number;
      author_id: number | null;
      author_name: string;
      studio: string;
      category: string;
      title: string;
      body: string;
      image_url: string | null;
      audience: string;
      created_at: string;
      like_count: number;
      liked_by_me: number;
    }>;

    const commentsAll = db
      .prepare(
        `SELECT id, post_id, user_id, author_name, author_role, body, created_at
         FROM hub_post_comments
         ORDER BY id ASC`
      )
      .all() as Array<{
      id: number;
      post_id: number;
      user_id: number | null;
      author_name: string;
      author_role: string;
      body: string;
      created_at: string;
    }>;

    const commentsByPost = new Map<number, typeof commentsAll>();
    for (const c of commentsAll) {
      const list = commentsByPost.get(c.post_id) || [];
      list.push(c);
      commentsByPost.set(c.post_id, list);
    }

    const posts = postsRaw.map((p) => ({
      ...p,
      liked_by_me: Boolean(p.liked_by_me),
      comments: commentsByPost.get(p.id) || [],
    }));

    const rsvpCounts = db
      .prepare('SELECT event_key, COUNT(*) AS cnt FROM hub_event_rsvps GROUP BY event_key')
      .all() as Array<{ event_key: string; cnt: number }>;
    const rsvpCountMap = new Map(rsvpCounts.map((r) => [r.event_key, r.cnt]));
    const myRsvps = new Set(
      (
        db
          .prepare('SELECT event_key FROM hub_event_rsvps WHERE user_id = ?')
          .all(user.id) as Array<{ event_key: string }>
      ).map((r) => r.event_key)
    );

    const events = HUB_EVENTS_BASE.map((ev) => ({
      ...ev,
      count: ev.baseCount + (rsvpCountMap.get(ev.key) || 0),
      going: myRsvps.has(ev.key),
    }));

    const myNotes = db
      .prepare(
        `SELECT n.id, n.child_and_studio, n.tag, n.message, n.acknowledged, n.created_at,
                u.name AS acknowledged_by_name
         FROM hub_parent_notes n
         LEFT JOIN users u ON u.id = n.acknowledged_by
         WHERE n.user_id = ?
         ORDER BY n.id DESC`
      )
      .all(user.id);

    const linkedChildren = db
      .prepare(
        `SELECT s.id, s.first_name, s.last_name, s.admission_no,
                c.name AS class_name, c.age_group, c.room, u.name AS teacher_name
         FROM parent_students ps
         JOIN students s ON s.id = ps.student_id AND s.status = 'active'
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = c.teacher_id
         WHERE ps.user_id = ?
         ORDER BY s.first_name, s.last_name`
      )
      .all(user.id);

    res.json({
      posts,
      events,
      myNotes,
      linkedChildren,
    });
  });

  app.post('/api/hub/posts/:id/like', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    if (!hasHubAccess(user)) {
      res.status(403).json({ error: 'Hub access required' });
      return;
    }
    const db = getDb();
    const postId = Number(req.params.id);
    const post = db.prepare('SELECT id FROM hub_posts WHERE id = ?').get(postId);
    if (!post) {
      res.status(404).json({ error: 'Photo moment not found' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM hub_post_likes WHERE post_id = ? AND user_id = ?')
      .get(postId, user.id);

    let liked = false;
    if (existing) {
      db.prepare('DELETE FROM hub_post_likes WHERE post_id = ? AND user_id = ?').run(postId, user.id);
      liked = false;
    } else {
      db.prepare('INSERT INTO hub_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(
        postId,
        user.id,
        new Date().toISOString()
      );
      liked = true;
    }

    const row = db
      .prepare('SELECT COUNT(*) AS cnt FROM hub_post_likes WHERE post_id = ?')
      .get(postId) as { cnt: number };

    res.json({ liked, like_count: row.cnt });
  });

  app.post('/api/hub/posts/:id/comments', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    if (!hasHubAccess(user)) {
      res.status(403).json({ error: 'Hub access required' });
      return;
    }
    const db = getDb();
    const postId = Number(req.params.id);
    const post = db.prepare('SELECT id FROM hub_posts WHERE id = ?').get(postId);
    if (!post) {
      res.status(404).json({ error: 'Photo moment not found' });
      return;
    }

    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (!body || body.length > 500) {
      res.status(400).json({ error: 'Comment must be between 1 and 500 characters' });
      return;
    }

    const createdAt = new Date().toISOString();
    const roleLabel = ROLE_LABELS[user.role] || user.role;
    const id = Number(
      db
        .prepare(
          `INSERT INTO hub_post_comments (post_id, user_id, author_name, author_role, body, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(postId, user.id, user.name, roleLabel, body, createdAt).lastInsertRowid
    );

    res.status(201).json({
      comment: {
        id,
        post_id: postId,
        user_id: user.id,
        author_name: user.name,
        author_role: roleLabel,
        body,
        created_at: createdAt,
      },
    });
  });

  app.post('/api/hub/events/:eventKey/rsvp', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    if (!hasHubAccess(user)) {
      res.status(403).json({ error: 'Hub access required' });
      return;
    }
    const eventKey = String(req.params.eventKey || '');
    const ev = HUB_EVENTS_BASE.find((e) => e.key === eventKey);
    if (!ev) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT id FROM hub_event_rsvps WHERE event_key = ? AND user_id = ?')
      .get(eventKey, user.id);

    let going = false;
    if (existing) {
      db.prepare('DELETE FROM hub_event_rsvps WHERE event_key = ? AND user_id = ?').run(eventKey, user.id);
      going = false;
    } else {
      db.prepare('INSERT INTO hub_event_rsvps (event_key, user_id, created_at) VALUES (?, ?, ?)').run(
        eventKey,
        user.id,
        new Date().toISOString()
      );
      going = true;
    }

    const dbRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM hub_event_rsvps WHERE event_key = ?')
      .get(eventKey) as { cnt: number };

    res.json({ going, count: ev.baseCount + dbRow.cnt });
  });

  app.post('/api/hub/notes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    if (!hasHubAccess(user)) {
      res.status(403).json({ error: 'Hub access required' });
      return;
    }

    const childAndStudio =
      typeof req.body?.child_and_studio === 'string' ? req.body.child_and_studio.trim() : '';
    const tag = typeof req.body?.tag === 'string' ? req.body.tag.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!childAndStudio || childAndStudio.length > 120 || !tag || tag.length > 40 || !message || message.length > 600) {
      res.status(400).json({ error: 'Child/studio, category tag, and note (up to 600 chars) are required' });
      return;
    }

    const db = getDb();
    const createdAt = new Date().toISOString();
    const id = Number(
      db
        .prepare(
          `INSERT INTO hub_parent_notes (user_id, parent_name, child_and_studio, tag, message, acknowledged, created_at)
           VALUES (?, ?, ?, ?, ?, 0, ?)`
        )
        .run(user.id, user.name, childAndStudio, tag, message, createdAt).lastInsertRowid
    );

    res.status(201).json({
      note: {
        id,
        child_and_studio: childAndStudio,
        tag,
        message,
        acknowledged: 0,
        created_at: createdAt,
        acknowledged_by_name: null,
      },
    });
  });

  app.get('/api/hub/teacher', requirePermission('teacher_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();

    const incomingNotes = db
      .prepare(
        `SELECT n.id, n.user_id, n.parent_name, n.child_and_studio, n.tag, n.message,
                n.acknowledged, n.acknowledged_by, n.created_at,
                u.name AS acknowledged_by_name
         FROM hub_parent_notes n
         LEFT JOIN users u ON u.id = n.acknowledged_by
         ORDER BY n.acknowledged ASC, n.id DESC`
      )
      .all();

    const today = todayIso();
    const latestAttRow = db.prepare('SELECT MAX(date) AS max_date FROM attendance').get() as { max_date: string | null };
    const attDate =
      (db.prepare('SELECT COUNT(*) AS cnt FROM attendance WHERE date = ?').get(today) as { cnt: number }).cnt > 0
        ? today
        : latestAttRow.max_date || today;

    const scope = getAccessibleClassIds(user, 'attendance');
    const allClasses = db.prepare('SELECT id, name, age_group, room FROM classes ORDER BY id').all() as Array<{
      id: number;
      name: string;
      age_group: string;
      room: string;
    }>;
    const scopedClasses = scope === 'ALL' ? allClasses : allClasses.filter((c) => scope.includes(c.id));
    const scopedIds = scopedClasses.map((c) => c.id);

    let totalRoll = 0;
    let presentCount = 0;
    if (scopedIds.length > 0) {
      const ph = scopedIds.map(() => '?').join(',');
      totalRoll = (
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM students WHERE status = 'active' AND class_id IN (${ph})`)
          .get(...scopedIds) as { cnt: number }
      ).cnt;
      presentCount = (
        db
          .prepare(
            `SELECT SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS ok
             FROM attendance WHERE date = ? AND class_id IN (${ph})`
          )
          .get(attDate, ...scopedIds) as { ok: number | null }
      ).ok || 0;
    }

    let checklist = db
      .prepare('SELECT id, label, done, created_at FROM hub_teacher_checklist WHERE user_id = ? ORDER BY id ASC')
      .all(user.id) as Array<{ id: number; label: string; done: number; created_at: string }>;

    if (checklist.length === 0) {
      const nowIso = new Date().toISOString();
      const ins = db.prepare(
        'INSERT INTO hub_teacher_checklist (user_id, label, done, created_at) VALUES (?, ?, ?, ?)'
      );
      ins.run(user.id, 'Publish morning classroom photo moment', 1, nowIso);
      ins.run(user.id, 'Verify allergy & family lunch placemats', 0, nowIso);
      ins.run(user.id, 'Acknowledge incoming parent pickup notes', 0, nowIso);
      checklist = db
        .prepare('SELECT id, label, done, created_at FROM hub_teacher_checklist WHERE user_id = ? ORDER BY id ASC')
        .all(user.id) as Array<{ id: number; label: string; done: number; created_at: string }>;
    }

    res.json({
      incomingNotes,
      attendanceSnapshot: {
        date: attDate,
        totalRoll,
        presentCount,
        classes: scopedClasses,
      },
      checklist,
    });
  });

  app.post('/api/hub/posts', requirePermission('teacher_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();

    const studio = typeof req.body?.studio === 'string' ? req.body.studio.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const audience = typeof req.body?.audience === 'string' ? req.body.audience.trim() : 'All Parents';

    if (!studio || studio.length > 60 || !category || category.length > 60 || !title || title.length > 120 || !body || body.length > 1000) {
      res.status(400).json({ error: 'Studio, category, title, and classroom story are required' });
      return;
    }

    const imgCheck = sanitizeHubImageUrl(req.body?.image_url);
    if (!imgCheck.ok) {
      res.status(400).json({ error: imgCheck.error });
      return;
    }

    const createdAt = new Date().toISOString();
    const id = Number(
      db
        .prepare(
          `INSERT INTO hub_posts (author_id, author_name, studio, category, title, body, image_url, audience, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(user.id, user.name, studio, category, title, body, imgCheck.value, audience || 'All Parents', createdAt)
        .lastInsertRowid
    );

    res.status(201).json({ id });
  });

  app.delete('/api/hub/posts/:id', requirePermission('teacher_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const postId = Number(req.params.id);
    const post = db
      .prepare('SELECT id, author_id FROM hub_posts WHERE id = ?')
      .get(postId) as { id: number; author_id: number | null } | undefined;

    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    if (user.role !== 'owner' && user.role !== 'admin' && post.author_id !== user.id) {
      res.status(403).json({ error: 'You can only remove your own classroom moments' });
      return;
    }

    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM hub_post_comments WHERE post_id = ?').run(postId);
      db.prepare('DELETE FROM hub_post_likes WHERE post_id = ?').run(postId);
      db.prepare('DELETE FROM hub_posts WHERE id = ?').run(postId);
      db.exec('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.post('/api/hub/notes/:id/ack', requirePermission('teacher_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const noteId = Number(req.params.id);
    const note = db.prepare('SELECT id FROM hub_parent_notes WHERE id = ?').get(noteId);
    if (!note) {
      res.status(404).json({ error: 'Parent note not found' });
      return;
    }
    db.prepare('UPDATE hub_parent_notes SET acknowledged = 1, acknowledged_by = ? WHERE id = ?').run(user.id, noteId);
    res.json({ ok: true, acknowledged_by_name: user.name });
  });

  app.post('/api/hub/checklist', requirePermission('teacher_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    if (!label || label.length > 160) {
      res.status(400).json({ error: 'Checklist task (1–160 characters) is required' });
      return;
    }
    const db = getDb();
    const createdAt = new Date().toISOString();
    const id = Number(
      db
        .prepare('INSERT INTO hub_teacher_checklist (user_id, label, done, created_at) VALUES (?, ?, 0, ?)')
        .run(user.id, label, createdAt).lastInsertRowid
    );
    res.status(201).json({ item: { id, label, done: 0, created_at: createdAt } });
  });

  app.patch('/api/hub/checklist/:id', requirePermission('teacher_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const itemId = Number(req.params.id);
    const item = db
      .prepare('SELECT id, done FROM hub_teacher_checklist WHERE id = ? AND user_id = ?')
      .get(itemId, user.id) as { id: number; done: number } | undefined;

    if (!item) {
      res.status(404).json({ error: 'Checklist item not found' });
      return;
    }
    const nextDone = req.body?.done !== undefined ? (req.body.done ? 1 : 0) : item.done ? 0 : 1;
    db.prepare('UPDATE hub_teacher_checklist SET done = ? WHERE id = ? AND user_id = ?').run(nextDone, itemId, user.id);
    res.json({ ok: true, done: nextDone });
  });

  // =========================================================================
  // 13. PRIVATE PARENT PORTAL (STRICTLY SCOPED TO REGISTERED PARENT'S CHILDREN)
  // =========================================================================
  app.get('/api/parent/children', requirePermission('parent_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const today = todayIso();

    const linkedRows = db
      .prepare(
        `SELECT s.id, s.admission_no, s.first_name, s.last_name, s.dob, s.gender,
                s.class_id, s.enrolled_on, s.notes, ps.relation,
                c.name AS class_name, c.age_group, c.room,
                u.name AS teacher_name, u.phone AS teacher_phone
         FROM parent_students ps
         JOIN students s ON s.id = ps.student_id
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = c.teacher_id
         WHERE ps.user_id = ? AND s.status = 'active'
         ORDER BY c.id, s.first_name, s.last_name`
      )
      .all(user.id) as Array<{
      id: number;
      admission_no: string;
      first_name: string;
      last_name: string;
      dob: string;
      gender: string;
      class_id: number;
      enrolled_on: string;
      notes: string;
      relation: string;
      class_name: string;
      age_group: string;
      room: string;
      teacher_name: string | null;
      teacher_phone: string | null;
    }>;

    const children = linkedRows.map((st) => {
      // Attendance summary + recent days
      const attSummary = db
        .prepare(
          `SELECT
             COUNT(*) AS total_marked,
             SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_cnt,
             SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_cnt,
             SUM(CASE WHEN status = 'sick' THEN 1 ELSE 0 END) AS sick_cnt,
             SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_cnt
           FROM attendance WHERE student_id = ?`
        )
        .get(st.id) as {
        total_marked: number;
        present_cnt: number | null;
        late_cnt: number | null;
        sick_cnt: number | null;
        absent_cnt: number | null;
      };
      const presentLike = (attSummary.present_cnt || 0) + (attSummary.late_cnt || 0);
      const attendancePct =
        attSummary.total_marked > 0
          ? Math.round((presentLike / attSummary.total_marked) * 1000) / 10
          : null;

      const recentAttendance = db
        .prepare('SELECT date, status, note FROM attendance WHERE student_id = ? ORDER BY date DESC LIMIT 30')
        .all(st.id);

      // Assessments per learning area + individual scores
      const areaRows = db
        .prepare(
          `SELECT a.subject, COUNT(sc.id) AS cnt, AVG(sc.score / a.max_score * 100.0) AS avg_pct
           FROM scores sc
           JOIN assessments a ON a.id = sc.assessment_id
           WHERE sc.student_id = ?
           GROUP BY a.subject`
        )
        .all(st.id) as Array<{ subject: string; cnt: number; avg_pct: number }>;

      const areaMap = new Map(areaRows.map((r) => [r.subject, r]));
      const learningAreas = LEARNING_AREAS.map((area) => {
        const r = areaMap.get(area);
        const avg = r ? Math.round(r.avg_pct * 10) / 10 : null;
        const band = avg !== null ? getBand(avg) : null;
        return {
          subject: area,
          count: r ? r.cnt : 0,
          avgPct: avg,
          bandCode: band?.code ?? null,
          bandLabel: band?.label ?? null,
        };
      });

      const overallRow = db
        .prepare(
          `SELECT AVG(sc.score / a.max_score * 100.0) AS avg_pct
           FROM scores sc JOIN assessments a ON a.id = sc.assessment_id
           WHERE sc.student_id = ?`
        )
        .get(st.id) as { avg_pct: number | null };
      const overallAvg = overallRow.avg_pct !== null ? Math.round(overallRow.avg_pct * 10) / 10 : null;

      const recentScoresRaw = db
        .prepare(
          `SELECT a.id AS assessment_id, a.name, a.subject, a.max_score, a.assessed_on,
                  sc.score, sc.comment
           FROM scores sc
           JOIN assessments a ON a.id = sc.assessment_id
           WHERE sc.student_id = ?
           ORDER BY a.assessed_on DESC, a.id DESC`
        )
        .all(st.id) as Array<{
        assessment_id: number;
        name: string;
        subject: string;
        max_score: number;
        assessed_on: string;
        score: number;
        comment: string;
      }>;

      const recentScores = recentScoresRaw.map((row) => {
        const pct = row.max_score > 0 ? Math.round((row.score / row.max_score) * 1000) / 10 : 0;
        return {
          ...row,
          pct,
          band: getBand(pct),
        };
      });

      // Homework for this child
      const homeworkList = db
        .prepare(
          `SELECT h.id, h.subject, h.title, h.instructions, h.assigned_on, h.due_on,
                  u.name AS teacher_name,
                  COALESCE(hs.status, 'pending') AS status,
                  COALESCE(hs.note, '') AS note
           FROM homework h
           LEFT JOIN homework_status hs ON hs.homework_id = h.id AND hs.student_id = ?
           LEFT JOIN users u ON u.id = h.teacher_id
           WHERE h.class_id = ?
           ORDER BY h.due_on DESC, h.id DESC`
        )
        .all(st.id, st.class_id) as Array<{
        id: number;
        subject: string;
        title: string;
        instructions: string;
        assigned_on: string;
        due_on: string;
        teacher_name: string | null;
        status: string;
        note: string;
      }>;

      const hwDueList = homeworkList.filter((hw) => hw.due_on <= today);
      const hwDoneCount = hwDueList.filter((hw) => hw.status === 'done').length;

      // Monthly Reports shared by teacher for this child
      const reportsRaw = db
        .prepare(
          `SELECT mr.*
           FROM monthly_reports mr
           WHERE mr.student_id = ? AND mr.shared_with_parent = 1
           ORDER BY mr.year DESC, mr.month DESC`
        )
        .all(st.id) as Array<LoadedReportRow>;

      const reports = reportsRaw.map((r) => {
        const mLabel = monthName(r.year, r.month);
        return {
          ...r,
          child_age_label: r.child_age_label || computeChildAgeLabel(st.dob, r.year, r.month),
          teacher_name: r.teacher_name || st.teacher_name || 'Class Teacher',
          monthLabel: mLabel,
          monthUpper: mLabel.toUpperCase(),
          bandInfo: getBand(r.avg_score),
        };
      });

      return {
        student: st,
        attendance: {
          attendancePct,
          totalMarkedDays: attSummary.total_marked,
          presentCount: attSummary.present_cnt || 0,
          lateCount: attSummary.late_cnt || 0,
          sickCount: attSummary.sick_cnt || 0,
          absentCount: attSummary.absent_cnt || 0,
          recentAttendance,
        },
        assessments: {
          overallAvg,
          overallBand: overallAvg !== null ? getBand(overallAvg) : null,
          learningAreas,
          recentScores,
        },
        homework: {
          totalDue: hwDueList.length,
          doneCount: hwDoneCount,
          items: homeworkList,
        },
        reports,
      };
    });

    res.json({
      childCount: children.length,
      children,
    });
  });

  app.get('/api/parent/reports/:id.pdf', requirePermission('parent_hub'), (req: AuthenticatedRequest, res: Response, next) => {
    const user = req.currentUser!;
    const db = getDb();
    const reportId = Number(req.params.id);
    if (Number.isNaN(reportId)) {
      res.status(404).send('Report not found');
      return;
    }

    const data = loadReportDetail(reportId);
    if (!data) {
      res.status(404).send('Report not found');
      return;
    }

    const ownsChild = db
      .prepare('SELECT 1 FROM parent_students WHERE user_id = ? AND student_id = ?')
      .get(user.id, data.report.student_id);
    if (!ownsChild) {
      res.status(403).json({ error: 'Access denied: you can only download reports for your own registered children' });
      return;
    }
    if (data.report.shared_with_parent !== 1) {
      res.status(403).json({ error: 'This monthly report has not been shared by the teacher yet' });
      return;
    }

    generateReportCardPdf(buildReportPdfPayload(data))
      .then((pdfBuffer) => {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `inline; filename="report-${data.report.admission_no}-${data.report.year}-${String(data.report.month).padStart(2, '0')}.pdf"`
        );
        res.send(pdfBuffer);
      })
      .catch(next);
  });

  app.get('/api/parent/reports/:id', requirePermission('parent_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const reportId = Number(req.params.id);
    if (Number.isNaN(reportId)) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const data = loadReportDetail(reportId);
    if (!data) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const ownsChild = db
      .prepare('SELECT 1 FROM parent_students WHERE user_id = ? AND student_id = ?')
      .get(user.id, data.report.student_id);
    if (!ownsChild) {
      res.status(403).json({ error: 'Access denied: you can only view monthly reports for your own registered children' });
      return;
    }
    if (data.report.shared_with_parent !== 1) {
      res.status(403).json({ error: 'This monthly report has not been shared by the teacher yet' });
      return;
    }

    res.json(serializeReportResponse(data));
  });

  app.post('/api/parent/reports/:id/feedback', requirePermission('parent_hub'), (req: AuthenticatedRequest, res: Response) => {
    const user = req.currentUser!;
    const db = getDb();
    const reportId = Number(req.params.id);
    if (Number.isNaN(reportId)) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const data = loadReportDetail(reportId);
    if (!data) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const ownsChild = db
      .prepare('SELECT 1 FROM parent_students WHERE user_id = ? AND student_id = ?')
      .get(user.id, data.report.student_id);
    if (!ownsChild) {
      res.status(403).json({ error: 'Access denied: you can only submit feedback for your own registered children' });
      return;
    }
    if (data.report.shared_with_parent !== 1) {
      res.status(403).json({ error: 'This monthly report has not been shared by the teacher yet' });
      return;
    }

    const b = req.body || {};
    const clean = (v: unknown, maxLen = 2000) => (typeof v === 'string' ? v.trim().slice(0, maxLen) : '');
    const parentGuardianName = clean(b.parent_guardian_name, 120) || user.name;
    const parentFeedback = clean(b.parent_feedback, 2000);
    const parentConcerns = clean(b.parent_concerns, 2000);
    const parentGoal1 = clean(b.parent_goal_1, 400);
    const parentGoal2 = clean(b.parent_goal_2, 400);
    const parentGoal3 = clean(b.parent_goal_3, 400);
    const parentSignature = clean(b.parent_signature, 120) || parentGuardianName;
    const parentFeedbackDate = clean(b.parent_feedback_date, 40) || todayIso();

    if (!parentFeedback) {
      res.status(400).json({ error: 'Please write your parent feedback based on the progress report before submitting.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE monthly_reports
       SET parent_guardian_name = ?,
           parent_feedback = ?,
           parent_concerns = ?,
           parent_goal_1 = ?,
           parent_goal_2 = ?,
           parent_goal_3 = ?,
           parent_signature = ?,
           parent_feedback_date = ?,
           parent_feedback_by = ?,
           parent_feedback_submitted_at = ?
       WHERE id = ?`
    ).run(
      parentGuardianName,
      parentFeedback,
      parentConcerns,
      parentGoal1,
      parentGoal2,
      parentGoal3,
      parentSignature,
      parentFeedbackDate,
      user.id,
      nowIso,
      reportId
    );

    const updated = loadReportDetail(reportId)!;
    res.json({ ok: true, ...serializeReportResponse(updated) });
  });
}

function renderForbiddenHtml(message: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>403 Access Restricted · St. Madeleine International</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #FAF8F6; color: #1F1819; margin: 0; padding: 48px 16px; }
      .card { max-width: 520px; margin: 0 auto; background: #fff; border: 1px solid #E8E1DC; border-radius: 8px; padding: 32px; }
      .code { font-family: monospace; font-size: 12px; color: #9B1621; font-weight: 600; }
      h1 { font-family: Georgia, serif; font-size: 24px; margin: 8px 0 12px; }
      p { font-size: 14px; color: #635758; line-height: 1.5; margin: 0 0 24px; }
      a { display: inline-block; background: #9B1621; color: #fff; text-decoration: none; padding: 9px 16px; border-radius: 6px; font-size: 14px; font-weight: 500; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="code">HTTP 403 · Access Restricted</div>
      <h1>Permission required for this section</h1>
      <p>${message}</p>
      <a href="/">Return to Dashboard</a>
    </div>
  </body>
</html>`;
}

/**
 * Page-level RBAC enforcement for direct browser/HTTP requests to SPA routes.
 * When an authenticated user requests a restricted HTML page directly (e.g. GET /fees as Class Teacher),
 * Express returns HTTP 403 directly so Vite SPA fallback cannot overwrite it to 200.
 */
export function pagePermissionGuard(app: express.Application): void {
  const routePermMap: Array<{ prefix: string; perm: Parameters<typeof requirePermission>[0] }> = [
    { prefix: '/students/new', perm: 'students.write' },
    { prefix: '/students', perm: 'students.read' },
    { prefix: '/attendance', perm: 'attendance' },
    { prefix: '/assessments', perm: 'assessments' },
    { prefix: '/homework', perm: 'homework' },
    { prefix: '/reports', perm: 'reports' },
    { prefix: '/fees', perm: 'fees' },
    { prefix: '/notifications', perm: 'notifications' },
    { prefix: '/users', perm: 'users' },
    { prefix: '/transport', perm: 'transport' },
  ];

  app.use((req: AuthenticatedRequest, res: Response, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api/') || req.path.endsWith('.pdf')) return next();
    if (req.path.startsWith('/src/') || req.path.startsWith('/assets/') || req.path.includes('.')) return next();

    const user: AuthUser | null | undefined = req.currentUser;
    if (!user) return next();

    const match = routePermMap.find((r) => req.path === r.prefix || req.path.startsWith(`${r.prefix}/`));
    if (match && !user.permissions.includes(match.perm)) {
      res
        .status(403)
        .type('html')
        .send(renderForbiddenHtml('Your role does not include access to this module.'));
      return;
    }
    if (req.path === '/hub' && !user.permissions.includes('teacher_hub') && !user.permissions.includes('parent_hub')) {
      res
        .status(403)
        .type('html')
        .send(renderForbiddenHtml('Your role does not include access to the Parent & Teacher Hub.'));
      return;
    }
    if (req.path === '/attendance' && req.query.class_id) {
      const cid = Number(req.query.class_id);
      if (!Number.isNaN(cid) && !canAccessClass(user, cid, 'attendance')) {
        res
          .status(403)
          .type('html')
          .send(renderForbiddenHtml('You cannot access attendance for another teacher’s class.'));
        return;
      }
    }
    next();
  });
}
