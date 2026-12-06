# PHIP preview branch: interoperability and secret configuration

This document applies to `fix/persistent-otp-storage`. It does not authorize deployment to existing production services.

## Hospital approval workflow
- Platform administration approves a hospital. A database trigger creates one pending invitation from the newly approved hospital to every existing approved *clinical* hospital.
- In each hospital's **Share Requests > Hospital interoperability** panel, an authorized hospital administrator accepts or rejects incoming requests.
- Acceptance creates a bilateral, non-expiring connection. Both hospitals can view each other's eligible patient histories and prescriptions in the existing central database. Existing individual patient-specific *prescription* sharing remains compatible; those grants never authorize general medical-record access.
- The bilateral connection never authorizes access to a third hospital's records, even when the patient appears at all three hospitals.
- Either hospital administrator can revoke the connection. Pending/revoked connections grant no bilateral access. Once revoked, earlier individual prescription grants remain blocked even during a later re-request until a hospital administrator approves it.
- Cross-hospital PATCH to a patient record is tracked in `hospital_record_versions` and two `hospital_audit_logs` entries. The issuing hospital and patient identifier stay unchanged. Hard-deleting legacy hospital records has been replaced with soft deletion.
- Existing patient consent is assumed per the project owner; this is not independently verifiable. Do not fabricate per-patient consent timestamps.

## Routes
Hospital administrator only: GET `/api/hospitals/:hospitalId/hospital-connections`; GET `/hospital-share-requests/incoming`, `/outgoing`, `/incoming/count`; POST `/hospital-connections/:id/approve`, `/reject`, `/revoke`, `/request`.
Record read/write: GET, PATCH `/api/hospitals/:hospitalId/patients/:patientId/records/:recordId`; GET `.../versions`.

## Deployment
Apply `backend/init/010_hospital_connections.sql` on the isolated **PHIP-security-preview** Neon project before redeploying the preview API. Verify new hospital connections and test revoke/unauthorized access before any consideration of production.

## Credential hygiene
The branch's `backend/wrangler.jsonc` intentionally excludes sensitive credentials. Configure secrets through Cloudflare `wrangler secret put` (if using Workers), or protected Vercel/Neon environment variables. Do not commit plaintext secrets or paste database strings into chat.

**Previous commits and Git history may still expose leaked values.** Rotate SMTP app password, JWT, OTP, and email verification secrets through the corresponding deployment service, with planned session invalidation. **Do not rotate the patient identity HMAC secret without a migration/dual-key plan**, because existing patients' identity hashes cannot be recomputed without original identifiers.

Existing production projects, passwords and database were not changed by this branch.

## National network migration

Migration `012_national_patient_consent.sql` stores consent decisions as events
and disables the approval trigger that generated bilateral requests. Existing
patient, staff, hospital, and bilateral history rows are preserved. A patient
starts with national sharing disabled until a grant is recorded. Registration
records an initial grant and never overwrites a later restriction or withdrawal.

Before applying the migration, verify the deployment's database endpoint against
the designated Neon test branch and take a branch recovery checkpoint. Apply only
migration 012 to the existing test database. Confirm that the consent table and
index exist, the invitation trigger is absent, and existing patient, hospital,
and staff counts are unchanged.

To roll back, restore the previous backend and frontend together and recreate
`trg_phip_hospital_invitation` using its trigger definition in migration 010.
Keep the consent events for audit and future recovery. Review the prior bilateral
permissions before routing traffic back to the previous release.
