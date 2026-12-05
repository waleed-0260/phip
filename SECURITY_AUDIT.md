# PHIP Security Audit — OWASP Top 10:2025

- **Target:** `phip` monorepo — `backend/` (Express 5 + PostgreSQL), `frontend/my-app/` (Next.js BFF), `admin/` (Next.js console)
- **Audit type:** Static, white-box, defensive review of tracked source plus the untracked working tree
- **Scope:** Authentication, authorization/tenant isolation, share-request data flow, patient records/prescriptions, secrets, configuration, dependencies, logging
- **Method:** Manual code review of all routes/controllers/models/middleware/utils/init SQL, dependency audits (`npm audit`), git ignore/tracking checks
- **Not tested:** Live exploitation, TLS/hosting configuration, CI/CD pipeline — see _Needs manual verification_
- **Status:** the initial review was static; batch-1 fixes were subsequently applied — see §7. No real secret values or patient data are reproduced in this report; sensitive values are redacted or described.

> Health-data note: PHI (identity, national-ID hashes, diagnoses, prescriptions) plus authentication material is involved. Where a flaw exposes or corrupts this data, severity is elevated relative to a generic web app.

---

## 1. Summary

| OWASP 2025 category | Findings | Worst severity |
|---|---:|---|
| A01 Broken Access Control | 8 | **Critical** |
| A02 Security Misconfiguration | 3 | **High** |
| A03 Software Supply Chain Failures | 1 | Medium |
| A04 Cryptographic Failures | 4 | **High** |
| A05 Injection | 0 | — |
| A06 Insecure Design | 2 | Medium |
| A07 Authentication Failures | 5 | **High** |
| A08 Software or Data Integrity Failures | 1 | Medium |
| A09 Security Logging & Alerting Failures | 2 | **High** |
| A10 Mishandling of Exceptional Conditions | 0 | — |
| **Total** | **26** | **2 Critical / 10 High / 12 Medium / 2 Low** |

Severity legend: **Critical** = unauthenticated or trivially reachable cross-tenant PHI breach / full platform takeover. **High** = authenticated cross-tenant PHI exposure, credential compromise, or broad data integrity loss. **Medium** = meaningful exposure/abuse requiring specific conditions or lower-value data. **Low** = hardening / defense-in-depth.

---

## 2. Findings

### Critical

---

#### PHIP-001 — A01 Broken Access Control — **Critical**
**Share-request grants are hospital-pair scoped, not patient scoped, and access is bidirectional**

- `backend/models/shareRequestModel.js:9-19` — `activePartnerHospitalsSql()` selects every hospital that has **any** approved, unexpired share with the current hospital. It never filters on `patient_id`.
- `backend/models/patientModel.js:88-111` — `getAccessiblePatient()` uses it at line 89 and the access predicate at line 104.
- `backend/models/patientModel.js:196-214` — `buildListConditions()` uses it at lines 201-211, so the default patient list includes all patients of every "partner" hospital.
- `backend/models/prescriptionModel.js:134-141` — `ACCESSIBLE_CONDITIONS` allows any prescription whose `hospital_id` is in the partner set.
- `backend/models/prescriptionModel.js:175-193` — `findAccessibleById()` also allows any prescription of a partner by id, with **no patient context at all**.
- `backend/controllers/prescriptionController.js:75-87` — `createForPatient()` resolves the patient through `getAccessiblePatient()` and then writes a prescription.

The schema proves the intended granularity is per patient: `backend/init/003_data_share_requests.sql:4` declares `patient_id UUID NOT NULL`, and the partial index at `:39-41` is keyed on patient + requesting + owner hospitals.

```js
// shareRequestModel.js:9-19
SELECT DISTINCT CASE
  WHEN r.requesting_hospital_id = $1 THEN r.owner_hospital_id
  ELSE r.requesting_hospital_id
END AS hospital_id
FROM data_share_requests r
WHERE (r.requesting_hospital_id = $1 OR r.owner_hospital_id = $1)
  AND r.status = 'approved' AND r.expires_at > NOW()
```

**Exploit**
1. Hospital A is linked to one patient X who is also linked to Hospital B, and gets a share for X approved (or already has any approved share with B).
2. `GET /api/hospitals/A/patients` now lists **every patient linked to B** (name, PHIP ID, DOB, gender) via the shared branch.
3. `GET /api/hospitals/A/patients/<any B patient>/prescriptions` returns B's prescriptions for that patient with full diagnosis/notes/items.
4. `GET /api/hospitals/A/prescriptions/<sequential id>/shared` reads any B prescription by enumerating ids.
5. `POST /api/hospitals/A/patients/<B patient>/prescriptions` writes into B's patient.
6. Because the join is symmetric, B's approval also grants A's patients to B (without B requesting them).

This violates the stated rules "patients can access only their own data" and "cross-hospital access goes through request → accept/reject".

**Fix (recommended)**
Make the predicate **directional and per-patient**, and stop granting access based on hospital pairs:

```sql
-- Access exists only when :current is the requester and the owner is the issuing hospital,
-- for THIS patient, with a live approved grant.
EXISTS (
  SELECT 1
  FROM data_share_requests r
  WHERE r.requesting_hospital_id = $currentHospital
    AND r.owner_hospital_id      = p.hospital_id
    AND r.patient_id             = p.patient_id
    AND r.scope = 'prescriptions'
    AND r.status = 'approved'
    AND r.expires_at > NOW()
)
```

