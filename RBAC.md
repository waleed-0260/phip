# RBAC — Role-Based Access Control (PHIP)

This document explains how RBAC is implemented across the **Node/Express backend** and the
**Next.js frontend (BFF + server components)**, based on the last six RBAC commits.

---

## 1. Commit timeline (oldest → newest)

| # | Commit | What it added |
|---|--------|---------------|
| 1 | `5c07276` `feat(rbac): add central permission matrix and guard helpers` | Frontend `lib/permissions.ts`: the `Permission` union, `ROLE_PERMISSIONS` matrix, `can()`, `assertCan()`, `ForbiddenError`. `lib/types.ts` now re-exports `Role` from this single source of truth. |
| 2 | `58ec73a` `feat(rbac): add fresh-role permission guard with denial auditing` | Frontend `lib/auth/require.ts` (`requirePermission`, `UnauthorizedError`, two guard modes) and `lib/audit.ts` (audit client). Backend `POST /audit/events` endpoint + `auditController` + route registration in `index.js`. |
| 3 | `0c2f9b3` `feat(rbac): guard dashboard pages and add forbidden page` | Every dashboard page calls `requirePermission(...)`. Added `/dashboard/forbidden`. Replaced ad-hoc `session.role !== "admin"` checks on role pages. |
| 4 | `31f3269` `feat(rbac): enforce permissions in data layer` | Backend `constants/permissions.js` + `middleware/requirePermission.js`; all route files switched from role checks to permission checks; `authorizeRole.js` reduced to bootstrap-only. Frontend BFF catch-all route and `lib/server-api.ts` functions also guarded. |
| 5 | `7c95984` `feat(rbac): hide unauthorized dashboard navigation and actions` | Sidebar filters nav items with `can(role, item.permission)`. Buttons, links, cards and sections are conditionally rendered based on read/write permissions. |
| 6 | `413ca23` `finalizing RBAC` | Dashboard gains a "Recent patients" feed; `patientModel.listLinkedPatients()` supports `orderBy: 'created'` and selects `created_at`. Controller passes the new feed to the dashboard. |

Earlier foundation commits: `3f9987c` (roles + staff accounts + staff login UI) and `734163a`
(staff login validation). Those created the roles and the staff-login flow that RBAC builds on.

---

## 2. Roles and permissions

### Roles (`backend/constants/roles.js`)

- `admin`
- `doctor`
- `data_entry`

### Permissions (10 total, defined twice — once per stack)

`dashboard:view`, `patient:read`, `patient:write`, `record:read`, `record:write`,
`prescription:read`, `prescription:write`, `audit:read`, `roles:manage`, `hospital:manage`

### Matrix (identical in `frontend/my-app/lib/permissions.ts` and `backend/constants/permissions.js`)

| Permission | admin | doctor | data_entry |
|---|:---:|:---:|:---:|
| `dashboard:view` | ✅ | ✅ | ✅ |
| `patient:read` | ✅ | ✅ | ✅ |
| `patient:write` | ✅ | ❌ | ✅ |
| `record:read` | ✅ | ✅ | ❌ |
| `record:write` | ✅ | ✅ | ❌ |
| `prescription:read` | ✅ | ✅ | ❌ |
| `prescription:write` | ✅ | ✅ | ❌ |
| `audit:read` | ✅ | ❌ | ❌ |
| `roles:manage` | ✅ | ❌ | ❌ |
| `hospital:manage` | ✅ | ❌ | ❌ |

Interpretation:
- **admin** — full access.
- **doctor** — clinical work: read patients, read/write records and prescriptions. Cannot register
  patients, manage roles, view audit, or edit hospital profile.
- **data_entry** — registration only: read/write patients. Cannot see records or prescriptions.

`can(role, permission)` returns `false` for a missing role. Backend uses
`(ROLE_PERMISSIONS[role] || []).includes(permission)` (defensive); frontend uses direct lookup.

---

## 3. Where the role comes from ("fresh role")

The JWT deliberately does **not** contain the role (`backend/utils/token.js` signs only
`{ id, licenseNumber, staffId? }`).

- Hospital-owner login → no `staffId` → `protect` sets `req.role = 'admin'` (implicit bootstrap admin).
- Staff login (`/api/auth/staff/login`) → JWT carries `staffId` → on **every request** `protect`
  loads the staff row from the DB and sets `req.staff` + `req.role = staff.role`.

Consequences:
- Role changes take effect on the **next request, without re-login** (this is the promise made on
  the `/dashboard/forbidden` page).
- Deactivated/deleted staff are rejected immediately at `protect` (401).
- Frontend `getSession()` (`lib/server-api.ts:42`) calls `/api/auth/me`, which proxies to the
  backend, so the session's `role` is also fresh; React `cache()` memoizes it per request.
