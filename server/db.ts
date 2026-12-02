import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

let dbInstance: DatabaseSync | null = null;

export function getDbPath(): string {
  return process.env.SCHOOL_DB_PATH || path.join(process.cwd(), 'school.db');
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const db = new DatabaseSync(getDbPath());
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  initSchema(db);
  dbInstance = db;
  return dbInstance;
}

export function resetDbConnectionForTests(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      age_group TEXT NOT NULL,
      teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      room TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teaching (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      UNIQUE(user_id, class_id, subject)
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_no TEXT NOT NULL UNIQUE,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      dob TEXT NOT NULL,
      gender TEXT NOT NULL,
      class_id INTEGER NOT NULL REFERENCES classes(id),
      status TEXT NOT NULL DEFAULT 'active',
      enrolled_on TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS guardians (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      relation TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS terms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      year INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS fee_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      optional INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
      invoice_no TEXT NOT NULL UNIQUE,
      issued_on TEXT NOT NULL,
      due_on TEXT NOT NULL,
      total INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(student_id, term_id)
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      amount INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      paid_on TEXT NOT NULL,
      receipt_no TEXT NOT NULL UNIQUE,
      received_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(student_id, date)
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      name TEXT NOT NULL,
      max_score REAL NOT NULL DEFAULT 20,
      weight REAL NOT NULL DEFAULT 1,
      assessed_on TEXT NOT NULL,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      score REAL NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      UNIQUE(assessment_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS homework (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      title TEXT NOT NULL,
      instructions TEXT NOT NULL DEFAULT '',
      assigned_on TEXT NOT NULL,
      due_on TEXT NOT NULL,
      teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS homework_status (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      homework_id INTEGER NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT NOT NULL DEFAULT '',
      UNIQUE(homework_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS monthly_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      attendance_pct REAL NOT NULL,
      avg_score REAL NOT NULL,
      band TEXT NOT NULL,
      homework_pct REAL NOT NULL,
      trend TEXT NOT NULL,
      teacher_comment TEXT NOT NULL,
      generated_on TEXT NOT NULL,
      child_age_label TEXT NOT NULL DEFAULT '',
      area_numbers TEXT NOT NULL DEFAULT '',
      area_language TEXT NOT NULL DEFAULT '',
      area_theme_science TEXT NOT NULL DEFAULT '',
      area_social_emotional TEXT NOT NULL DEFAULT '',
      area_physical_education TEXT NOT NULL DEFAULT '',
      area_healthcare TEXT NOT NULL DEFAULT '',
      area_arts_craft TEXT NOT NULL DEFAULT '',
      area_music TEXT NOT NULL DEFAULT '',
      class_target_expectations TEXT NOT NULL DEFAULT '',
      end_of_month_performance TEXT NOT NULL DEFAULT '',
      extraordinary_achievement TEXT NOT NULL DEFAULT '',
      teacher_name TEXT NOT NULL DEFAULT '',
      return_by_note TEXT NOT NULL DEFAULT '',
      shared_with_parent INTEGER NOT NULL DEFAULT 1,
      parent_guardian_name TEXT NOT NULL DEFAULT '',
      parent_feedback TEXT NOT NULL DEFAULT '',
      parent_concerns TEXT NOT NULL DEFAULT '',
      parent_goal_1 TEXT NOT NULL DEFAULT '',
      parent_goal_2 TEXT NOT NULL DEFAULT '',
      parent_goal_3 TEXT NOT NULL DEFAULT '',
      parent_signature TEXT NOT NULL DEFAULT '',
      parent_feedback_date TEXT NOT NULL DEFAULT '',
      parent_feedback_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      parent_feedback_submitted_at TEXT NOT NULL DEFAULT '',
      UNIQUE(student_id, year, month)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
      channel TEXT NOT NULL DEFAULT 'SMS',
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      trigger TEXT NOT NULL,
      created_at TEXT NOT NULL,
      sent_at TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS transport_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      driver_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      vehicle TEXT NOT NULL,
      capacity INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS route_students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      UNIQUE(route_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS transport_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      direction TEXT NOT NULL,
      at_time TEXT NOT NULL,
      recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(route_id, student_id, date, direction)
    );

    CREATE TABLE IF NOT EXISTS hub_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      studio TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      image_url TEXT,
      audience TEXT NOT NULL DEFAULT 'All Parents',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_post_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES hub_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS hub_post_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES hub_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_parent_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_name TEXT NOT NULL,
      child_and_studio TEXT NOT NULL,
      tag TEXT NOT NULL,
      message TEXT NOT NULL,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      acknowledged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_event_rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_key TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(event_key, user_id)
    );

    CREATE TABLE IF NOT EXISTS hub_teacher_checklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parent_students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      relation TEXT NOT NULL DEFAULT 'Parent',
      created_at TEXT NOT NULL,
      UNIQUE(user_id, student_id)
    );
  `);

  const existingCols = new Set(
    (
      db.prepare('PRAGMA table_info(monthly_reports)').all() as Array<{ name: string }>
    ).map((c) => c.name)
  );
  const reportColumnMigrations: Array<[string, string]> = [
    ['child_age_label', "TEXT NOT NULL DEFAULT ''"],
    ['area_numbers', "TEXT NOT NULL DEFAULT ''"],
    ['area_language', "TEXT NOT NULL DEFAULT ''"],
    ['area_theme_science', "TEXT NOT NULL DEFAULT ''"],
    ['area_social_emotional', "TEXT NOT NULL DEFAULT ''"],
    ['area_physical_education', "TEXT NOT NULL DEFAULT ''"],
    ['area_healthcare', "TEXT NOT NULL DEFAULT ''"],
    ['area_arts_craft', "TEXT NOT NULL DEFAULT ''"],
    ['area_music', "TEXT NOT NULL DEFAULT ''"],
    ['class_target_expectations', "TEXT NOT NULL DEFAULT ''"],
    ['end_of_month_performance', "TEXT NOT NULL DEFAULT ''"],
    ['extraordinary_achievement', "TEXT NOT NULL DEFAULT ''"],
    ['teacher_name', "TEXT NOT NULL DEFAULT ''"],
    ['return_by_note', "TEXT NOT NULL DEFAULT ''"],
    ['shared_with_parent', 'INTEGER NOT NULL DEFAULT 1'],
    ['parent_guardian_name', "TEXT NOT NULL DEFAULT ''"],
    ['parent_feedback', "TEXT NOT NULL DEFAULT ''"],
    ['parent_concerns', "TEXT NOT NULL DEFAULT ''"],
    ['parent_goal_1', "TEXT NOT NULL DEFAULT ''"],
    ['parent_goal_2', "TEXT NOT NULL DEFAULT ''"],
    ['parent_goal_3', "TEXT NOT NULL DEFAULT ''"],
    ['parent_signature', "TEXT NOT NULL DEFAULT ''"],
    ['parent_feedback_date', "TEXT NOT NULL DEFAULT ''"],
    ['parent_feedback_by', 'INTEGER REFERENCES users(id) ON DELETE SET NULL'],
    ['parent_feedback_submitted_at', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [col, def] of reportColumnMigrations) {
    if (!existingCols.has(col)) {
      db.exec(`ALTER TABLE monthly_reports ADD COLUMN ${col} ${def};`);
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return `${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function nextAdmissionNo(db: DatabaseSync, year: number): string {
  const prefix = `SP-${year}-`;
  const row = db
    .prepare(`SELECT admission_no FROM students WHERE admission_no LIKE ? ORDER BY id DESC LIMIT 1`)
    .get(`${prefix}%`) as { admission_no: string } | undefined;
  let nextNum = 1;
  if (row?.admission_no) {
    const suffix = parseInt(row.admission_no.slice(prefix.length), 10);
    if (!Number.isNaN(suffix)) nextNum = suffix + 1;
  }
  return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

export function nextInvoiceNo(db: DatabaseSync, year: number): string {
  const prefix = `INV-${year}-`;
  const row = db
    .prepare(`SELECT invoice_no FROM invoices WHERE invoice_no LIKE ? ORDER BY id DESC LIMIT 1`)
    .get(`${prefix}%`) as { invoice_no: string } | undefined;
  let nextNum = 1;
  if (row?.invoice_no) {
    const suffix = parseInt(row.invoice_no.slice(prefix.length), 10);
    if (!Number.isNaN(suffix)) nextNum = suffix + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export function nextReceiptNo(db: DatabaseSync, year: number): string {
  const prefix = `RCP-${year}-`;
  const row = db
    .prepare(`SELECT receipt_no FROM payments WHERE receipt_no LIKE ? ORDER BY id DESC LIMIT 1`)
    .get(`${prefix}%`) as { receipt_no: string } | undefined;
  let nextNum = 1;
  if (row?.receipt_no) {
    const suffix = parseInt(row.receipt_no.slice(prefix.length), 10);
    if (!Number.isNaN(suffix)) nextNum = suffix + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}
