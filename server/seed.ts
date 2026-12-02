import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './db.ts';
import {
  LEARNING_AREAS,
  buildDefaultTemplateFields,
  computeChildAgeLabel,
  computeTrend,
  generateTeacherComment,
  getBand,
} from './domain.ts';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

function clampDay(year: number, month: number, day: number): string {
  const lastDay = new Date(year, month, 0).getDate();
  const safeDay = Math.min(day, lastDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function seedIfEmpty(db: DatabaseSync): boolean {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0) {
    return false;
  }

  const rng = createRng(20261130);
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  const prevMonth1 = addMonths(currentYear, currentMonth, -1);
  const prevMonth2 = addMonths(currentYear, currentMonth, -2);
  const nextMonth = addMonths(currentYear, currentMonth, 1);

  const termStart = clampDay(prevMonth2.year, prevMonth2.month, 1);
  const termEnd = clampDay(nextMonth.year, nextMonth.month, 18);
  const nowIso = today.toISOString();

  db.exec('BEGIN');
  try {
    // 1. Staff accounts across all 6 roles
    const demoPassHash = hashPassword('Demo@2026');
    const insertUser = db.prepare(
      `INSERT INTO users (name, email, phone, role, password_hash, active, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    );

    const ownerId = Number(
      insertUser.run('Grace Mbeki', 'owner@msasani.ac.tz', '+255 712 401 100', 'owner', demoPassHash, nowIso)
        .lastInsertRowid
    );
    const adminId = Number(
      insertUser.run('Josephat Kileo', 'admin@msasani.ac.tz', '+255 713 402 210', 'admin', demoPassHash, nowIso)
        .lastInsertRowid
    );
    const babyTeacherId = Number(
      insertUser.run('Amina Hassan', 'baby@msasani.ac.tz', '+255 754 403 311', 'class_teacher', demoPassHash, nowIso)
        .lastInsertRowid
    );
    const middleTeacherId = Number(
      insertUser.run('Neema Shayo', 'middle@msasani.ac.tz', '+255 765 404 412', 'class_teacher', demoPassHash, nowIso)
        .lastInsertRowid
    );
    const receptionTeacherId = Number(
      insertUser.run('Beatrice Mollel', 'reception@msasani.ac.tz', '+255 784 405 513', 'class_teacher', demoPassHash, nowIso)
        .lastInsertRowid
    );
    const subjectTeacherId = Number(
      insertUser.run('Emmanuel Nyerere', 'teacher@msasani.ac.tz', '+255 715 406 614', 'teacher', demoPassHash, nowIso)
        .lastInsertRowid
    );
    insertUser.run('Asha Mwangi', 'staff@msasani.ac.tz', '+255 752 407 715', 'employee', demoPassHash, nowIso);
    const driverId = Number(
      insertUser.run('Hassan Bakari', 'driver@msasani.ac.tz', '+255 718 408 816', 'driver', demoPassHash, nowIso)
        .lastInsertRowid
    );

    // 2. Classes
    const insertClass = db.prepare(
      `INSERT INTO classes (name, age_group, teacher_id, room) VALUES (?, ?, ?, ?)`
    );
    const babyClassId = Number(insertClass.run('Baby Class', '3–4 years', babyTeacherId, 'Room 1 · Acacia').lastInsertRowid);
    const middleClassId = Number(insertClass.run('Middle Class', '4–5 years', middleTeacherId, 'Room 2 · Baobab').lastInsertRowid);
    const receptionClassId = Number(insertClass.run('Reception', '5–6 years', receptionTeacherId, 'Room 3 · Tamarind').lastInsertRowid);

    // 3. Teaching assignments for subject teacher
    const insertTeaching = db.prepare(
      `INSERT INTO teaching (user_id, class_id, subject) VALUES (?, ?, ?)`
    );
    insertTeaching.run(subjectTeacherId, middleClassId, 'Numeracy');
    insertTeaching.run(subjectTeacherId, middleClassId, 'Creative Arts');
    insertTeaching.run(subjectTeacherId, receptionClassId, 'Numeracy');
    insertTeaching.run(subjectTeacherId, receptionClassId, 'Creative Arts');

    // 4. Active term
    const insertTerm = db.prepare(
      `INSERT INTO terms (name, year, start_date, end_date, active) VALUES (?, ?, ?, ?, 1)`
    );
    const termId = Number(insertTerm.run('Term 3', currentYear, termStart, termEnd).lastInsertRowid);

    // 5. Students (35 children) + Guardians
    const firstNamesGirls = [
      'Amani', 'Zainab', 'Neema', 'Rehema', 'Farida', 'Halima', 'Tatu', 'Upendo',
      'Fatuma', 'Mariam', 'Subira', 'Salma', 'Wema', 'Bahati', 'Zawadi', 'Amina', 'Pendo', 'Nuru',
    ];
    const firstNamesBoys = [
      'Baraka', 'Juma', 'Khamis', 'Bakari', 'Omari', 'Daudi', 'Musa', 'Iddi',
      'Saidi', 'Issa', 'Kelvin', 'Daniel', 'Hamisi', 'Rashidi', 'Yusufu', 'Suleiman', 'rajabu',
    ].map((n) => n.charAt(0).toUpperCase() + n.slice(1));
    const lastNames = [
      'Moshi', 'Kambona', 'Mkapa', 'Lema', 'Mushi', 'Macha', 'Swai', 'Massawe',
      'Komba', 'Milinga', 'Kikwete', 'Ndunguru', 'Mgaya', 'Chacha', 'Msangi',
      'Lugendo', 'Makundi', 'Mwambene', 'Kibona', 'Nkomo', 'Msuya', 'Lyimo',
    ];
    const guardianFirstNames = [
      'Juma', 'Amina', 'Salim', 'Hadija', 'Peter', 'Grace', 'Mussa', 'Fatma',
      'Edward', 'Rose', 'Hassan', 'Zuhura', 'David', 'Sarah', 'Mohamed', 'Beatrice',
    ];
    const relations = ['Mother', 'Father', 'Aunt', 'Guardian'];

    const classConfigs = [
      { id: babyClassId, count: 11, ageMin: 3 },
      { id: middleClassId, count: 12, ageMin: 4 },
      { id: receptionClassId, count: 12, ageMin: 5 },
    ];

    const insertStudent = db.prepare(
      `INSERT INTO students (admission_no, first_name, last_name, dob, gender, class_id, status, enrolled_on, notes)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    );
    const insertGuardian = db.prepare(
      `INSERT INTO guardians (student_id, name, relation, phone, email, is_primary)
       VALUES (?, ?, ?, ?, ?, 1)`
    );

    const students: Array<{ id: number; firstName: string; lastName: string; classId: number }> = [];
    let admCounter = 1;
    let girlIdx = 0;
    let boyIdx = 0;

    for (const cfg of classConfigs) {
      for (let i = 0; i < cfg.count; i++) {
        const isFemale = (admCounter + i) % 2 === 0;
        const firstName = isFemale
          ? firstNamesGirls[girlIdx++ % firstNamesGirls.length]
          : firstNamesBoys[boyIdx++ % firstNamesBoys.length];
        const lastName = lastNames[(admCounter * 3 + i) % lastNames.length];
        const gender = isFemale ? 'Female' : 'Male';
        const birthYear = currentYear - cfg.ageMin - (rng() > 0.6 ? 1 : 0);
        const birthMonth = 1 + Math.floor(rng() * 12);
        const birthDay = 1 + Math.floor(rng() * 26);
        const dob = clampDay(birthYear, birthMonth, birthDay);
        const admNo = `SP-${currentYear}-${String(admCounter).padStart(3, '0')}`;
        const notes = admCounter % 7 === 0 ? 'Mild peanut sensitivity; carries inhaler in bag.' : '';

        const studentId = Number(
          insertStudent.run(admNo, firstName, lastName, dob, gender, cfg.id, termStart, notes).lastInsertRowid
        );

        const gFirst = guardianFirstNames[(admCounter + 2) % guardianFirstNames.length];
        const rel = relations[admCounter % relations.length];
        const prefixChoices = ['712', '713', '754', '765', '784', '655', '688'];
        const pfx = prefixChoices[admCounter % prefixChoices.length];
        const partA = String(100 + ((admCounter * 37) % 899));
        const partB = String(100 + ((admCounter * 53) % 899));
        const phone = `+255 ${pfx} ${partA} ${partB}`;
        const email = `${gFirst.toLowerCase()}.${lastName.toLowerCase()}@example.tz`;
        insertGuardian.run(studentId, `${gFirst} ${lastName}`, rel, phone, email);

        students.push({ id: studentId, firstName, lastName, classId: cfg.id });
        admCounter++;
      }
    }

    // 6. Transport Route (1 route, 9 children)
    const insertRoute = db.prepare(
      `INSERT INTO transport_routes (name, driver_id, vehicle, capacity) VALUES (?, ?, ?, ?)`
    );
    const routeId = Number(
      insertRoute.run('Route A · Msasani – Mikocheni', driverId, 'T 482 DFR · Mitsubishi Rosa', 18).lastInsertRowid
    );
    const insertRouteStudent = db.prepare(
      `INSERT INTO route_students (route_id, student_id) VALUES (?, ?)`
    );
    const transportStudentIds = new Set<number>();
    // Pick 9 children spread across the 3 classes
    const pickedIndices = [0, 2, 5, 11, 14, 18, 23, 27, 31];
    for (const idx of pickedIndices) {
      const st = students[idx];
      if (st) {
        insertRouteStudent.run(routeId, st.id);
        transportStudentIds.add(st.id);
      }
    }

    // Seed transport logs for yesterday (and two mornings ago)
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    while (yesterday.getDay() === 0 || yesterday.getDay() === 6) {
      yesterday.setDate(yesterday.getDate() - 1);
    }
    const yesterdayStr = isoDate(yesterday);
    const insertTransportLog = db.prepare(
      `INSERT INTO transport_logs (route_id, student_id, date, direction, at_time, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    let logMin = 12;
    for (const stId of transportStudentIds) {
      insertTransportLog.run(routeId, stId, yesterdayStr, 'pickup', `07:${String(logMin).padStart(2, '0')}`, driverId);
      insertTransportLog.run(routeId, stId, yesterdayStr, 'dropoff', `15:${String(logMin + 8).padStart(2, '0')}`, driverId);
      logMin += 3;
    }

    // 7. Fee Structures per class + Invoices + Payments
    const insertFeeItem = db.prepare(
      `INSERT INTO fee_items (term_id, class_id, name, amount, optional) VALUES (?, ?, ?, ?, ?)`
    );
    const feeTemplatesByClass: Record<number, Array<{ name: string; amount: number; optional: number }>> = {
      [babyClassId]: [
        { name: 'Tuition Fee', amount: 450000, optional: 0 },
        { name: 'Mid-Morning Porridge & Lunch', amount: 120000, optional: 0 },
        { name: 'Development Fund', amount: 50000, optional: 1 },
        { name: 'School Bus Transport', amount: 90000, optional: 1 },
      ],
      [middleClassId]: [
        { name: 'Tuition Fee', amount: 480000, optional: 0 },
        { name: 'Mid-Morning Porridge & Lunch', amount: 120000, optional: 0 },
        { name: 'Development Fund', amount: 50000, optional: 1 },
        { name: 'School Bus Transport', amount: 90000, optional: 1 },
      ],
      [receptionClassId]: [
        { name: 'Tuition Fee', amount: 520000, optional: 0 },
        { name: 'Mid-Morning Porridge & Lunch', amount: 120000, optional: 0 },
        { name: 'Development Fund', amount: 50000, optional: 1 },
        { name: 'School Bus Transport', amount: 90000, optional: 1 },
      ],
    };

    for (const [clsIdStr, items] of Object.entries(feeTemplatesByClass)) {
      const clsId = Number(clsIdStr);
      for (const item of items) {
        insertFeeItem.run(termId, clsId, item.name, item.amount, item.optional);
      }
    }

    const insertInvoice = db.prepare(
      `INSERT INTO invoices (student_id, term_id, invoice_no, issued_on, due_on, total, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertInvoiceItem = db.prepare(
      `INSERT INTO invoice_items (invoice_id, description, amount) VALUES (?, ?, ?)`
    );
    const insertPayment = db.prepare(
      `INSERT INTO payments (invoice_id, student_id, amount, method, reference, paid_on, receipt_no, received_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const methods = ['M-Pesa', 'Tigo Pesa', 'Airtel Money', 'Bank transfer', 'Cash'];
    let receiptCounter = 1;
    const dueDate = clampDay(prevMonth1.year, prevMonth1.month, 20);

    students.forEach((st, idx) => {
      const template = feeTemplatesByClass[st.classId];
      const lineItems = template.filter((item) => {
        if (item.name === 'School Bus Transport') {
          return transportStudentIds.has(st.id);
        }
        if (item.name === 'Development Fund') {
          return idx % 2 === 0;
        }
        return true;
      });

      const total = lineItems.reduce((acc, it) => acc + it.amount, 0);
      const invNo = `INV-${currentYear}-${String(idx + 1).padStart(4, '0')}`;
      const invoiceId = Number(
        insertInvoice.run(st.id, termId, invNo, termStart, dueDate, total, nowIso).lastInsertRowid
      );
      for (const item of lineItems) {
        insertInvoiceItem.run(invoiceId, item.name, item.amount);
      }

      // ~55% full (19), ~30% partial (11), ~15% unpaid (5)
      if (idx < 19) {
        const payMethod = methods[idx % methods.length];
        const paidOn = clampDay(prevMonth2.year, prevMonth2.month, 10 + (idx % 15));
        const rcpNo = `RCP-${currentYear}-${String(receiptCounter++).padStart(4, '0')}`;
        const ref = payMethod === 'Cash' ? 'CASH-DESK' : `${payMethod.slice(0, 2).toUpperCase()}${820100 + idx * 131}`;
        insertPayment.run(invoiceId, st.id, total, payMethod, ref, paidOn, rcpNo, ownerId);
      } else if (idx < 30) {
        const firstPart = Math.round((total * (0.4 + (idx % 3) * 0.12)) / 10000) * 10000;
        const payMethod = methods[(idx + 1) % methods.length];
        const paidOn = clampDay(prevMonth1.year, prevMonth1.month, 5 + (idx % 18));
        const rcpNo = `RCP-${currentYear}-${String(receiptCounter++).padStart(4, '0')}`;
        const ref = payMethod === 'Cash' ? 'CASH-DESK' : `${payMethod.slice(0, 2).toUpperCase()}${930100 + idx * 197}`;
        insertPayment.run(invoiceId, st.id, firstPart, payMethod, ref, paidOn, rcpNo, ownerId);
      }
    });

    // 8. Full term weekday attendance (up to yesterday, leaving today ready to mark or already fresh)
    const insertAttendance = db.prepare(
      `INSERT INTO attendance (student_id, class_id, date, status, note, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const teacherByClass: Record<number, number> = {
      [babyClassId]: babyTeacherId,
      [middleClassId]: middleTeacherId,
      [receptionClassId]: receptionTeacherId,
    };

    const startD = new Date(termStart + 'T00:00:00');
    const yesterdayD = new Date(today);
    yesterdayD.setDate(yesterdayD.getDate() - 1);

    for (let d = new Date(startD); d <= yesterdayD; d.setDate(d.getDate() + 1)) {
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      const dStr = isoDate(d);
      for (const st of students) {
        const r = rng();
        let status = 'present';
        let note = '';
        if (r < 0.84) {
          status = 'present';
        } else if (r < 0.92) {
          status = 'absent';
          note = rng() > 0.6 ? 'Family travel' : '';
        } else if (r < 0.97) {
          status = 'late';
          note = 'Arrived 08:25';
        } else {
          status = 'sick';
          note = 'Fever reported by parent';
        }
        insertAttendance.run(st.id, st.classId, dStr, status, note, teacherByClass[st.classId]);
      }
    }

    // 9. Assessments: 2 rounds across all 4 learning areas for every class
    // Round 1 in prevMonth2, Round 2 in prevMonth1 (so last two months both have reports & trends!)
    const insertAssessment = db.prepare(
      `INSERT INTO assessments (term_id, class_id, subject, name, max_score, weight, assessed_on, created_by)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const insertScore = db.prepare(
      `INSERT INTO scores (assessment_id, student_id, score, comment) VALUES (?, ?, ?, ?)`
    );

    const roundSpecs = [
      {
        titleSuffix: 'Mid-Term Check',
        year: prevMonth2.year,
        month: prevMonth2.month,
        day: 18,
      },
      {
        titleSuffix: 'Monthly Milestone',
        year: prevMonth1.year,
        month: prevMonth1.month,
        day: 19,
      },
    ];

    for (const cls of [
      { id: babyClassId, name: 'Baby' },
      { id: middleClassId, name: 'Middle' },
      { id: receptionClassId, name: 'Reception' },
    ]) {
      const clsStudents = students.filter((s) => s.classId === cls.id);
      roundSpecs.forEach((round, rIdx) => {
        LEARNING_AREAS.forEach((area, aIdx) => {
          const assessedOn = clampDay(round.year, round.month, round.day + aIdx);
          const maxScore = 20;
          const creator =
            cls.id !== babyClassId && (area === 'Numeracy' || area === 'Creative Arts')
              ? subjectTeacherId
              : teacherByClass[cls.id];
          const assessmentId = Number(
            insertAssessment.run(
              termId,
              cls.id,
              area,
              `${area} · ${round.titleSuffix}`,
              maxScore,
              assessedOn,
              creator
            ).lastInsertRowid
          );

          clsStudents.forEach((st, sIdx) => {
            // Leave ~4% realistically blank (unassessed)
            if (rng() < 0.04) return;
            // Give some students clear upward or downward trend between Round 1 and Round 2
            const baseAbility = 10 + ((st.id * 7 + aIdx * 3) % 9); // 10..18
            const trendShift = rIdx === 1 ? (sIdx % 3 === 0 ? 2 : sIdx % 5 === 0 ? -2 : 0) : 0;
            const jitter = Math.floor(rng() * 3) - 1;
            const raw = Math.max(5, Math.min(maxScore, baseAbility + trendShift + jitter));
            insertScore.run(assessmentId, st.id, raw, '');
          });
        });
      });
    }

    // 10. Homework: 5 tasks per class with mixed completion
    const insertHomework = db.prepare(
      `INSERT INTO homework (class_id, subject, title, instructions, assigned_on, due_on, teacher_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertHwStatus = db.prepare(
      `INSERT INTO homework_status (homework_id, student_id, status, note) VALUES (?, ?, ?, ?)`
    );

    const hwTemplates = [
      { area: 'Numeracy', title: 'Counting Objects 1–10', instructions: 'Count 10 spoons or bottle tops at home with a parent and draw 5 circles.' },
      { area: 'Literacy', title: 'Letter Sounds A–E', instructions: 'Trace letters A through E on the worksheet and practice each sound aloud.' },
      { area: 'Creative Arts', title: 'Leaf Rubbing Collage', instructions: 'Collect 3 garden leaves and make crayon rubbings on a plain sheet.' },
      { area: 'Social Skills', title: 'Morning Greeting Practice', instructions: 'Practice greeting elders politely and tidying play toys before dinner.' },
      { area: 'Numeracy', title: 'Shape Hunt Around Home', instructions: 'Find two circles and two rectangles at home and share them in morning circle.' },
    ];

    for (const clsId of [babyClassId, middleClassId, receptionClassId]) {
      const clsStudents = students.filter((s) => s.classId === clsId);
      hwTemplates.forEach((tpl, idx) => {
        const isOpenFuture = idx === 4;
        const assignedDate = isOpenFuture
          ? clampDay(currentYear, currentMonth, Math.max(1, today.getDate() - 2))
          : clampDay(prevMonth1.year, prevMonth1.month, 4 + idx * 5);
        const dueDateHw = isOpenFuture
          ? isoDate(new Date(today.getTime() + 3 * 86400000))
          : clampDay(prevMonth1.year, prevMonth1.month, 7 + idx * 5);
        const teacherForHw =
          clsId !== babyClassId && (tpl.area === 'Numeracy' || tpl.area === 'Creative Arts')
            ? subjectTeacherId
            : teacherByClass[clsId];

        const hwId = Number(
          insertHomework.run(clsId, tpl.area, tpl.title, tpl.instructions, assignedDate, dueDateHw, teacherForHw)
            .lastInsertRowid
        );

        for (const st of clsStudents) {
          let stStatus = 'pending';
          if (!isOpenFuture) {
            const p = rng();
            stStatus = p < 0.68 ? 'done' : p < 0.85 ? 'partial' : 'not done';
          } else {
            stStatus = rng() < 0.35 ? 'done' : 'pending';
          }
          insertHwStatus.run(hwId, st.id, stStatus, '');
        }
      });
    }

    // 11. Monthly reports for the last two months (prevMonth2 and prevMonth1)
    const upsertReport = db.prepare(`
      INSERT INTO monthly_reports
        (student_id, year, month, attendance_pct, avg_score, band, homework_pct, trend, teacher_comment, generated_on,
         child_age_label, area_numbers, area_language, area_theme_science, area_social_emotional,
         area_physical_education, area_healthcare, area_arts_craft, area_music,
         class_target_expectations, end_of_month_performance, extraordinary_achievement,
         teacher_name, return_by_note, shared_with_parent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const classMetaStmt = db.prepare(
      `SELECT c.name AS class_name, u.name AS teacher_name
       FROM classes c LEFT JOIN users u ON u.id = c.teacher_id WHERE c.id = ?`
    );
    const studentDobStmt = db.prepare('SELECT dob FROM students WHERE id = ?');

    const reportMonths = [prevMonth2, prevMonth1];
    const generatedDate = clampDay(prevMonth1.year, prevMonth1.month, 28);

    for (const rm of reportMonths) {
      const monthPrefix = `${rm.year}-${String(rm.month).padStart(2, '0')}`;
      const monthNameUpper = new Date(rm.year, rm.month - 1, 1)
        .toLocaleDateString('en-US', { month: 'long' })
        .toUpperCase();
      const prevRm = addMonths(rm.year, rm.month, -1);
      const prevPrefix = `${prevRm.year}-${String(prevRm.month).padStart(2, '0')}`;

      for (const st of students) {
        const attRow = db
          .prepare(
            `SELECT
               COUNT(*) AS total,
               SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS ok
             FROM attendance
             WHERE student_id = ? AND date LIKE ?`
          )
          .get(st.id, `${monthPrefix}%`) as { total: number; ok: number | null };
        const attPct = attRow.total > 0 ? Math.round(((attRow.ok || 0) / attRow.total) * 1000) / 10 : 100;

        const scoreRow = db
          .prepare(
            `SELECT AVG(s.score / a.max_score * 100.0) AS avg_pct
             FROM scores s
             JOIN assessments a ON a.id = s.assessment_id
             WHERE s.student_id = ? AND a.assessed_on LIKE ?`
          )
          .get(st.id, `${monthPrefix}%`) as { avg_pct: number | null };
        const avgScore = scoreRow.avg_pct !== null ? Math.round(scoreRow.avg_pct * 10) / 10 : 72;

        const prevScoreRow = db
          .prepare(
            `SELECT AVG(s.score / a.max_score * 100.0) AS avg_pct
             FROM scores s
             JOIN assessments a ON a.id = s.assessment_id
             WHERE s.student_id = ? AND a.assessed_on LIKE ?`
          )
          .get(st.id, `${prevPrefix}%`) as { avg_pct: number | null };
        const prevAvg = prevScoreRow.avg_pct !== null ? Math.round(prevScoreRow.avg_pct * 10) / 10 : null;

        const hwRow = db
          .prepare(
            `SELECT
               COUNT(*) AS total,
               SUM(CASE WHEN hs.status = 'done' THEN 1 ELSE 0 END) AS done_cnt
             FROM homework_status hs
             JOIN homework h ON h.id = hs.homework_id
             WHERE hs.student_id = ? AND h.due_on <= ?`
          )
          .get(st.id, `${monthPrefix}-31`) as { total: number; done_cnt: number | null };
        const hwPct = hwRow.total > 0 ? Math.round(((hwRow.done_cnt || 0) / hwRow.total) * 1000) / 10 : 100;

        const band = getBand(avgScore).code;
        const trend = computeTrend(avgScore, prevAvg);
        const comment = generateTeacherComment(st.firstName, band, trend);
        const clsMeta = classMetaStmt.get(st.classId) as { class_name: string; teacher_name: string | null } | undefined;
        const dobRow = studentDobStmt.get(st.id) as { dob: string } | undefined;
        const ageLabel = computeChildAgeLabel(dobRow?.dob, rm.year, rm.month);
        const tpl = buildDefaultTemplateFields(
          st.firstName,
          clsMeta?.class_name || 'Early Years',
          monthNameUpper,
          band
        );

        upsertReport.run(
          st.id,
          rm.year,
          rm.month,
          attPct,
          avgScore,
          band,
          hwPct,
          trend,
          comment,
          generatedDate,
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
          clsMeta?.teacher_name || 'Class Teacher',
          tpl.return_by_note
        );
      }
    }

    // 12. Sample notifications (sent + queued)
    const insertNotification = db.prepare(
      `INSERT INTO notifications (student_id, channel, recipient, subject, body, status, trigger, created_at, sent_at, created_by)
       VALUES (?, 'SMS', ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const sampleGuardianStmt = db.prepare('SELECT name, phone FROM guardians WHERE student_id = ? LIMIT 1');
    for (let i = 0; i < 6; i++) {
      const st = students[i * 4];
      const g = sampleGuardianStmt.get(st.id) as { name: string; phone: string };
      const isQueued = i >= 4;
      const trigger = i % 2 === 0 ? 'Payment' : 'Absence';
      const subject = trigger === 'Payment' ? 'Fee payment received' : 'Attendance notice';
      const body =
        trigger === 'Payment'
          ? `Dear ${g.name}, St. Madeleine International confirms receipt of school fees for ${st.firstName} ${st.lastName}. Thank you.`
          : `Dear ${g.name}, ${st.firstName} ${st.lastName} was marked absent today (${yesterdayStr}). Please reply or call the school office.`;
      insertNotification.run(
        st.id,
        g.phone,
        subject,
        body,
        isQueued ? 'queued' : 'sent',
        trigger,
        nowIso,
        isQueued ? null : nowIso,
        isQueued ? adminId : ownerId
      );
    }

    db.exec('COMMIT');
    return true;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function ensureHubSeeded(db: DatabaseSync): void {
  const nowIso = new Date().toISOString();
  const demoPassHash = hashPassword('Demo@2026');

  // 1. Seed demo Parent accounts if none exist yet
  const parentCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'parent'")
    .get() as { cnt: number };

  if (parentCount.cnt === 0) {
    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (name, email, phone, role, password_hash, active, created_at)
       VALUES (?, ?, ?, 'parent', ?, 1, ?)`
    );
    insertUser.run('Juma Moshi', 'parent@msasani.ac.tz', '+255 712 511 200', demoPassHash, nowIso);
    insertUser.run('Amina Kambona', 'parent2@msasani.ac.tz', '+255 754 522 310', demoPassHash, nowIso);
  }

  const parentUser = db
    .prepare("SELECT id, name FROM users WHERE role = 'parent' ORDER BY id LIMIT 1")
    .get() as { id: number; name: string } | undefined;

  const teacherBaby = db
    .prepare("SELECT id, name FROM users WHERE email = 'baby@msasani.ac.tz' LIMIT 1")
    .get() as { id: number; name: string } | undefined;
  const teacherMiddle = db
    .prepare("SELECT id, name FROM users WHERE email = 'middle@msasani.ac.tz' LIMIT 1")
    .get() as { id: number; name: string } | undefined;
  const teacherReception = db
    .prepare("SELECT id, name FROM users WHERE email = 'reception@msasani.ac.tz' LIMIT 1")
    .get() as { id: number; name: string } | undefined;
  const subjectTeacher = db
    .prepare("SELECT id, name FROM users WHERE email = 'teacher@msasani.ac.tz' LIMIT 1")
    .get() as { id: number; name: string } | undefined;

  // 2. Seed interactive Parent Gallery & Classroom Moment posts if empty
  const postCount = db.prepare('SELECT COUNT(*) AS cnt FROM hub_posts').get() as { cnt: number };
  if (postCount.cnt === 0) {
    const insertPost = db.prepare(
      `INSERT INTO hub_posts (author_id, author_name, studio, category, title, body, image_url, audience, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000).toISOString();

    const p1 = Number(
      insertPost.run(
        teacherMiddle?.id ?? null,
        teacherMiddle?.name ?? 'Neema Shayo',
        'Nursery Atelier',
        'Art & Nature',
        'Hibiscus Petal Watercolors',
        'Today our Middle Class friends mixed warm crimson and marigold watercolors using pressed hibiscus petals. Everyone proudly signed their artwork for the Winter Atelier Showcase!',
        '/src/assets/images/studio_nursery_1796123574690.jpg',
        'All Parents',
        hoursAgo(2)
      ).lastInsertRowid
    );

    const p2 = Number(
      insertPost.run(
        subjectTeacher?.id ?? null,
        subjectTeacher?.name ?? 'Emmanuel Nyerere',
        'Courtyard Garden',
        'Outdoor Play',
        'Morning Herb Watering & Ladybug Count',
        'Watered the basil and mint beds before family-style lunch. Our learners counted seven ladybugs along the cedar planter beds! Reminder: cozy rain boots are helpful for Friday’s garden walk.',
        '/src/assets/images/campus_garden_1796123573327.jpg',
        'All Studios',
        hoursAgo(5)
      ).lastInsertRowid
    );

    const p3 = Number(
      insertPost.run(
        teacherReception?.id ?? null,
        teacherReception?.name ?? 'Beatrice Mollel',
        'Pre-K Discovery',
        'Story & Literacy',
        'World Map Postcard Discovery',
        'Reception students matched postcards from family travels and grandparents around the globe on our wooden map, then practiced writing thank-you greeting cards.',
        '/src/assets/images/studio_prek_1796123573480.jpg',
        'All Parents',
        hoursAgo(20)
      ).lastInsertRowid
    );

    const p4 = Number(
      insertPost.run(
        teacherBaby?.id ?? null,
        teacherBaby?.name ?? 'Amina Hassan',
        'Little Explorers',
        'Sensory Play',
        'Birch Sensory Trays & Cedar Towers',
        'Gentle morning free play with rounded birch sensory trays, cedar blocks, and board books in the reading alcove.',
        '/src/assets/images/studio_toddlers_1796123572724.jpg',
        'All Parents',
        hoursAgo(26)
      ).lastInsertRowid
    );

    const p5 = Number(
      insertPost.run(
        teacherMiddle?.id ?? null,
        teacherMiddle?.name ?? 'Neema Shayo',
        'Nursery Atelier',
        'Music & Rhythm',
        'Sunlit Morning Circle & Montessori Shelves',
        'Before heading outdoors, all three studios gathered for acoustic guitar songs and sunlit wooden manipulative practice.',
        '/src/assets/images/hero_classroom_1796123572478.jpg',
        'All Parents',
        hoursAgo(44)
      ).lastInsertRowid
    );

    if (parentUser) {
      db.prepare('INSERT OR IGNORE INTO hub_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(p1, parentUser.id, nowIso);
      db.prepare('INSERT OR IGNORE INTO hub_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(p2, parentUser.id, nowIso);
      db.prepare('INSERT OR IGNORE INTO hub_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(p4, parentUser.id, nowIso);

      const insertComment = db.prepare(
        `INSERT INTO hub_post_comments (post_id, user_id, author_name, author_role, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      insertComment.run(
        p1,
        parentUser.id,
        parentUser.name,
        'Parent',
        'So lovely seeing the hibiscus pigment paintings! Excited for the showcase.',
        hoursAgo(1)
      );
      insertComment.run(
        p3,
        parentUser.id,
        parentUser.name,
        'Parent',
        'The wooden world map activity is a huge favorite at home!',
        hoursAgo(12)
      );
    }

    if (teacherBaby && parentUser) {
      db.prepare('INSERT OR IGNORE INTO hub_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(p1, teacherBaby.id, nowIso);
      db.prepare('INSERT OR IGNORE INTO hub_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(p3, teacherBaby.id, nowIso);
    }
  }

  // 3. Seed sample Parent Notes if empty
  const notesCount = db.prepare('SELECT COUNT(*) AS cnt FROM hub_parent_notes').get() as { cnt: number };
  if (notesCount.cnt === 0 && parentUser) {
    const insertNote = db.prepare(
      `INSERT INTO hub_parent_notes (user_id, parent_name, child_and_studio, tag, message, acknowledged, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    );
    insertNote.run(
      parentUser.id,
      parentUser.name,
      'Amani Moshi · Baby Class',
      'Early Pickup',
      'Grandma will pick up Amani at 2:15 PM today after music circle.',
      new Date(Date.now() - 3 * 3600 * 1000).toISOString()
    );
    insertNote.run(
      parentUser.id,
      parentUser.name,
      'Zainab Kambona · Middle Class',
      'Garden Gear',
      'Left yellow rain boots in cubby #4 for Friday’s courtyard walk!',
      new Date(Date.now() - 6 * 3600 * 1000).toISOString()
    );
  }

  // 4. Seed explicit parent_students links for demo parent accounts if empty
  const linkCount = db.prepare('SELECT COUNT(*) AS cnt FROM parent_students').get() as { cnt: number };
  if (linkCount.cnt === 0) {
    const parent1 = db
      .prepare("SELECT id FROM users WHERE email = 'parent@msasani.ac.tz' LIMIT 1")
      .get() as { id: number } | undefined;
    const parent2 = db
      .prepare("SELECT id FROM users WHERE email = 'parent2@msasani.ac.tz' LIMIT 1")
      .get() as { id: number } | undefined;

    const insLink = db.prepare(
      `INSERT OR IGNORE INTO parent_students (user_id, student_id, relation, created_at)
       VALUES (?, ?, ?, ?)`
    );

    if (parent1) {
      // Tie Juma Moshi to 2 children across different classes
      const babyChild = db
        .prepare(
          `SELECT s.id FROM students s
           JOIN classes c ON c.id = s.class_id
           WHERE s.status = 'active' AND c.name = 'Baby Class'
           ORDER BY s.id LIMIT 1`
        )
        .get() as { id: number } | undefined;
      const middleChild = db
        .prepare(
          `SELECT s.id FROM students s
           JOIN classes c ON c.id = s.class_id
           WHERE s.status = 'active' AND c.name = 'Middle Class'
           ORDER BY s.id LIMIT 1`
        )
        .get() as { id: number } | undefined;
      if (babyChild) insLink.run(parent1.id, babyChild.id, 'Father', nowIso);
      if (middleChild) insLink.run(parent1.id, middleChild.id, 'Father', nowIso);
    }

    if (parent2) {
      // Tie Amina Kambona to 1 different child in Reception
      const receptionChild = db
        .prepare(
          `SELECT s.id FROM students s
           JOIN classes c ON c.id = s.class_id
           WHERE s.status = 'active' AND c.name = 'Reception'
           ORDER BY s.id LIMIT 1`
        )
        .get() as { id: number } | undefined;
      if (receptionChild) insLink.run(parent2.id, receptionChild.id, 'Mother', nowIso);
    }
  }

  // 5. Backfill full template fields on any existing monthly_reports created before template migration
  const blankReports = db
    .prepare(
      `SELECT mr.id, mr.student_id, mr.year, mr.month, mr.band,
              s.first_name, s.dob, c.name AS class_name, u.name AS teacher_name
       FROM monthly_reports mr
       JOIN students s ON s.id = mr.student_id
       JOIN classes c ON c.id = s.class_id
       LEFT JOIN users u ON u.id = c.teacher_id
       WHERE mr.area_numbers = ''`
    )
    .all() as Array<{
    id: number;
    student_id: number;
    year: number;
    month: number;
    band: 'EE' | 'ME' | 'AE' | 'BE';
    first_name: string;
    dob: string;
    class_name: string;
    teacher_name: string | null;
  }>;

  if (blankReports.length > 0) {
    const upd = db.prepare(
      `UPDATE monthly_reports
       SET child_age_label = CASE WHEN child_age_label = '' THEN ? ELSE child_age_label END,
           area_numbers = ?,
           area_language = ?,
           area_theme_science = ?,
           area_social_emotional = ?,
           area_physical_education = ?,
           area_healthcare = ?,
           area_arts_craft = ?,
           area_music = ?,
           class_target_expectations = CASE WHEN class_target_expectations = '' THEN ? ELSE class_target_expectations END,
           end_of_month_performance = CASE WHEN end_of_month_performance = '' THEN ? ELSE end_of_month_performance END,
           extraordinary_achievement = CASE WHEN extraordinary_achievement = '' THEN ? ELSE extraordinary_achievement END,
           teacher_name = CASE WHEN teacher_name = '' THEN ? ELSE teacher_name END,
           return_by_note = CASE WHEN return_by_note = '' THEN ? ELSE return_by_note END
       WHERE id = ?`
    );

    db.exec('BEGIN');
    try {
      for (const r of blankReports) {
        const monthNameUpper = new Date(r.year, r.month - 1, 1)
          .toLocaleDateString('en-US', { month: 'long' })
          .toUpperCase();
        const ageLabel = computeChildAgeLabel(r.dob, r.year, r.month);
        const tpl = buildDefaultTemplateFields(
          r.first_name,
          r.class_name,
          monthNameUpper,
          (['EE', 'ME', 'AE', 'BE'].includes(r.band) ? r.band : 'ME') as 'EE' | 'ME' | 'AE' | 'BE'
        );
        upd.run(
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
          r.teacher_name || 'Class Teacher',
          tpl.return_by_note,
          r.id
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

