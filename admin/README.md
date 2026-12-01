# PHIP Admin

Next.js console for platform administrators to review hospital registrations and
approve or reject them.

## Setup

```bash
npm install
cp .env.example .env.local   # optional; defaults to http://localhost:5000
npm run dev
```

The app runs on the Next.js default port (`http://localhost:3000`). The main PHIP
frontend also defaults to `3000`, so run one of them with an explicit port, e.g.:

```bash
npm run dev -- --port 3001
```

If the admin app runs on `3001`, set `ADMIN_URL=http://localhost:3001` in
`backend/.env` so CORS allows it.

## How auth works

- Sign in with the platform-admin credentials created by
  `npm run db:create-admin` in `backend/`.
- The backend returns a JWT which is stored in `localStorage` and sent as
  `Authorization: Bearer <token>` on every request.
- Only staff-backed admins can use the admin API; hospital owner logins cannot.

## Screens

- `/login` — platform admin sign in
- `/hospitals` — searchable, filterable, paginated hospital list
- `/hospitals/[id]` — hospital details with approve/reject actions

## Scripts

```bash
npm run dev     # development server
npm run build   # production build
npm run start   # start production build
npm run lint    # eslint
```