- `lib/auth.ts` still stores `role` in localStorage, but the UI gets its role from the server-side
  session passed by `app/dashboard/layout.tsx:21`, so localStorage cannot be trusted for access.

Token transport: `phip_token` cookie, `httpOnly`, `sameSite: lax`, `secure` in production
(`frontend/my-app/lib/auth-token.ts`).

---

## 4. The five enforcement layers

```
Browser request
  │
  ├─(1) UI visibility ───────── Sidebar / buttons / cards hidden via can()
  │
  ├─(2) Page guard ──────────── requirePermission(p, "page") → redirect /login or /forbidden
  │
  ├─(3) Server data guard ───── lib/server-api.ts functions require permissions before fetching
  │
  ├─(4) BFF guard ───────────── app/api/backend/[...path]/route.ts → 401 / 403 JSON
  │
  └─(5) API guard ───────────── express: protect → authorizeHospital → requirePermission(p) → 403
                                  └─ controller shapes response (e.g. hides counts)
```

Every layer is independent — bypassing the UI still hits the page guard, bypassing the page guard
still hits the BFF, and bypassing the BFF still hits the backend.

### Layer 1 — UI hiding (`7c95984`)

- `components/dashboard/Sidebar.tsx`: `NavItem` now has a `permission` field instead of
  `adminOnly`. `visibleNav = NAV.filter(item => can(role, item.permission))`.
- Patients list: "Register patient" hidden unless `patient:write`.
- Patient detail: edit/link, "New record", "New prescription" buttons; the whole "Medical records"
  and "Prescriptions" cards (and their add links) are conditional on read/write permissions.
- Records list: "New record" hidden unless `record:write`.
- Record detail: "Update record" / "Delete record" demo forms hidden unless `record:write`.
- Prescriptions list/detail: "Choose patient", "New prescription", and the delete card hidden
  unless `prescription:write`.

### Layer 2 — Page guards (`0c2f9b3`)

`lib/auth/require.ts` exports `requirePermission(permission, mode = "page", context?)`:

- `getSession()` → no session: `mode "page"` redirects to `/login`; `mode "action"` throws
  `UnauthorizedError` (→ 401).
- `!can(session.role, permission)`: calls `recordDenial(...)`, then either redirects to
  `/dashboard/forbidden` (page) or throws `ForbiddenError` (action → 403).
- Returns the session so callers can use `session.role` for UI decisions.

Page → permission mapping:

| Page | Permission |
|---|---|
| `/dashboard` | `dashboard:view` |
| `/dashboard/patients`, `/dashboard/patients/[id]` | `patient:read` |
| `/dashboard/patients/new`, `/[id]/edit` | `patient:write` |
| `/dashboard/patients/[id]/records/new`, `/dashboard/records/new`, `/dashboard/records`, `/dashboard/records/[id]` | `record:write` / `record:read` |
| `/dashboard/patients/[id]/prescriptions/new`, `/dashboard/prescriptions`, `/[id]` | `prescription:write` / `prescription:read` |
| `/dashboard/audit` | `audit:read` |
| `/dashboard/roles`, `/dashboard/roles/new` | `roles:manage` |
| `/dashboard/profile` | `hospital:manage` |

`/dashboard/forbidden` is a static 403 page with links back to the dashboard and login.

### Layer 3 — Server data functions (`31f3269`)

`lib/server-api.ts` replaced nearly all `requireSession()` calls with
`requirePermission(...)`: `getDashboard`, `getProfile`, `getPatients`, `getPatient`,
`getPatientDetail`, `getPatientRecords`, `getRecords`, `getRecord`, `getRecordDetails`,
`getPrescriptions`, `getPrescription`, `getAudit`, `getRoles`, `getStaffUsers`.

Extra fine-grained behavior:
- `getPatientDetail()` runs `patient:read`, then uses `can(session.role, "record:read")` /
  `"prescription:read"` to skip fetching subresources the role cannot see (returns empty arrays).
- `getPatient()` falls back to `{ records: 0, prescriptions: 0 }` when `counts` is absent.

### Layer 4 — BFF catch-all route (`31f3269`)

`app/api/backend/[...path]/route.ts` intercepts every client fetch to `/api/backend/...`.
`permissionFor(path, method)` inspects the path segments of
`/api/hospitals/:id/<resource>/:id/<subresource>`:

| Resource | Permission |
|---|---|
| `dashboard` | `dashboard:view` |
| `profile` | `hospital:manage` |
| `audit` | `audit:read` |
| `roles`, `users` | `roles:manage` |
| `records` | `record:read` / `record:write` (non-GET = write) |
| `prescriptions` | `prescription:read` / `prescription:write` |
| `patients` | `patient:read` / `patient:write`, but `/records` or `/prescriptions` subresources map to their own permissions |

