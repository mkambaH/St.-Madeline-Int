# BUILD PROMPT — Pre-School Management System

**How to use this file**

- For a coding agent (Claude Code, Cursor, Windsurf, Codex, Devin): attach or paste the whole file as the task. It is self-contained — the agent needs no other context.
- For a chat-only assistant: paste **Part A** only. It is the compressed brief. Expect a weaker result.
- If your agent supports a plan-then-build mode, tell it to produce the plan first and wait for approval before writing code.
- Delete the swarm of "nice to have" features first. Every module you cut makes the first version more likely to survive contact with a real school.

---

# PART A — Compressed brief (paste-ready)

> Build a working pre-school management system for a single school in Tanzania. It must run locally with one command, store data in SQLite, and be usable by non-technical staff on a laptop browser.
>
> **Stack:** Python 3.11+, FastAPI, Jinja2 server-rendered templates, SQLite (stdlib `sqlite3`, no ORM required), ReportLab for PDFs, one hand-written CSS file. No Node, no build step, no cloud services, no external JS frameworks.
>
> **Modules:** children & guardians, daily class attendance, assessments per learning area, homework with per-child completion, monthly progress reports (printable PDF), fees with per-class structure + invoices + part payments + numbered PDF receipts, parent message outbox (SMS gateway stubbed), transport routes with driver manifest and boarding log, staff accounts with six access levels.
>
> **Access levels:** Owner (everything incl. finance), Admin (everything EXCEPT finance), Class Teacher (own class only), Teacher (subjects they teach), School Employee (read-only directory), Bus Driver (own route only). Finance permission is exclusive to Owner.
>
> **Grading:** pre-school developmental bands — EE Exceeding ≥80%, ME Meeting 65–79%, AE Approaching 50–64%, BE Beginning <50%.
>
> **Deliver:** seeded demo data (3 classes, ~35 children, one full term of activity), a README listing demo accounts, and a verification run proving every screen returns 200 and every role is correctly blocked. Stub SMS and mobile-money integrations but leave the seams obvious in code.

---

# PART B — Full specification

## 1. Product context

A pre-school in Dar es Salaam, Tanzania. Approximately 35–400 children, 3–8 classes, 8–20 staff. Currently run on exercise books, a WhatsApp group and an Excel file that only one person understands.

The system replaces four things: the attendance register, the marks book, the fee book, and the parent-communication scramble. It is **not** a school ERP and must not attempt to become one in v1.

**Language:** English UI. Swahili parent-facing message templates are acceptable but not required in v1.

**Critical success factor:** the class teacher must be able to mark a full register in under 90 seconds on a laptop. If that flow is slow, the system is dead regardless of feature quality. Optimise that path above all others.

**Currency:** TZS, displayed without decimals (`1,250,000`), with the `TZS` prefix only where the number sits alone.

## 2. Technical constraints

| Constraint | Requirement |
|---|---|
| Runtime | Python 3.11+; single `uvicorn` process |
| Storage | SQLite file, `school.db`, created and seeded automatically on first run |
| Rendering | Server-side Jinja2. No SPA, no client-side routing |
| Styling | One `static/app.css` file. System fonts only — no webfont downloads (schools have poor connectivity) |
| PDFs | ReportLab, generated server-side, served inline |
| Startup | `./run.sh` creates a venv, installs deps, serves on `0.0.0.0:8000` |
| Config | `SCHOOL_DEMO=1` enables demo login shortcuts; must default to `0` in any production guidance |
| Portability | Must run on a $300 laptop with no internet after install |

No Docker requirement. No Postgres. No Redis. No background workers. These are correct choices for one school and wrong choices for a SaaS — do not build for the SaaS case.

## 3. Roles and permissions — the exact matrix

Six roles. The permission set is the source of truth; navigation is derived from it, never hard-coded per page.

| Capability | Owner | Admin | Class Teacher | Teacher | School Employee | Bus Driver |
|---|---|---|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Children directory | ✓ | ✓ | own class | ✓ (read) | ✓ (read) | ✗ |
| Enrol / edit child | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Attendance | ✓ | ✓ | own class | ✗ | ✗ | ✗ |
| Assessments & scores | ✓ | ✓ | own class | subjects taught | ✗ | ✗ |
| Homework | ✓ | ✓ | own class | subjects taught | ✗ | ✗ |
| Monthly reports | ✓ | ✓ | own class | subjects taught | ✗ | ✗ |
| Fees & receipts | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Parent messages | ✓ | ✓ | own class | ✓ | ✗ | ✗ |
| Staff accounts | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Transport | ✓ | ✓ | ✗ | ✗ | ✗ | own route |

