# St. Madeleine International — School Management System

A focused, single-school management system for **St. Madeleine International** ([Instagram `@st.madeleineinternational`](https://www.instagram.com/st.madeleineinternational/)) in Dar es Salaam, Tanzania. It replaces paper attendance registers, marks books, fee books, and ad-hoc parent WhatsApp scrambles with a fast, role-scoped web application backed by SQLite.

## Running Locally

```bash
npm install
npm run dev
```

The server binds to `0.0.0.0:3000`, automatically creates and seeds `school.db` on first run if missing or empty, and serves both the API and frontend UI.

For production builds:

```bash
npm run build
SCHOOL_DEMO=0 NODE_ENV=production npm start
```

> **Important:** Set `SCHOOL_DEMO=0` in production so demo role shortcuts and password hints are disabled on the login screen.

## Demo Accounts (when `SCHOOL_DEMO=1`)

All seeded accounts share the demo password `Demo@2026`.

| Name | Email | Role | Scope |
|---|---|---|---|
| Grace Mbeki | `owner@msasani.ac.tz` | Owner | Full access including fees & receipts |
| Josephat Kileo | `admin@msasani.ac.tz` | Admin | All operations except fees & receipts |
| Amina Hassan | `baby@msasani.ac.tz` | Class Teacher | Baby Class (3–4 years) only |
| Neema Shayo | `middle@msasani.ac.tz` | Class Teacher | Middle Class (4–5 years) only |
| Beatrice Mollel | `reception@msasani.ac.tz` | Class Teacher | Reception (5–6 years) only |
| Emmanuel Nyerere | `teacher@msasani.ac.tz` | Teacher | Assigned subjects (`Numeracy`, `Creative Arts` in Middle & Reception) |
| Asha Mwangi | `staff@msasani.ac.tz` | School Employee | Read-only children directory |
| Hassan Bakari | `driver@msasani.ac.tz` | Bus Driver | Route A · Msasani – Mikocheni only |

## Role & Permission Matrix

| Capability | Owner | Admin | Class Teacher | Teacher | School Employee | Bus Driver |
|---|---|---|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Children directory | ✓ | ✓ | Own class | ✓ (read) | ✓ (read) | ✗ |
| Enrol / edit child | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Attendance | ✓ | ✓ | Own class | ✗ | ✗ | ✗ |
| Assessments & scores | ✓ | ✓ | Own class | Subjects taught | ✗ | ✗ |
| Homework | ✓ | ✓ | Own class | Subjects taught | ✗ | ✗ |
| Monthly reports | ✓ | ✓ | Own class | Subjects taught | ✗ | ✗ |
| Fees & receipts | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Parent messages | ✓ | ✓ | Own class | ✓ | ✗ | ✗ |
| Staff accounts | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Transport | ✓ | ✓ | ✗ | ✗ | ✗ | Own route |

### Design Note: Adding a `bursar` Role

Finance (`fees`) is intentionally restricted to **Owner** in v1. In daily school operations, this creates a bottleneck when the owner is off-campus and a parent needs a fee receipt. To add a dedicated `bursar` role without modifying route guards:

1. Add `'bursar'` to the `Role` union and `ROLE_LABELS` in `server/domain.ts`.
2. Add `bursar: ['dashboard', 'students.read', 'fees', 'notifications']` to `ROLE_PERMISSIONS` in `server/domain.ts`.

All routes and navigation items derive strictly from `ROLE_PERMISSIONS`.

## What Is Stubbed in v1

- **SMS Gateway (`sendNotification` in `server/domain.ts`)**: All absence, payment, and manual parent messages land in the `notifications` table with status `queued`. Nothing auto-sends. Releasing messages calls the single `sendNotification()` stub function, which documents the required real-provider integration (registered TCRA Sender ID, API key/secret, E.164 `+255` formatting, and delivery webhook callback).
- **Mobile Money Collection & Reconciliation**: Payments capture method (`M-Pesa`, `Tigo Pesa`, `Airtel Money`, `Cash`, `Bank transfer`) and manual transaction reference. Real automated reconciliation requires a payment aggregator webhook.
- **Parent Portal**: Not built in v1. Parents receive PDF report cards and receipts from the school office; a read-only parent portal is the natural v2 extension.
- **Automated Backups**: No scheduled backup job in v1. Back up the SQLite database safely while running with:
  ```bash
  sqlite3 school.db ".backup 'school-backup.db'"
  ```

## Architecture Limitation

SQLite (`school.db`) is an ideal zero-ops database for **one single pre-school**. It is not intended for multi-campus or multi-tenant SaaS hosting; if a second campus is added, migrate to PostgreSQL before adding multi-tenancy.
