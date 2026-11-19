"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { buttonStyles } from "@/components/ButtonLink";

type DemoFormProps = {
  children: ReactNode;
  submitLabel?: string;
  cancelHref?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  submitting?: boolean;
};

export default function DemoForm({
  children,
  submitLabel = "Save",
  cancelHref,
  onSubmit,
  submitting = false,
}: DemoFormProps) {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onSubmit) {
      setSubmitted(true);
      return;
    }
    await onSubmit(event);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {children}

      <div className="flex flex-wrap items-center gap-3 border-t border-green-15 pt-5">
        <button type="submit" disabled={submitting} className={buttonStyles("solid")}>
          {submitting ? "Saving..." : submitLabel}
        </button>
        {cancelHref ? (
          <Link href={cancelHref} className={buttonStyles("outline")}>
            Cancel
          </Link>
        ) : null}
        {!onSubmit ? (
          <p className="text-xs text-green-70">
            UI preview only — this form is not connected to the backend yet.
          </p>
        ) : null}
      </div>

      {!onSubmit && submitted ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-green bg-mint p-3 text-sm font-semibold text-green"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Preview submitted. No API request was sent.</p>
        </div>
      ) : null}
    </form>
  );
}