**Enforcement rules — non-negotiable:**

1. A permission check runs on **every** route, not just navigation rendering. Hiding a link is not security.
2. Class scoping is enforced at the data layer: a class teacher requesting `/attendance?class_id=<other class>` must receive 403, not an empty page.
3. A teacher's subject scope comes from a `teaching` table (user × class × subject). A teacher with no `teaching` rows sees nothing, not everything.
4. The driver's route scope is enforced on both the manifest read and the boarding-log write.
5. Denied access returns a 403 status code with a friendly in-app page — not a redirect to login, and not a stack trace.

**Design note to state in the README:** finance being exclusive to Owner creates a real operational bottleneck — the office cannot receipt a parent while the owner is away. Include a documented path to add a `bursar` role by granting one permission.

## 4. Domain rules

### 4.1 Academic structure

- Classes have a name, age group, room, and one class teacher.
- Learning areas are fixed in v1: **Numeracy, Literacy, Creative Arts, Social Skills**. Store as a constant list, not a table — a settings UI is v2.
- Terms have a name, year, start date, end date, and an `active` flag. Exactly one active term at a time.
- Attendance is recorded per child per calendar date, unique on `(student_id, date)`.

### 4.2 Attendance

- Statuses: `present`, `absent`, `late`, `sick`.
- The register screen defaults to today, is pre-filled with the last saved state, and saves in one POST of the whole class.
- Attendance percentage for any period = `(present + late) / all_marked * 100`. Absent and sick count against; unmarked days are excluded, never counted as absent.
- On save, any child marked `absent` or `sick` with no existing message for that date drafts a parent SMS into the outbox. It is **queued, never auto-sent**.
- Re-saving an existing register updates in place and must not duplicate the drafted messages.

### 4.3 Assessments and grading

- An assessment belongs to one class, one learning area, one term, has a name, a max score (default 20), and a date.
- Scores are capped at the max score on write; blanks mean "not assessed" and must not be stored as zero.
- Percentage = `score / max_score * 100`.
- Band mapping (used everywhere, defined once):

| Band | Label | Range |
|---|---|---|
| EE | Exceeding | ≥ 80% |
| ME | Meeting | 65–79.9% |
| AE | Approaching | 50–64.9% |
| BE | Beginning | < 50% |

- A child's monthly average is the mean of assessment percentages whose date falls inside that calendar month. It is **not** a weighted average and not term-to-date.

### 4.4 Homework

- Homework is set per class, with learning area, title, instructions, assigned date, due date.
- Setting homework creates one `pending` completion row per active child in the class.
- Statuses: `pending`, `done`, `partial`, `not done`.
- Completion percentage = `done / all rows for tasks due on or before today`.

### 4.5 Monthly reports

- One report per child per (year, month), unique constraint enforced.
- Generated by an explicit action per class per month — not automatically, so a teacher reviews before parents see anything.
- Fields: attendance %, average score, band, homework %, trend, teacher comment, generated date.
- **Trend** compares this month's average against the previous calendar month: `improving` if +3 points or more, `needs attention` if −3 or worse, otherwise `steady`. With no prior data, `steady`.
- The teacher comment is templated by band and appended with a trend clause. It must read like a human wrote it — no placeholders like `{name}` left in the output.
- Generation is idempotent: regenerating a month overwrites, never duplicates.
- Report output: an on-screen paper-style page and a one-page A4 PDF with school header, child details, four stat blocks, learning-area table, comment box, and two signature lines.

### 4.6 Fees

- Fee structures are defined per term **per class** (items: name, amount, optional flag).
- An invoice is per child per term, with numbered line items copied from the class structure at issue time. Line items are a snapshot — later structure edits must not mutate issued invoices.
- Payments are per invoice, partial allowed, each with method (`M-Pesa`, `Tigo Pesa`, `Airtel Money`, `Cash`, `Bank transfer`), reference, date, and a sequential receipt number.
- Balance = invoice total − sum of payments. Never store a balance column; always compute it.
- Recording a payment generates a PDF receipt and queues a parent SMS.
- Ledger screen shows billed / collected / outstanding, per-class collection bars, and a filterable child list sorted by largest balance.

