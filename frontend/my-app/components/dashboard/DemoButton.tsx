"use client";

import { useState } from "react";
import { buttonStyles, type ButtonVariant } from "@/components/ButtonLink";

type DemoButtonProps = {
  label: string;
  variant?: ButtonVariant;
  message?: string;
};

export default function DemoButton({
  label,
  variant = "outline",
  message = "Preview only — no action was sent to the backend.",
}: DemoButtonProps) {
  const [clicked, setClicked] = useState(false);

  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setClicked(true)} className={buttonStyles(variant)}>
        {label}
      </button>
      {clicked ? (
        <p role="status" className="text-xs font-semibold text-green-70">
          {message}
        </p>
      ) : null}
    </div>
  );
}