It calls `requirePermission(permission, "action", { path })`, translating errors into JSON:
`UnauthorizedError → 401`, `ForbiddenError → 403 { message, permission }`. No redirect here —
this is an API, not a page.

### Layer 5 — Backend enforcement (`31f3269`)

`backend/middleware/requirePermission.js`:

```js
requirePermission('record:read')
  → can(req.role, permission) ? next()
  : recordDenial(req, permission) + res.status(403).json({ message, permission })
```

`backend/constants/permissions.js` mirrors the frontend matrix and exports
`PERMISSIONS`, `ROLE_PERMISSIONS`, `can()`.

Routes were converted from coarse role gates (`adminOnly`, `clinicalOnly`, `patientRegistration`,
`anyStaff`) to permission gates:

- `hospitalRoutes.js`: dashboard → `dashboard:view`; profile GET/PATCH → `hospital:manage`;
  records GET → `record:read`, POST/PATCH/DELETE → `record:write`; audit → `audit:read`.
- `patientRoutes.js`: patients GET → `patient:read`, POST/PATCH → `patient:write`; patient
  records/prescriptions → their own read/write permissions.
- `prescriptionRoutes.js`: no longer doctor-only at router level; per-route `prescription:*`.
- `hospitalUserRoutes.js`: roles/users GET/PATCH/DELETE → `roles:manage`; POST `/users` keeps
  `requireAdminOrBootstrap` so a brand-new hospital with zero staff can create its first user.

`authorizeRole.js` was reduced to only `requireAdminOrBootstrap`: it now uses
`can(req.role, 'roles:manage')`, allows the zero-staff bootstrap case, otherwise records a denial
and returns 403.

Controller-level hardening: `patientController.getPatient()` only computes `payload.counts` when
`can(req.role, 'record:read')`; other roles receive `{ records: 0, prescriptions: 0 }`.

---

## 5. Audit logging of denials

Frontend path: `requirePermission()` → `recordDenial(session, permission, path)` →
`POST /api/hospitals/:id/audit/events` with `action: "access.denied"` and details
(`permission`, `path`, `role`, staff id/name). Failures are only `console.error`-ed, so a logging
failure never blocks the access decision.

Backend path: `requirePermission` middleware and `requireAdminOrBootstrap` write the denial
server-side with `permission`, `role`, `staffId`, `staffName`, `path: req.originalUrl`, `method`,
and `timestamp`. Also fail-silent.

`auditController.createEvent` (`58ec73a`):
- whitelists `patient.viewed`, `record.viewed`, `prescription.viewed`, `access.denied`;
- requires `entityType`, sanitizes `entityId` to a positive integer or `null`;
- **overwrites** actor fields server-side (`actorId`, `actorName`, `role`, `timestamp`) so a client
  cannot spoof who performed the action;
- stores into `hospital_audit_logs` via `auditModel.log()`.

`auditRoutes.js` is mounted under `/api/hospitals/:hospitalId` with `protect` +
`authorizeHospital`. The audit log UI (`/dashboard/audit`, `audit:read`) reads via
`getAudit()` → `auditModel.listByHospital()`.

---

## 6. Finalizing commit details (`413ca23`)

- `hospitalController.getDashboard()` now also loads `patientModel.listLinkedPatients(hospitalId,
  { limit: 5, orderBy: 'created' })` and returns it as `recentPatients`.
- `patientModel.listLinkedPatients()` gained an `orderBy` option (`'visits'` default →
  `last_visit_at DESC`, `'created'` → `created_at DESC, id DESC`) and selects `p.created_at`.
- This gives the dashboard a role-appropriate recent activity feed; all users with
  `dashboard:view` can see it.

---

## 7. Good to know / possible improvements

- No automated RBAC tests were found in the repo — coverage comes from the layered checks only.
- `recordAuditEvent()` accepts `patient.viewed` / `record.viewed` / `prescription.viewed`, but
  nothing in the app calls it with those actions yet; only denials are recorded today.
- `POST /audit/events` is authenticated and hospital-scoped but has **no permission check**, so any
  authenticated staff could theoretically write events directly to the API. Actor identity is
  forced server-side, but the action itself is not restricted.
- Frontend `can()` indexes `ROLE_PERMISSIONS[role]` directly; an unexpected role string could throw.
  Backend already guards with `|| []`.
- The matrix is duplicated in TS and JS. They match today, but a shared generated source would
  prevent drift. A test that asserts both matrices are equal is a cheap safeguard.
- Changing a role takes effect immediately on the next backend request because the role is read
  from the DB, not from the JWT or localStorage.

---

## 8. Quick reference — key files

