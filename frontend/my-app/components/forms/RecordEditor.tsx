"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/dashboard/Card";
import { buttonStyles } from "@/components/ButtonLink";
import { inputClass } from "@/components/FormField";
import { ApiError, updateClinicalRecord, getClinicalRecordVersions, type ClinicalRecordVersion } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { MedicalRecord } from "@/lib/types";

export default function RecordEditor({ record, canWrite }: {
  record: MedicalRecord; canWrite: boolean
}) {
  const router = useRouter();
  const [status, setStatus] = useState(record.status);
  const [description, setDescription] = useState(record.description || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [versions, setVersions] = useState<ClinicalRecordVersion[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [historyRefresh, setHistoryRefresh] = useState(0);

  useEffect(() => {
    if (!record.patientId) return;
    let active = true;
    getClinicalRecordVersions(record.patientId, record.id)
      .then((data) => { if (active) setVersions(data.versions); })
      .catch(() => { if (active) setHistoryError("Unable to retrieve record history."); });
    return () => { active = false; };
  }, [record.id, record.patientId, historyRefresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await updateClinicalRecord(record.patientId, record.id, {
        status, description,
      });
      setMessage("Record saved. Previous version retained in the audit history.");
      setHistoryRefresh((n) => n + 1);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save record.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {canWrite ? (
        <Card title="Update clinical record" description="Updates preserve the previous version and identify the modifying hospital.">
          <form onSubmit={(e) => void submit(e)} className="space-y-4">
            <label className="block text-sm font-semibold">
              Status
              <select className={inputClass + " mt-1 w-full"} value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}>
                <option value="active">Active</option><option value="pending">Pending</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Clinical summary
              <textarea className={inputClass + " mt-1 w-full"} rows={5}
                value={description} maxLength={10000}
                onChange={(e) => setDescription(e.target.value)} />
            </label>
            <button type="submit" className={buttonStyles("solid")} disabled={saving}>
              {saving ? "Saving..." : "Save record"}
            </button>
            {message && <p role="status" className="text-sm text-green">{message}</p>}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          </form>
        </Card>
      ) : null}
      {record.patientId && (
        <Card title="Record revision history"
          description="Previous clinical record versions; retained for accountability.">
          {historyError ? <p role="alert" className="text-sm text-red-700">{historyError}</p> :
            versions.length === 0 ? <p className="text-sm">No previous versions yet.</p> :
            <div className="space-y-3">
              {versions.map((entry, index) => (
                <div key={index} className="rounded-md border border-green-15 p-3 text-sm">
                  <p className="font-semibold">Version {entry.previous_version}</p>
                  <p className="text-xs text-green-70">{formatDateTime(entry.modified_at)}</p>
                  <p className="mt-1 text-xs">
                    Modified by hospital {entry.modified_by_hospital_id ?? "not recorded"}
                    {entry.modified_by_staff_id ? `, staff #${entry.modified_by_staff_id}` : ""}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{String(entry.previous_record.description ?? "")}</p>
                </div>
              ))}
            </div>
          }
        </Card>
      )}
    </div>
  );
}
