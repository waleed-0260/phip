"use client";

import { useState, type FormEvent } from "react";
import { buttonStyles } from "@/components/ButtonLink";
import FormField, { inputClass } from "@/components/FormField";
import { ApiError, requestShareHistory } from "@/lib/api";

export default function ShareHistoryDialog({
  patientId,
  onClose,
  onDone,
}: {
  patientId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const result = await requestShareHistory(patientId, reason);
      setMessage(
        result.message ??
          (result.created === 0
            ? "No new requests were needed. Existing requests are still active."
            : `Sent ${result.created} request${result.created === 1 ? "" : "s"}.`),
      );
      onDone();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to send share requests.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-green/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-history-title"
        className="w-full max-w-md rounded-md border border-green-15 bg-white p-5 shadow-lg"
      >
        <h2
          id="share-history-title"
          className="font-heading text-lg font-semibold text-green"
        >
          Request history from all hospitals
        </h2>
        <p className="mt-1 text-sm text-green-70">
          We will ask every other hospital linked to this patient for prescription access.
          You can only read records they approve.
        </p>

        {message ? (
          <p className="mt-4 rounded-md border border-green-15 bg-mint px-3 py-2 text-sm text-green">
            {message}
          </p>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
            <FormField id="share-reason" label="Reason (optional)">
              <textarea
                id="share-reason"
                className={inputClass}
                rows={3}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Continuing treatment, need prior prescriptions"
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
                {busy ? "Sending…" : "Send requests"}
              </button>
            </div>
          </form>
        )}

        {message ? (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              className={buttonStyles("solid", "px-3 py-2")}
              onClick={onClose}
            >
              Done
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