Apply it in `ACCESSIBLE_CONDITIONS` (`prescriptionModel.js:134-141`), `findAccessibleById` (`:175-193`, by joining through `p.patient_id`), and `getAccessiblePatient`/`buildListConditions` (`patientModel.js:88-111, 196-214`). Remove the shared branch from `listLinkedPatients` entirely — a requester must already have a link to request a share (`shareRequestController.js:76-83`). Add regression tests: a grant for patient X must not expose patient Y at the same hospital, and the owner must not gain access to the requester's prescriptions.

---

#### PHIP-002 — A01 Broken Access Control — **Critical**
**Any hospital admin staff account can use the platform-admin API**

- `backend/routes/adminRoutes.js:8` — `router.use(protect, authorize('admin'))`.
- `backend/middleware/authorizeRole.js:25-39` — `authorize('admin')` only checks `req.staff && allowed.includes(req.role)`.
- `backend/middleware/auth.js:49-59` — any token with `staffId` loads that staff row; role comes from the staff record.
- `backend/controllers/authController.js:359-397` — `adminLogin` authenticates via `findAdminByEmail` and issues a normal staff token.
- `backend/models/hospitalUserModel.js:30-42` — `findAdminByEmail` filters only `role = 'admin' AND status = 'active'`; it does **not** require the platform-admin hospital.

Every hospital is required to have an `admin` staff member (bootstrap in `authorizeRole.js:5-23`), so **every hospital holds a credential that satisfies `authorize('admin')`**. `RBAC.md:309-316` claims this separation prevents non-platform admins, but the check never verifies the account belongs to the platform-admin tenant.

**Exploit**
A hospital administrator logs into `admin/` (or calls the API directly) with their own hospital email/password:
- `GET /api/admin/hospitals` — enumerate all hospitals and their status/metadata.
- `PATCH /api/admin/hospitals/:id/approve` / `.../reject` — approve or reject competitor hospitals, or re-enable a previously rejected hospital.

**Fix (recommended)**
Introduce an explicit platform-admin identity and require it in both places:

```sql
ALTER TABLE hospital_users ADD COLUMN is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE;
-- set TRUE only in scripts/createAdmin.js
```

```js
// hospitalUserModel.findAdminByEmail
AND role = 'admin' AND status = 'active' AND is_platform_admin = TRUE

// authorizeRole.authorize('admin') — or a dedicated requirePlatformAdmin
if (req.staff && req.staff.is_platform_admin && req.role === 'admin') return next();
```

Ensure `PUBLIC_COLUMNS` never leaks `is_platform_admin` unnecessarily. Alternatively use a separate `platform_admins` table and sign a distinct token type/audience for admin sessions.

---

### High

---

#### PHIP-003 — A01 Broken Access Control — **High**
**Any approved hospital can silently link to an arbitrary existing patient by guessing a CNIC**

- `backend/models/patientModel.js:159-180` — when the national-ID HMAC collides, the existing patient is returned and a `hospital_patients` link is inserted with `ON CONFLICT DO NOTHING`.
- `backend/controllers/patientController.js:85-156` — `createOrLinkPatient` returns `200` "Patient linked" with the patient's public fields, plus `already_existed: true`.
- `backend/utils/validators.js` national-ID normalization is deterministic, so the same CNIC always maps to the same HMAC.

**Exploit**
An approved hospital submits CNICs in bulk. A `200 + already_existed` response confirms the person exists in PHIP; the response includes PHIP ID, name, DOB, gender, city (subject to `publicPatient` hiding sensitive fields). The attacker becomes "linked" to the patient, which also enables share requests and prescription creation against that patient. This is patient enumeration and unauthorized association, with data-integrity impact.

**Fix (recommended)**
Do not auto-link an existing identity on registration. Require an explicit, auditable "link existing patient" flow with patient-informed consent or owner-hospital confirmation, rate-limit it, and never reveal existence/fields in the collision response (return a neutral "record submitted for verification"). Consider a separate endpoint and per-hospital quotas. Log attempts and alert on high collision rates.

---

#### PHIP-004 — A01 Broken Access Control — **High**
**Dashboard exposes clinical record text and audit logs to roles that lack `record:read`/`audit:read`**

- `backend/controllers/hospitalController.js:42-75` — the response includes `recentRecords` (line 57) and `recentActivity` (line 63).
- `backend/models/recordModel.js:31-55` — `listByHospital` returns `patient_name`, `patient_identifier`, `record_type`, and **`description`** (clinical free text).
- `backend/models/auditModel.js:41-55` — returns audit rows with `details` (which include patient names/PHIP IDs from `patientController.js:134-144`).

`dashboard:view` is available to all staff, including `data_entry`, while `record:read` and `audit:read` are restricted (`RBAC.md:55-56`). The dashboard therefore leaks PHI and audit metadata past the permission model.

**Exploit**
A `data_entry` user loads the dashboard and reads the 5 most recent records' descriptions and 5 audit events, despite being denied `/records` and `/dashboard/audit`.

**Fix (recommended)**
Gate each dashboard section by its real permission: only include `recentRecords` when `can(req.role,'record:read')` and `recentActivity` when `can(req.role,'audit:read')`. Return aggregate stats otherwise. Do not send audit `details` through the dashboard endpoint.

