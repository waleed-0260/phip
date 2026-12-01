import { Suspense } from "react";
import { HospitalDetail } from "./hospital-detail";

export const instant = false;

export default function HospitalDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-zinc-500">Loading hospital details…</div>
      }
    >
      <HospitalDetail />
    </Suspense>
  );
}
