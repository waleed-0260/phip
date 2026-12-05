# PHIP

Hospital records platform with three parts:

- `backend/` — Express API (PostgreSQL via `pg`)
- `frontend/my-app/` — patient/hospital Next.js app (BFF + httpOnly cookie)
- `admin/` — Next.js platform-admin console (approve/reject hospital registrations)

## Hospital approval workflow

1. A hospital registers → stored as `pending`, no login token is issued.
2. A platform admin reviews it in the admin app and approves or rejects it.
3. Only `approved` hospitals can log in. Login for `pending`/`rejected` returns `403` with a code
   (`HOSPITAL_PENDING_APPROVAL` / `HOSPITAL_REJECTED`).
4. Status is re-checked on every request, so revoking a hospital takes effect immediately.

See `RBAC.md` §9 for the full design and platform-admin security model.

## Backend setup

```bash
cd backend
npm install
cp .env.example .env      # fill in DB/SMTP/JWT values
npm run db:init           # apply init/*.sql (idempotent, includes approval migration)
npm run db:seed           # optional demo hospitals + data (approved)
npm run db:create-admin   # create the first platform admin from .env
npm run dev               # http://localhost:5000
```

### Admin credentials

`npm run db:create-admin` reads these from `backend/.env` (also listed in `.env.example`):

| Variable | Notes |
|---|---|
| `ADMIN_EMAIL` | Required |
| `ADMIN_PASSWORD` | Required; at least 12 characters and not a known default |
| `ADMIN_NAME` | Optional |
| `ADMIN_HOSPITAL_NAME` | Optional |
| `ADMIN_HOSPITAL_LICENSE` | Optional |

There are no default passwords. The values live only in `backend/.env` (gitignored); never commit
them or paste them into documentation. Re-running the command upserts the admin row and resets the
password, so use it to rotate the credential.

### Admin API

All admin routes require a platform-admin token (`Authorization: Bearer <token>`):

| Method | Path |
|---|---|
| `POST` | `/api/auth/admin/login` |
| `GET` | `/api/admin/hospitals` (`status`, `search`, `page`, `limit`) |
| `GET` | `/api/admin/hospitals/:hospitalId` |
| `PATCH` | `/api/admin/hospitals/:hospitalId/approve` |
| `PATCH` | `/api/admin/hospitals/:hospitalId/reject` (`{ "reason": "..." }`) |

## Admin app

```bash
cd admin
npm install
cp .env.example .env.local   # optional; defaults to http://localhost:5000
npm run dev -- --port 3001   # http://localhost:3001
```

Sign in with the platform-admin credentials from `backend/.env` (created by
`npm run db:create-admin`). The admin app keeps its JWT in `localStorage` and sends
it as a Bearer token; see `admin/README.md`.

## CORS

Set `FRONTEND_URL` and `ADMIN_URL` in `backend/.env` (defaults `http://localhost:3000` and
`http://localhost:3001`). In production the API refuses to start unless both are set, and any
origin not in that allowlist is rejected. In non-production, when both are unset, any origin is
allowed for local development.

## Demo accounts

`npm run db:seed` is for local development only and must not be run in production. It creates demo
hospitals (`ISB-SHIFA-001`, `LHR-JINNAH-002`, `KHI-AGAKHAN-003`) with a password supplied via the
`DEMO_HOSPITAL_PASSWORD` environment variable. No demo password is published or defaulted.