---

#### PHIP-005 — A02 Security Misconfiguration — **High**
**Full live database dump with PHI and password hashes is in the working tree and not gitignored**

- `backend/phip.sql` — 58,995-byte `pg_dump` containing `COPY public.*` for `patients`, `hospital_users`, `hospitals`, `prescriptions`, `prescription_items`, `hospital_records`, `hospital_audit_logs`, `hospital_patients`, `data_share_requests`, `hospital_password_resets` (`backend/phip.sql:495,505,570,579,611,635,644,662,686,712`).
- `git status --porcelain` → `?? backend/phip.sql` (untracked).
- `git check-ignore -v backend/phip.sql` → **no match**; `backend/.gitignore` has no `*.sql` rule.
- The dump includes bcrypt hashes and PHI (names, DOB, phone, national-ID HMACs) — exact values intentionally not reproduced here.

**Exploit / risk**
One `git add -A` commits real patient data and crackable credential hashes to history. If pushed or shared, PHI is exposed permanently and offline password cracking becomes possible. Untracked-but-present also means it can leak via backups, archives, or AI/dev tooling.

**Fix (recommended)**
Delete the dump from the working tree after moving it to encrypted, access-controlled storage. Add to `backend/.gitignore`:

```gitignore
*.sql
!init/*.sql
```

or a dedicated `dumps/` directory that is ignored. Add a pre-commit secret/PII scanner (e.g., gitleaks) and verify the file was never committed (`git log --all -- backend/phip.sql`). If any environment used these credentials, rotate the bcrypt-protected accounts and DB credentials.

---

#### PHIP-006 — A02 Security Misconfiguration — **High**
**CORS fails open to any origin with credentials when URLs are unset**

- `backend/index.js:20-34` — `allowedOrigins` filters out unset values; the origin callback returns `true` whenever `allowedOrigins.length === 0`, with `credentials: true`.
- `README.md:71-75` explicitly documents "When both are unset the API allows any origin".

```js
if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
  return callback(null, true);
}
```

**Exploit**
A deployment that forgets `FRONTEND_URL`/`ADMIN_URL` reflects any `Origin` while allowing credentialed requests. A malicious site visited by a logged-in admin/staff user can call the API with the victim's cookies/Authorization and read responses (subject to other controls). It also widens the blast radius of any future cookie-based auth flaw.

**Fix (recommended)**
Fail closed: allow `origin === undefined` only for non-browser/server-to-server requests, and if the allowlist is empty, reject all browser origins (or throw at startup in production). Add an explicit `NODE_ENV === 'production'` guard that refuses to boot without `FRONTEND_URL` and `ADMIN_URL`.

---

#### PHIP-007 — A07 Authentication Failures — **High**
**No rate limiting on hospital/staff login; existing limiters are bypassable via spoofed `X-Forwarded-For`**

- `backend/routes/authRoutes.js:99-101` — `/register`, `/login`, `/staff/login` have **no limiter**.
- `backend/routes/authRoutes.js:29-76` — OTP/reset/admin limiters key on `req.ip` (`keyGenerator: (req) => ipKeyGenerator(req.ip)`).
- `backend/index.js:18` — `app.set('trust proxy', 1)`.
- `frontend/my-app/app/api/auth/hospital/forgot-password/route.ts:12-15` and `.../send-code/route.ts:10-13` — the BFF forwards the **client-supplied** `x-forwarded-for`/`x-real-ip` to the backend.
- Similar pass-through exists in the reset-password and verify-code proxies.

**Exploit**
1. Credential stuffing/brute force `/api/auth/login` (license number) and `/api/auth/staff/login` (email) without any throttle.
2. For OTP/forgot/reset/admin-login, rotate the `X-Forwarded-For` header per request so each attempt gets a fresh rate-limit bucket, defeating the IP limiters.

**Fix (recommended)**
- Add dedicated limiters to `/login`, `/staff/login`, and `/register`, with both IP and account keys (e.g., `licenseNumber`/`email`, normalized and hashed).
- Stop trusting client-supplied forwarding headers at the BFF; either drop them or set them from `request.ip`/the platform's trusted proxy chain.
- On the backend, `trust proxy` to the exact known proxy hop count/IPs, not a blanket `1`, and consider `express-rate-limit`'s `ipKeyGenerator` on the connection address only for security limits.
- Add progressive lockout/backoff and alert on repeated failures.

---

#### PHIP-008 — A07 Authentication Failures — **High**
**Seven-day JWTs with no server-side revocation/logout and no algorithm pinning**

- `backend/utils/token.js:14-16` — tokens default to `7d` and are stateless.
- `backend/middleware/auth.js:16` — `jwt.verify(token, process.env.JWT_SECRET)` with no `algorithms` restriction.
- `frontend/my-app/app/api/auth/logout/route.ts:4-7` — logout only clears the cookie client-side.
- `frontend/my-app/lib/auth-token.ts:3-10` — cookie `maxAge` is 7 days.
- There is no backend logout/revocation endpoint or token version check (only `password_changed_at` invalidation at `auth.js:23-30`).

**Exploit**
A stolen/leaked token remains usable for up to 7 days. Logout, device loss, or suspected compromise cannot be remediated without changing the password. Algorithm confusion risk exists if the secret is ever used with multiple algorithms.

