"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { updateNationalConsent } from "@/lib/api";

export default function NationalConsentForm({ patientId }: { patientId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = new FormData(form).get("status");
    if (status !== "granted" && status !== "restricted" && status !== "withdrawn") return;

    setPending(true);
    setMessage("");
    try {
      await updateNationalConsent(patientId, status);
      form.reset();
      setMessage("Consent updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update consent.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid max-w-xl gap-3">
      <label>
        <span>Patient’s decision</span>
        <select name="status" required defaultValue="" className="ml-3 rounded border p-2">
          <option value="" disabled>Select a decision</option>
          <option value="granted">Grant national sharing</option>
          <option value="restricted">Restrict to local care</option>
          <option value="withdrawn">Withdraw national sharing</option>
        </select>
      </label>
      <label className="flex items-start gap-2">
        <input type="checkbox" required className="mt-1" />
        I confirm this decision was communicated by the patient or their authorized representative.
      </label>
      <button disabled={pending} className="w-fit rounded bg-green px-4 py-2 text-white">
        {pending ? "Saving…" : "Save consent decision"}
      </button>
      {message ? <p role="status">{message}</p> : null}
    </form>
  );
}
