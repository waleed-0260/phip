# PHIP security preview runbook

Production baseline: `6d658efe122af33c6d39d0606832d40b8000e7a2` (`master`). OTP checkpoint: `3e25da5a664b12f89b74028089450efd95ea1edc`.

## Deployment gates
- Keep all changes on `fix/persistent-otp-storage` until explicit production approval.
- Use a separate empty Neon project and synthetic fixtures only. Never copy production patient data into preview.
- Apply reviewed additive migrations to preview first. Do not rerun all historical initialization scripts against production.
- Configure a separate Cloudflare Worker with preview-only credentials and explicit preview CORS origins before enabling functional Vercel previews.
- Do not use production database credentials or patient identity secrets in preview.
- Test OTP expiry, account reuse, authorization, revocation, record versioning and regressions before release.

## Rollback
- Record current deployment IDs and database recovery window privately before any production release.
- Roll back application versions together when API contracts change. Do not drop tables or restore an old database over newer clinical writes as a routine rollback.
- Keep additive schema changes compatible with the previous application version; use forward corrective migrations when possible.
- Confirm backup and restore capability before production migrations. Never commit credentials or patient data.

## Migration preparation
- Inspect existing indexes, foreign keys and migration ordering before changing staff email uniqueness.
- Preserve historical staff IDs and audit references; invalidate old sessions when account state or role changes.
- Add hospital-pair grants and versioned clinical changes without deleting existing sharing records.
- Require separate approval for each implementation and deployment batch.