**Fix (recommended)**
Pin `algorithms: ['HS256']` on verify. Shorten access-token lifetime and add refresh/rotation, or add a server-side `token_version`/session table checked in `protect` so logout and "revoke all sessions" take effect immediately. Bind tokens to a session id and support per-staff revocation. Add an audit event on logout/revocation.

---

#### PHIP-009 — A07 Authentication Failures — **High**
**Default credentials are published, and the real admin password sits in `.env`**

- `README.md:31-44` documents a concrete default `ADMIN_PASSWORD` (value redacted here; see the README).
- `README.md:77-83` documents a single shared demo password for all seeded hospitals (value redacted here; see the README).
- `backend/.env:10` holds the live `ADMIN_PASSWORD` (redacted).
- `backend/scripts/createAdmin.js` reads these values and (re)sets the admin password.

**Exploit**
Any deployment seeded with defaults is trivially taken over. Because `adminLogin` currently accepts any hospital admin (PHIP-002), an attacker can also target staff admin accounts with the published demo password. Demo credentials in a public README are immediately actionable.

**Fix (recommended)**
Remove concrete passwords from `README.md`; require a strong, unique admin password on first boot (e.g., generate and print once, or require an env var with no default and reject known-weak values). Do not run demo seeding in production. Rotate the current admin credentials. Add a startup check that refuses default/known passwords in production.

---

#### PHIP-010 — A09 Security Logging & Alerting Failures — **High**
**Authentication and PHI-access events are not logged or alerted**

- `backend/controllers/authController.js:210-397` — login/staffLogin/adminLogin/register emit no audit records on success or failure.
- `backend/controllers/patientController.js`, `prescriptionController.js`, `hospitalController.js` — reads are not logged; only share actions use `utils/shareAudit.js`.
- No alerting/retention configuration exists; only denial auditing (`middleware/requirePermission.js`) and `console.error` in places.

**Exploit**
Brute force (PHIP-007), credential stuffing, PHIP-001 cross-tenant enumeration, and admin-API abuse (PHIP-002) are invisible. There is no way to reconstruct who viewed which patient or to trigger alerts on anomalous access — a compliance failure for medical data.

**Fix (recommended)**
Emit structured audit events for: login success/failure (with IP/UA and account key), admin login, token revocation, patient/record/prescription reads (id + actor + tenant), share create/approve/revoke, and admin approvals. Store append-only, ship to a SIEM, and alert on failure spikes, impossible travel, cross-tenant denials, and bulk patient listing. Define retention consistent with local health-privacy rules.

---

#### PHIP-011 — A04 Cryptographic Failures — **High**
**Weak/short JWT secret and live secrets in `.env`**

- `backend/.env:22` — `JWT_SECRET` (redacted) is short (~20 chars) for an HMAC signing key.
- `backend/.env:29` — live `SMTP_PASS` (Gmail app password, redacted).
- `backend/.env:15,10` — DB and admin passwords (redacted).
- `backend/middleware/auth.js:16` — no algorithm restriction (see PHIP-008).
- `.env` is correctly gitignored (`backend/.gitignore:33-35`) and was not committed; risk is operational (machine compromise, backups, sharing).

**Exploit**
A short HS256 secret is amenable to offline guessing if any token is captured. Leaked SMTP app-password enables email abuse/spoofing; leaked DB credentials enable direct PHI access.

**Fix (recommended)**
Rotate all secrets. Use a 256-bit random JWT signing key (e.g., `openssl rand -base64 48`) and store it in a secret manager, not a plaintext file. Use app-specific, revocable SMTP credentials. Pin `HS256`. Rotate DB credentials and enforce least-privilege DB roles. Add secret scanning in CI. Never reproduce real values in docs.

---

#### PHIP-012 — A03 Software Supply Chain Failures — **High**
**Unused/suspicious backend packages plus a critical dev-dependency advisory**

- `backend/package.json:20` — `"env": "^0.0.2"`; `:24` — `"middleware": "^1.0.0"`. Neither is required anywhere in `backend/` (no `require('env')`/`require('middleware')`).
- Generic, unmaintained-looking package names are high-value typosquat/supply-chain targets and still execute install scripts.
- `npm audit --prefix frontend/my-app` reports 1 **critical** (`cross-spawn@7.0.6`, pulled via `eslint@9.39.5`, dev-only) and 7 moderate (`minimatch` chain). Not runtime-reachable, but CI/dev machines are affected.

**Exploit**
An attacker who compromises an unnecessary dependency (or its install script) gains code execution in build/deploy. The advisories affect developer tooling, not the shipped app, but can compromise CI secrets.

**Fix (recommended)**
Remove `env` and `middleware` from `backend/package.json` and run `npm install` to update the lockfile. Upgrade the frontend eslint/toolchain so `cross-spawn` resolves to `>=7.0.5`-patched (or the current advisory-fixed version); keep `overrides` if upstream is slow. Add `npm audit --omit=dev` as a CI gate plus Dependabot/Renovate. Verify no install scripts are needed.

---

### Medium

---

#### PHIP-013 — A01 Broken Access Control — **Medium**
**Client-writable audit endpoint has no permission gate**

- `backend/routes/auditRoutes.js:8-10` — `router.use(protect, authorizeHospital)` then `POST /audit/events`; no `requirePermission`.
- `backend/controllers/auditController.js:10-53` — accepts whitelisted actions and arbitrary `entityType`/`details`, stamping actor from the token.