### 4.7 Parent notifications

- Channels: SMS, WhatsApp, Email (only SMS wired in v1).
- Statuses: `queued`, `sent`, `failed`.
- Triggers: `Absence`, `Payment`, `Manual`.
- **Nothing auto-sends.** All messages land in an outbox for review, then release individually or in bulk.
- The gateway integration point must be a single function with a clear docstring naming what a real provider needs (sender ID, API key, delivery webhook). Do not scatter HTTP calls through the codebase.

### 4.8 Transport

- Routes have a name, driver, vehicle, capacity. Children are assigned to routes.
- The driver sees only their route: an ordered manifest with child name, class, guardian phone.
- Boarding and drop-off are logged per child per date with a timestamp; second tap on the same direction replaces the first.
- The office sees all routes and all logs.

## 5. Data model

Implement this schema. Column names may change; the relationships and constraints must not.

```sql
users(id, name, email UNIQUE, phone, role, password_hash, active, created_at)
sessions(token PK, user_id, created_at)
classes(id, name, age_group, teacher_id, room)
teaching(id, user_id, class_id, subject)
students(id, admission_no UNIQUE, first_name, last_name, dob, gender, class_id, status, enrolled_on, notes)
guardians(id, student_id, name, relation, phone, email, is_primary)
terms(id, name, year, start_date, end_date, active)
fee_items(id, term_id, class_id, name, amount, optional)
invoices(id, student_id, term_id, invoice_no UNIQUE, issued_on, due_on, total, created_at)
invoice_items(id, invoice_id, description, amount)
payments(id, invoice_id, student_id, amount, method, reference, paid_on, receipt_no UNIQUE, received_by)
attendance(id, student_id, class_id, date, status, note, recorded_by, UNIQUE(student_id, date))
assessments(id, term_id, class_id, subject, name, max_score, weight, assessed_on, created_by)
scores(id, assessment_id, student_id, score, comment, UNIQUE(assessment_id, student_id))
homework(id, class_id, subject, title, instructions, assigned_on, due_on, teacher_id)
homework_status(id, homework_id, student_id, status, note, UNIQUE(homework_id, student_id))
monthly_reports(id, student_id, year, month, attendance_pct, avg_score, band, homework_pct, trend, teacher_comment, generated_on, UNIQUE(student_id, year, month))
notifications(id, student_id, channel, recipient, subject, body, status, trigger, created_at, sent_at, created_by)
transport_routes(id, name, driver_id, vehicle, capacity)
route_students(id, route_id, student_id)
transport_logs(id, route_id, student_id, date, direction, at_time, recorded_by, UNIQUE(route_id, student_id, date, direction))
```

**Admission numbers** are issued sequentially on enrolment in the form `SP-<YEAR>-<number>`.

**Passwords:** PBKDF2-HMAC-SHA256, per-user salt, stored as `salt$hash`. Sessions are server-side rows keyed by a random token in an `HttpOnly` cookie. No JWT, no client-side session state.

## 6. Screens

Every screen below must exist and be reachable. Layout: fixed dark sidebar with role-filtered navigation, a top bar, then content.