**Frontend**
- `frontend/my-app/lib/permissions.ts` — roles, permissions, matrix, `can`, `assertCan`, errors
- `frontend/my-app/lib/auth/require.ts` — `requirePermission` guard (page/action modes)
- `frontend/my-app/lib/audit.ts` — audit client + `recordDenial`
- `frontend/my-app/app/api/backend/[...path]/route.ts` — BFF permission mapping
- `frontend/my-app/lib/server-api.ts` — guarded data access functions + `getSession`
- `frontend/my-app/app/dashboard/forbidden/page.tsx` — 403 page
- `frontend/my-app/components/dashboard/Sidebar.tsx` — permission-filtered navigation

**Backend**
- `backend/constants/roles.js` — role names
- `backend/constants/permissions.js` — permission names + matrix + `can`
- `backend/constants/hospitalStatus.js` — hospital approval states + error codes
- `backend/middleware/auth.js` — `protect` (JWT → fresh role + hospital approval check)
- `backend/middleware/authorizeHospital.js` — tenant scoping
- `backend/middleware/requirePermission.js` — permission gate + denial audit
- `backend/middleware/authorizeRole.js` — `requireAdminOrBootstrap` (first staff) + `authorize(...roles)`
- `backend/routes/*.js` — per-route permission wiring
- `backend/routes/adminRoutes.js`, `backend/controllers/adminHospitalController.js` — platform admin API
- `backend/controllers/auditController.js`, `backend/routes/auditRoutes.js` — audit event API
- `backend/models/auditModel.js` — `hospital_audit_logs` persistence
- `backend/scripts/createAdmin.js` — seeds the first platform admin (`npm run db:create-admin`)

---

## 9. Hospital approval workflow (platform admin)

Hospitals are gated by an approval status stored on `hospitals.status`:

| Status | Meaning |
|---|---|
| `pending` | Set on registration. Cannot log in. |
| `approved` | Can log in and use the app. |
| `rejected` | Cannot log in; `rejection_reason` is shown to the owner. |

### Registration and login

- `POST /api/auth/register` always creates the hospital as `pending` and returns **no token**.
  Any client-supplied `status` is ignored.
- `POST /api/auth/login` (owner) and `POST /api/auth/staff/login` first verify the password, then
  check status. Bad credentials still return a generic `401`, so status is never leaked to an
  unauthenticated attacker.
  - `pending` → `403 { code: "HOSPITAL_PENDING_APPROVAL" }`
  - `rejected` → `403 { code: "HOSPITAL_REJECTED", rejectionReason }`
- `protect` re-checks status on **every** request, so an admin can revoke access to an
  already-logged-in hospital immediately (next request → 403).

### Platform admin identity (important)

The `admin` role on `hospital_users` is not a platform admin by itself, because every hospital
has an `admin` staff account. A **platform admin** is a staff-backed admin explicitly marked with
`hospital_users.is_platform_admin = TRUE`: `protect` must have loaded `req.staff`,
`req.role === 'admin'`, **and** `req.staff.is_platform_admin === true`.

Owner logins (no `staffId`) set `req.role = 'admin'` for bootstrap reasons; they have
`req.staff === null` and are therefore **not** platform admins. `middleware/authorizeRole.js`
`requirePlatformAdmin` enforces this:

```js
req.staff && req.role === 'admin' && req.staff.is_platform_admin === true
```

The first platform admin is created by `npm run db:create-admin` (see `scripts/createAdmin.js`),
which provisions an approved admin hospital and an admin `hospital_users` row from
`ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`, and sets `is_platform_admin = TRUE`. Run
`npm run db:init` first to apply migration `007_platform_admin.sql`.

### Admin endpoints

All routes require `protect` + `requirePlatformAdmin`:

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/auth/admin/login` | Email + password login (rate limited) |
| `GET` | `/api/admin/hospitals` | List/filter (`status`, `search`, `page`, `limit`) |
| `GET` | `/api/admin/hospitals/:hospitalId` | Detail |
| `PATCH` | `/api/admin/hospitals/:hospitalId/approve` | Approve (from `pending`/`rejected`) |
| `PATCH` | `/api/admin/hospitals/:hospitalId/reject` | Reject with `{ reason }` (from `pending`/`approved`) |

- Pagination: `offset = (page - 1) * limit`; response `{ hospitals, pagination: { total, page, limit, totalPages } }`.
- Transitions are validated: approving an `approved` hospital (or rejecting a `rejected` one)
  returns `409`; an invalid status filter returns `400`; reject requires a non-empty `reason`.
- Every decision sets `reviewed_by` (the admin staff id) and `reviewed_at`, writes a
  `hospital.approved` / `hospital.rejected` audit event, and clears `rejection_reason` on approve.

### Admin app

The `admin/` Next.js app talks to the API with `Authorization: Bearer <token>` (token kept in
`localStorage`), unlike the patient/hospital frontend which wraps the token in an httpOnly cookie
via its BFF. `FRONTEND_URL` and `ADMIN_URL` drive the backend CORS allow-list.