`RBAC.md:246-249` already documents that any authenticated staff can write events. This lets low-privilege users forge `patient.viewed`/`record.viewed`/`access.denied` entries, polluting the audit trail and masking real activity.

**Fix:** Gate with a dedicated permission (or `audit:read` plus a write scope), validate `entityId` against entities the actor can access, and prefer server-side emission over client-supplied audit events. Treat client events as untrusted telemetry.

---

#### PHIP-014 — A01 Broken Access Control — **Medium**
**Deactivated staff can still authenticate at staff login**

- `backend/models/hospitalUserModel.js:44-56` — `findByLogin` omits `status = 'active'`.
- `backend/middleware/auth.js:49-53` — the issued token then fails `findByIdForHospital` because it requires `status='active'`.

**Impact:** Deactivated users receive a token (and a "Login successful" response) but cannot use it; this leaks account state and creates confusing/abusable behavior. Related login side channels remain.

**Fix:** Add `AND status = 'active'` to `findByLogin`, and return the generic invalid-credentials message for inactive accounts. Consider a generic response to avoid status enumeration.

---

#### PHIP-015 — A06 Insecure Design — **Medium**
**Share approval allows up to 365 days instead of the 30-day policy**

- `backend/controllers/shareRequestController.js:356-362` — default 30 but accepts any integer `1..365`.

**Impact:** Violates the stated 30-day sharing limit; long-lived grants keep cross-hospital PHI accessible far beyond policy and increase the impact of PHIP-001.

**Fix:** Clamp server-side to `<= 30` (or a configured policy constant), ignore client attempts above it, and store the policy in one place used by both validation and UI. Reject/trim existing grants longer than policy.

---

#### PHIP-016 — A06 Insecure Design — **Medium**
**No quotas or rate limits on registration, patient linking, or share requests**

- `backend/routes/authRoutes.js:99` — `/register` unthrottled.
- `backend/routes/patientRoutes.js` — patient create/link unthrottled.
- `backend/routes/shareRequestRoutes.js:11-12` — `bulk`/single share creation unthrottled.
- `backend/controllers/shareRequestController.js:85-145` + `backend/models/shareRequestModel.js:46-83` — `bulk` fans out one request per linked hospital.

**Impact:** Enables mass patient enumeration (with PHIP-003), share-request spam to every linked hospital, and resource exhaustion. Combined with PHIP-007, registration can be abused to create many pending hospitals.

**Fix:** Add per-account and per-IP rate limits/quotas for registration, patient linking, and share creation; cap bulk fan-out per patient/hour; add CAPTCHA or email/OTP proof for registration; alert on bursts.

---

#### PHIP-017 — A02 Security Misconfiguration — **Medium**
**No security headers (CSP/HSTS/X-Frame-Options/X-Content-Type-Options/Referrer-Policy)**

- `backend/index.js:24-35` — only `cors` and `express.json()`; no helmet.
- `frontend/my-app/next.config.ts:3-18` and `admin/next.config.ts:3-18` — no `headers()` configuration.

**Impact:** No defense-in-depth against XSS/clickjacking/MIME sniffing; amplifies PHIP-018 (admin token in `localStorage`). Missing HSTS permits downgrade on first visit.