| # | Route | Purpose | Key acceptance criteria |
|---|---|---|---|
| 1 | `GET /login` | Sign in; demo role shortcuts when demo mode on | Wrong password shows an inline error, does not reveal which field was wrong |
| 2 | `GET /` | Dashboard | Four KPIs (roll count, attendance rate, collected, outstanding) scoped by role; class table with attendance bars; absent list; largest balances (owner only); recent receipts; open homework |
| 3 | `GET /students` | Directory with search + class filter | Search matches first name, last name, or admission number; class filter applies on top; scoped to the viewer's classes |
| 4 | `GET /students/new`, `POST` | Enrol a child | Admission number auto-issued; guardian captured in the same form; redirect to the child's file with a success message |
| 5 | `GET /students/{id}` | Child file | Attendance %, average with per-area bands, homework count, fee balance (owner only), recent attendance, guardians, generated reports with PDF links |
| 6 | `GET /attendance` | Register | Class + date selectors; four-state segmented control per child; live summary strip; one save |
| 7 | `GET /assessments` | Assessment list | Shows scores entered vs expected, class average, band |
| 8 | `GET /assessments/new`, `POST` | Create assessment | Redirects straight into score entry |
| 9 | `GET /assessments/{id}` | Score entry | Numeric input bounded by max score; shows live percentage per row; blanks allowed |
| 10 | `GET /homework` | Homework list | Completion bar per task |
| 11 | `GET /homework/new`, `POST` | Set homework | Creates completion rows for the whole class |
| 12 | `GET /homework/{id}` | Track completion | One select per child; instructions panel alongside |
| 13 | `GET /reports` | Reports by class/month | Generate/refresh button per class per month |
| 14 | `GET /reports/{id}` | Report card view | Paper-style, print-friendly, no sidebar when printed |
| 15 | `GET /reports/{id}.pdf` | Report card PDF | Valid one-page A4 PDF, correct child name and month |
| 16 | `GET /fees` | Fee ledger | Billed/collected/outstanding KPIs, per-class bars, filterable list |
| 17 | `GET /fees/invoice/{id}` | Invoice + payment entry | Payment form pre-filled with the outstanding balance |
| 18 | `GET /fees/receipt/{id}.pdf` | Receipt PDF | Amount in words or large figure, invoice reference, balance after payment |
| 19 | `GET /notifications` | Outbox + compose | Queued/sent counts; per-message send; bulk release; compose to one child or a whole class |
| 20 | `GET /users` | Staff & access | List with role and class; create account; deactivate (block self-deactivation) |
| 21 | `GET /transport` | Route manifest | Driver sees own route only; board/drop buttons write timestamped logs |

**Design direction** (state this to the agent; do not let it default to a generic Bootstrap admin theme):

- Warm paper background, deep forest-green primary, amber accent — reads as an institution, not a SaaS product.
- Serif headings, sans body. Tight, information-dense tables.
- Numbers right-aligned and tabular.
- Colour encodes state only: green = healthy, amber = attention, red = problem. Never decoration.
- No emoji icons in the UI chrome. No gradients. No glassmorphism.
- The mobile breakpoint collapses the sidebar; desktop is the primary target.

## 7. Seed data

The system must be demo-able the moment it starts.

- 3 classes: Baby Class (3–4), Middle Class (4–5), Reception (5–6).
- ~35 children spread across classes, each with at least one guardian with a plausible Tanzanian phone number.
- One active term with dates in the current school year.
- Fee structure per class: Tuition, Meals, Development fund (optional), Transport (optional).
- One invoice per child; roughly 55% fully paid, 30% partial, 15% unpaid.
- One full term of weekday attendance with realistic distribution (≈84% present, 8% absent, 5% late, 3% sick).
- Two assessment rounds across all four learning areas for every class.
- Five homework tasks per class with mixed completion.
- Monthly reports for the last two months.
- One transport route with a driver and nine children.
- A handful of sent notifications so the outbox is not empty.

Use a fixed random seed so the demo is reproducible.

## 8. Verification — the agent must do this, not claim it

Before declaring done, the agent runs and reports actual output for:

1. **Cold start:** delete the database, start the app, confirm seeding succeeds and the login page renders.
2. **Route sweep:** authenticated request to every route in section 6, reporting status code and byte size. All must be 200 (PDFs: `application/pdf`, non-trivial size).
3. **Role sweep:** for each role, request a permitted route (expect 200) and a forbidden one (expect 403). Minimum set:

| Role | Allowed (200) | Forbidden (403) |
|---|---|---|
| Class teacher | `/students` | `/fees` |
| Bus driver | `/transport` | `/fees`, `/attendance` |
| School employee | `/students` | `/attendance` |
| Teacher | `/assessments` | `/attendance` |

4. **Cross-class attempt:** a class teacher requesting a register for a class they do not own gets 403.
5. **PDF integrity:** `pdftotext` on the generated report card must show the correct child name, month, and learning areas.
6. **Idempotency:** generating the same monthly report twice leaves exactly one row.
7. **Score capping:** submitting 999 for a 20-mark assessment stores 20.

