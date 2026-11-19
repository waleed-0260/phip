"use client";

import { useState } from "react";
import { buttonStyles, type ButtonVariant } from "@/components/ButtonLink";

type DemoButtonProps = {
  label: string;
  variant?: ButtonVariant;
  message?: string;
  onClick?: () => void | Promise<void>;
};

export default function DemoButton({
  label,
  variant = "outline",
  message = "Preview only — no action was sent to the backend.",
  onClick,
}: DemoButtonProps) {
  const [clicked, setClicked] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    if (!onClick) {
      setClicked(true);
      return;
    }
    setBusy(true);
    try {
      await onClick();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className={buttonStyles(variant)}
      >
        {busy ? "Working..." : label}
      </button>
      {clicked && !onClick ? (
        <p role="status" className="text-xs font-semibold text-green-70">
          {message}
        </p>
      ) : null}
    </div>
  );
}
