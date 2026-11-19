"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DemoButton from "@/components/dashboard/DemoButton";
import { ApiError, deletePrescription } from "@/lib/api";

export default function DeletePrescriptionButton({
  prescriptionId,
}: {
  prescriptionId: number;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const onDelete = async () => {
    if (!window.confirm("Delete this prescription? It will be hidden from active records.")) {
      return;
    }

    setError(null);
    try {
      await deletePrescription(prescriptionId);
      router.push("/dashboard/prescriptions");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to delete the prescription. Please try again.",
      );
    }
  };

  return (
    <div className="space-y-3">
      <DemoButton label="Delete prescription" variant="outline" onClick={onDelete} />
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