Report failures honestly. A route returning 500 is not "minor" — it is an unfinished feature.

## 9. Traps this specification was written to avoid

These are real failures encountered building this exact system. Address each explicitly.

1. **Route ordering with dotted paths.** A `{id}` route registered before `{id}.pdf` swallows the PDF request and returns a 422. Register the more specific pattern first, and verify the PDF endpoint separately — do not assume it works because the page does.
2. **User resolution drift.** If the permission guard and the template renderer resolve the current user by different paths, you get a NoneType crash in the layout instead of an auth check. One resolver function, used by both.
3. **Key naming between layers.** The report PDF consumed `count` while the query produced `n`, producing a 500 that only appeared on download. Give every query result a documented shape; test the PDF as its own endpoint.
4. **Stored balances.** Computing balances in a column means they go stale after every payment. Always aggregate from payments.
5. **Auto-sending notifications.** Bulk SMS to parents is irreversible and expensive. Queue everything; make release an explicit human action.
6. **Counting unmarked days as absence.** Inflates absence rates and causes parent confrontations. Exclude unmarked days from the denominator.
7. **Regenerating reports creating duplicates.** Enforce the unique constraint and upsert.
8. **Storing blanks as zero scores.** Drags averages down and mislabels children as "Beginning". Skip blanks.
9. **Editing a fee structure mutating issued invoices.** Snapshot line items at issue.
10. **Demo mode reaching production.** Make it an explicit environment flag, default off in deployment docs, and print a visible banner on the login page when it is on.

## 10. Explicit non-goals for v1

Do not build these. Listing them prevents scope creep.

- Payroll, HR, staff attendance
- Timetabling, lesson planning
- Library, inventory, canteen
- Multi-school tenancy, per-school branding, billing
- Parent mobile app or parent login portal
- Real SMS, WhatsApp, or email delivery
- Mobile money integration or automated reconciliation
- Accounting ledgers, tax, statutory reporting
- Offline-first sync
- Reporting dashboards beyond those specified

## 11. Stubs — build the seam, not the feature

| Feature | What to build | What to leave |
|---|---|---|
| SMS | Outbox, statuses, trigger drafts, a `send()` function | Real HTTP call. Docstring must name what a provider needs: sender ID, API key, delivery callback |
| Mobile money | Payment method field + reference capture | Collection API. Note that real reconciliation is by webhook, not manual entry |
| Parent portal | Nothing | Note in README as the natural next module |
| Backups | A documented `sqlite3 .backup` command | Scheduled job |

## 12. Deliverables

1. Working source tree, runnable with `./run.sh`.
2. `README.md` containing: what it does, how to run, demo accounts table, the permission matrix, **a plain list of what is stubbed**, and the honest limitation that SQLite is right for one school and wrong for many.
3. `requirements.txt` with pinned-compatible ranges.
4. Seeded demo database on first run.
5. The verification report from section 8, with real command output.
6. Two sample PDFs committed as artefacts: one report card, one receipt.

## 13. Definition of done

- [ ] Cold start works on a clean machine with only Python installed
- [ ] All 21 screens return 200 for the owner
- [ ] All eight role/route checks in section 8 return the expected status
- [ ] Cross-class access returns 403
- [ ] Both PDFs open and contain correct data
- [ ] Monthly report generation is idempotent
- [ ] Score capping enforced
- [ ] Register for a 35-child class saves in one request and is re-editable
- [ ] Payment posts a receipt and queues exactly one SMS
- [ ] README states every stub plainly
- [ ] No secrets, API keys, or real personal data in the repo

## 14. If you extend this

Order of value, highest first:

1. **Real SMS gateway.** The single highest-value addition for a school. Needs an aggregator account and a registered sender ID — weeks of paperwork, one function of code.
2. **Parent read-only portal.** Reports and receipts without a phone call. Raises retention more than any internal feature.
3. **Term roll-over.** Promote classes, copy fee structures, archive the year. Without it, year two is manual.
4. **Bulk import from Excel.** Schools arrive with a spreadsheet. Meet them there.
5. **Postgres migration.** Only when a second campus appears. Do it before tenancy, not after.

Each of these is a separate build. Do not let them into the first one.

---

*Specification derived from a working implementation. The traps in section 9 are not hypothetical — they are the failures that surfaced during the build.*