**Fix:** Add `helmet` (with a suitable CSP) on the API and `headers()` in both Next apps. Enable HSTS at the TLS terminator, `X-Frame-Options: DENY`/`frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, and a restrictive `Referrer-Policy`. Avoid `unsafe-inline` where possible; the apps use React without `dangerouslySetInnerHTML`, which makes a strict CSP feasible.

---

#### PHIP-018 — A04 Cryptographic Failures — **Medium**
**Platform-admin JWT is stored in `localStorage`**

- `admin/lib/auth.ts:44` reads and `:75-77` writes `phip_admin_session` (including `token`) in `localStorage`.
- `admin/lib/api.ts:9-12,38-40` sends it as a Bearer token.

**Impact:** Any XSS in the admin origin (including via a dependency or future feature) can exfiltrate a 7-day platform-admin token. This is the highest-privilege credential in the system.

**Fix:** Move the admin session to an `HttpOnly`, `Secure`, `SameSite=Strict` cookie set by a server-side BFF route, and call the backend from that BFF. If a Bearer token must remain, keep it in memory only and use short lifetimes with rotation. Add strict CSP (PHIP-017).

---

#### PHIP-019 — A04 Cryptographic Failures — **Medium**
**PostgreSQL TLS certificate validation is disabled**

- `backend/config/db.js:9` — `ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false`.

**Impact:** When DB TLS is enabled, the client accepts any certificate, allowing a network MITM to impersonate the database and capture credentials/PHI. When disabled, traffic is plaintext.

**Fix:** Default to `ssl: { rejectUnauthorized: true }` (configurable CA via `DB_SSL_CA`) for remote databases. Require TLS in production; only allow `false` for localhost with an explicit dev flag.

---

#### PHIP-020 — A07 Authentication Failures — **Medium**
**Weak password policy, bcrypt 72-byte truncation, and no MFA**

- `backend/middleware/validateAuth.js:22-24` — registration only requires length >= 8; no maximum or complexity.
- `backend/utils/validators.js:259-264` — password 8..128, no strength requirements; bcrypt silently truncates beyond 72 bytes.
- No MFA anywhere for hospital or platform admins.

**Impact:** Weak/reused passwords are feasible; characters after byte 72 are ignored; a single credential compromise is sufficient for full account access.

**Fix:** Enforce a modern policy (length >= 12, block breached/common passwords via a k-anonymity API or wordlist, allow long passphrases and reject >72-byte input explicitly), rate-limit and lock out, and require MFA (TOTP/WebAuthn) for platform admins and hospital admins.

---

#### PHIP-021 — A07 Authentication Failures — **Medium**
**Account enumeration via registration and OTP endpoints**

- `backend/controllers/authController.js:54-58` — `send-code` returns `409 "This email is already registered"`.
- `backend/controllers/authController.js:229-232` — `/register` returns `409` for an existing email; `:234-237` reveals existing license numbers.

**Impact:** Enumerates staff/admin emails and hospital license numbers, aiding credential attacks.

**Fix:** Return a uniform response for send-code/registration (e.g., "If the details are eligible, a code has been sent") and perform the existence check server-side only. Keep license-number checks generic. Add rate limits (PHIP-016).

---

#### PHIP-022 — A09 Security Logging & Alerting Failures — **Medium**
**PHI/debug data is written to application logs**

- `backend/controllers/shareRequestController.js:87,102,115` — `console.log('DEBUG ...', req.body)` / patientId / reason, bypassing the audit system.
- `backend/scripts/createAdmin.js` and `backend/scripts/seed.js` print passwords to stdout.

**Impact:** Share reasons, patient identifiers, and credentials leak into console/CI/ops logs that are typically less protected than the DB, and may be retained indefinitely.

**Fix:** Remove debug logging of request bodies; log only non-sensitive ids at `debug` level behind a flag. Never print passwords. Route security-relevant events to the structured audit pipeline (PHIP-010). Scrub/rotate any existing logs.

---

#### PHIP-023 — A08 Software or Data Integrity Failures — **Medium**
**Audit trail is mutable and has no tamper evidence**

- `backend/init/002_hospital_records_audit.sql` defines a plain `hospital_audit_logs` table; `backend/models/auditModel.js:23-39` only inserts.
- Nothing prevents `UPDATE`/`DELETE` by any DB role, and there is no hash chain or append-only constraint.

**Impact:** An attacker with DB access (or a compromised app account) can alter or delete evidence of PHI access and admin actions, undermining PHIP-010.

**Fix:** Restrict the app role to `INSERT`/`SELECT` on the audit table, revoke `UPDATE`/`DELETE`, and add tamper evidence (per-row hash chained to the previous row, or periodic signed exports to WORM storage). Add retention/cleanup via a controlled job, not ad-hoc deletes.

---

#### PHIP-024 — A01 Broken Access Control — **Medium**
**No patient self-access or consent flow exists (design gap vs. the stated rules)**

- `backend/routes/authRoutes.js` exposes only hospital (`/login`) and platform-admin (`/admin/login`) auth; there is no patient authentication.
- `frontend/my-app/app/api/auth/**` mirrors this; patients are records, not principals.

**Impact:** The requirements "patients can access only their own data" and "patients must consent to data sharing" cannot be satisfied: patients cannot view their data and cannot consent; sharing is decided entirely by hospital staff. This is a functional/compliance gap with security implications.

**Fix:** Implement patient identity (invitation + strong auth/MFA), a patient portal scoped to the patient's own PHIP ID, and explicit patient consent records for shares. Until then, document the gap and ensure hospital-side consent capture (`consent_note`) is mandatory and auditable.

---

### Low

---

#### PHIP-025 — A01 Broken Access Control — **Low**
**Predictable sequential identifiers on several resources**

- `backend/init/003_data_share_requests.sql:2` (and other `SERIAL` primary keys) — share requests, hospitals, records, prescriptions use sequential integers; only `patients.id` is a UUID (`backend/init/001_schema.sql:23`).

**Impact:** Enables enumeration attempts. Not exploitable on its own once PHIP-001 is fixed (tenant checks apply), but it increases the value of any future authorization bug.

**Fix:** Prefer UUIDs/ULIDs for externally referenced resources (prescriptions, records, share requests). Keep integer keys internal. Ensure 404 (not 403) is returned for out-of-tenant ids to avoid existence oracles.

---

#### PHIP-026 — A04 Cryptographic Failures — **Low**
**Cookie hardening gaps**

- `frontend/my-app/lib/auth-token.ts:5-10` — `secure` is only true in production, no `__Host-` prefix, `SameSite=Lax`.

**Impact:** In non-production HTTPS-ish setups the cookie may travel over HTTP; `Lax` permits top-level cross-site GET navigation. Combined with PHIP-006, this increases exposure.

**Fix:** Use `__Host-phip_token` with `Secure`, `HttpOnly`, `SameSite=Strict` (or `Lax` only if a documented flow needs it), and `Path=/`. Ensure production is HTTPS-only (HSTS).

---

## 3. What passed

- **A05 Injection (passed):** All inspected `pg` queries use parameterized values; dynamic SQL identifiers are derived from internal constants, not user input. No `eval`, `Function`, `innerHTML`, or `dangerouslySetInnerHTML` in the apps; email HTML is escaped; no file upload, command execution, NoSQL, or user-controlled URL fetch (no SSRF) was found. `escapeLike` handles `%`/`_` in search.
- **A10 Exceptional conditions (passed):** `protect` catches verification/DB errors and fails closed (401). The global handler returns a generic 500 and logs server-side. Controllers consistently `try/catch` and delegate to `next(err)`.
- **Tenant isolation (mostly):** All hospital routes mount `protect` + `authorizeHospital`; `authorizeHospital` rejects when the path `:hospitalId` differs from the token's hospital. Records/prescriptions are scoped by `hospital_id` in normal reads (`recordModel.findByIdForHospital`, `prescriptionModel.findByIdForHospital`). Pending/rejected hospitals are blocked on every request (`auth.js:32-45`).
- **Password-change invalidation:** `auth.js:23-30` compares `iat` to `password_changed_at`.
- **Hashing:** bcrypt cost 12 (`authController.js:15`); national IDs stored only as HMAC (`init/001_schema.sql:28`); password-reset tokens SHA-256 hashed, single-use, 30-minute TTL, with a generic reset message (`authController.js:16-23,109+`).
- **API response hygiene:** Password hashes are deleted before responses (`authController.js:279,344,385`); national-ID values/hashes are not returned by `publicPatient`.
- **Share ownership checks:** approve/reject/revoke require owner; cancel requires requester; expiry and status are enforced in SQL at read time (aside from the scoping bug).
- **Secrets not committed:** `backend/.env` is gitignored (`.gitignore:33-35`) and `git log --all -- backend/.env` is empty; only `.env.example` is tracked.
- **Dependencies:** `npm audit --prefix backend` → 0; `npm audit --prefix admin` → 0; lockfiles are committed in all three packages (frontend advisories are dev-only — see PHIP-012).
- **XSS surface:** No raw-HTML sinks; React auto-escaping is relied on throughout.

## 4. Needs manual verification

1. **TLS/HSTS at the edge** — verify HTTPS-only, HSTS preload, and redirect behavior in the real deployment; code cannot enforce this.
2. **Real environment values** — confirm production `FRONTEND_URL`, `ADMIN_URL`, `JWT_SECRET`, `PATIENT_ID_HMAC_SECRET`, DB, and SMTP are not the dev/default values and are stored in a secret manager.
3. **`trust proxy` topology** — confirm the exact hop count/IPs in front of Express; the current `1` may not match the platform and affects rate-limit keys.
4. **Off-machine copies** — determine whether `backend/phip.sql` or `backend/.env` were ever copied into backups, chat, or other repos, and whether the dump was ever committed then removed.
5. **CI/CD** — no pipeline is in the repo; verify secret scanning, dependency review, and deploy-time secret injection exist.
6. **DB roles** — confirm the application DB user cannot `UPDATE`/`DELETE` audit rows or access other schemas.
7. **Patient portal requirement** — confirm whether a patient-facing app exists elsewhere (none found in this repo).

## 5. Fix order

1. **PHIP-001** — patient-scoped, directional share grants (stop cross-patient PHI breach).
2. **PHIP-002** — explicit platform-admin identity; block hospital admins from `/api/admin/*`.
3. **PHIP-005 / PHIP-011** — remove/secure `backend/phip.sql`, add ignore rules, rotate all secrets.
4. **PHIP-003** — stop implicit CNIC linking and existence disclosure.
5. **PHIP-004 / PHIP-007** — close dashboard data over-exposure and add real, non-spoofable login throttling.
6. **PHIP-008 / PHIP-009 / PHIP-010** — token revocation, remove default creds, add security logging/alerting.
7. **PHIP-006 / PHIP-017 / PHIP-018** — fail-closed CORS, security headers, move admin token out of `localStorage`.
8. Remaining Medium/Low hardening (PHIP-012–016, 019–026).

## 6. Top 5

1. **PHIP-001** — Share grants are hospital-pair scoped and symmetric; one approval exposes all of a partner hospital's patients and prescriptions. Make grants directional and per-patient.
2. **PHIP-002** — Any hospital's `admin` staff can use the platform-admin API. Add an explicit `is_platform_admin` check.
3. **PHIP-005** — A full PHI + bcrypt dump (`backend/phip.sql`) is unignored in the working tree. Delete it, ignore SQL dumps, and rotate affected secrets.
4. **PHIP-003** — Any hospital can link to an arbitrary patient by guessing a CNIC. Require explicit, consented linking and stop disclosing existence.
5. **PHIP-004 / PHIP-007** — Dashboard leaks clinical records/audit logs to under-privileged roles, and logins have no rate limiting (with spoofable `X-Forwarded-For`). Gate dashboard sections and add non-spoofable throttling.

---

## 7. Batch 1 implementation status (applied)

> These changes were applied after the audit. They have **not** been integration-tested against a live database (no PostgreSQL instance was reachable at implementation time). Backend files pass `node --check` and the frontend passes `eslint`.

**Required follow-up after pulling these changes**
1. Apply the new migration from `backend/`: `npm run db:init`.
2. Mark the existing platform admin: `npm run db:create-admin` (it now sets `is_platform_admin = TRUE`) or run `UPDATE hospital_users SET is_platform_admin = TRUE WHERE LOWER(email) = LOWER('<admin email>');`.
3. Rotate secrets and delete/move `backend/phip.sql` (see below).

| ID | Status | What changed |
|---|---|---|
| PHIP-001 | **Fixed** | `shareRequestModel.hasActiveShareSql()` replaces the symmetric, hospital-pair grant query. Access is now directional (`requesting_hospital_id = current`, `owner_hospital_id = issuer`) and per-patient (`r.patient_id = <patient>`) with `status='approved'` and `expires_at > NOW()`. Applied in `patientModel.getAccessiblePatient`, `patientModel.buildListConditions`, `prescriptionModel.ACCESSIBLE_CONDITIONS`, and `prescriptionModel.findAccessibleById`. |
| PHIP-002 | **Fixed** | New migration `backend/init/007_platform_admin.sql` adds `hospital_users.is_platform_admin`. `findAdminByEmail` requires it, `authorizeRole.requirePlatformAdmin` enforces it for `/api/admin/*`, and `scripts/createAdmin.js` sets it. `RBAC.md` updated. |
| PHIP-003 | **Mitigated** | Linking an existing national identity now requires submitted name + DOB (+ gender when present) to match the stored record; mismatches return a generic 409 without linking. Added a per-hospital limiter on `POST /patients` (30/min). A full patient-consent/approval link flow is still recommended (see PHIP-024). |
| PHIP-004 | **Fixed** | `getDashboard` only queries/returns `recentRecords` when the role has `record:read` and `recentActivity` when it has `audit:read`. |
| PHIP-005 | **Partial** | `backend/.gitignore` now ignores `*.sql` (except `init/*.sql`), so `backend/phip.sql` no longer appears in `git status`. **The file still exists on disk** — delete/move it and rotate affected credentials. |
| PHIP-006 | **Fixed** | CORS now fails closed: production refuses to boot without `FRONTEND_URL` and `ADMIN_URL`; allow-all only applies in non-production with no configured origins. |
| PHIP-007 | **Fixed** | Added account-keyed limiters for `/login`, `/staff/login`, `/register`, and `/hospital/verify-code`; OTP/admin limiters now key on the account instead of a spoofable IP. Forgot-password keys on email/license and reset-password keys on a hash of the reset token, so removing the forwarded client IP cannot create a global lockout. The BFF no longer forwards client-supplied `x-forwarded-for`/`x-real-ip` on the hospital auth proxies. |
| PHIP-008 | **Partial** | `jwt.verify` now pins `algorithms: ['HS256']`. Server-side token revocation is not implemented (batch 2). |
| PHIP-011 | **Partial** | Production startup now refuses a `JWT_SECRET` shorter than 32 chars. Secrets still need rotation. |
| PHIP-014 | **Fixed** | `findByLogin` now requires `status = 'active'`. |
| PHIP-022 | **Partial** | Removed `req.body` debug logging from `createBulk` and the plaintext password print from `createAdmin.js`. |

**Still open from batch 1's neighborhood:** PHIP-010 (security event logging/alerting), PHIP-017 (security headers), PHIP-018 (admin JWT in `localStorage`), and the remaining Medium/Low items. Phase 1 (below) addressed PHIP-005/006/009/011/012.

---

## 8. Phase 1 remediation status (applied)

> Scope: credential/PHI exposure and supply-chain High findings. Verified with `node --check`, `npm audit`, and a working-tree review.

| ID | Status | What changed |
|---|---|---|
| PHIP-005 | **Partial** | `backend/phip.sql` was moved out of the working tree into quarantine (`%TEMP%\opencode\phip-quarantine`) and remains gitignored; `git log --all -- backend/phip.sql` is empty. The file must still be moved to encrypted, access-controlled storage or destroyed. |
| PHIP-006 | **Fixed** | Production startup guard re-enabled in `backend/index.js`: refuses to boot without `FRONTEND_URL`/`ADMIN_URL` and a `JWT_SECRET` of at least 32 chars. CORS still fails closed for browser origins in production. |
| PHIP-009 | **Fixed (apply pending)** | Removed concrete passwords from `README.md`; `.env.example` no longer ships admin/demo password defaults; `createAdmin.js` and `seed.js` reject known-weak/default passwords and no longer print them; `ADMIN_PASSWORD` in `.env` was rotated to a random 24-char value. Run `npm run db:create-admin` against the DB to apply the new password. Demo seeding now requires `DEMO_HOSPITAL_PASSWORD` (no default). |
| PHIP-011 | **Partial** | Rotated `JWT_SECRET` to a 64-char value and re-enabled the production length check. `POSTGRES_PASSWORD`/`SMTP_PASS` still need rotation at their providers. `PATIENT_ID_HMAC_SECRET` was intentionally not rotated: it is one-way, so rotation would break existing national-ID hashes and needs a dual-key migration. |
| PHIP-012 | **Fixed** | Removed unused `env` and `middleware` backend dependencies; added a `cross-spawn` override for the frontend, clearing the critical advisory (7 dev-only moderate advisories remain); added secret scanning and `npm audit --omit=dev --audit-level=high` GitHub Actions workflow. |

Also fixed during Phase 1: `backend/scripts/createAdmin.js` and `seed.js` required `bcrypt` while only `bcryptjs` is installed; both now use `bcryptjs`, so admin creation and seeding work.

**Remaining operational actions for Phase 1:** securely store or destroy the quarantined dump; run `npm run db:create-admin`; rotate DB and SMTP credentials at their providers; and add a dual-key migration before any `PATIENT_ID_HMAC_SECRET` rotation.
