"use client";

import { useState, type FormEvent } from "react";
import { buttonStyles } from "@/components/ButtonLink";
import FormField, { inputClass } from "@/components/FormField";
import {
  ApiError,
  approveShareRequest,
  rejectShareRequest,
} from "@/lib/api";
import type { ShareRequestRow } from "@/lib/api";

export default function ShareActionDialog({
  request,
  action,
  onClose,
  onDone,
}: {
  request: ShareRequestRow;
  action: "approve" | "reject";
  onClose: () => void;
  onDone: () => void;
}) {
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (action === "approve") {
        await approveShareRequest(request.id, {
          expiresInDays,
          consentNote: note,
        });
      } else {
        await rejectShareRequest(request.id, note);
      }
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-green/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-action-title"
        className="w-full max-w-md rounded-md border border-green-15 bg-white p-5 shadow-lg"
      >
        <h2
          id="share-action-title"
          className="font-heading text-lg font-semibold text-green"
        >
          {action === "approve" ? "Approve access" : "Reject request"}
        </h2>
        <p className="mt-1 text-sm text-green-70">
          {request.phip_id} · {request.patient_full_name ?? "Patient"}
        </p>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          {action === "approve" ? (
            <FormField id="share-expiry" label="Access expires after">
              <select
                id="share-expiry"
                className={inputClass}
                value={expiresInDays}
                onChange={(event) => setExpiresInDays(Number(event.target.value))}
              >
                <option value={7}>7 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
              </select>
            </FormField>
          ) : null}
          <FormField
            id="share-action-note"
            label={action === "approve" ? "Consent note (optional)" : "Note (optional)"}
          >
            <textarea
              id="share-action-note"
              className={inputClass}
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </FormField>
          {error ? (
            <p role="alert" className="text-sm font-semibold text-green">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className={buttonStyles("outline", "px-3 py-2")}
              onClick={onClose}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={busy}
              className={buttonStyles("solid", "px-3 py-2 disabled:opacity-60")}
            >
              {busy
                ? "Saving…"
                : action === "approve"
                  ? "Approve"
                  : "Reject"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
