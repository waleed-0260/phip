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

| Variable | Default |
|---|---|
| `ADMIN_EMAIL` | `admin@phip.local` |
| `ADMIN_PASSWORD` | `Admin12345!` |
| `ADMIN_NAME` | `Platform Administrator` |
| `ADMIN_HOSPITAL_NAME` | `PHIP Platform Administration` |
| `ADMIN_HOSPITAL_LICENSE` | `PHIP-ADMIN-001` |

The actual credentials live in `backend/.env` (gitignored). Change the password before deploying.
Re-running the command is safe: it upserts the admin row and resets the password.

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
`http://localhost:3001`). When both are unset the API allows any origin, which is only intended
for local development.

## Demo accounts

After `npm run db:seed`, every demo hospital uses password `Password123!`:

- `ISB-SHIFA-001` — Shifa International Hospital
- `LHR-JINNAH-002` — Jinnah Hospital Lahore
- `KHI-AGAKHAN-003` — Aga Khan University Hospital
