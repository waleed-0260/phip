import type { Metadata } from "next";
import Link from "next/link";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import { demoPrescriptions, formatDate } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Prescriptions",
};

export default function PrescriptionsPage() {
  const prescriptions = [...demoPrescriptions].sort((a, b) =>
    b.prescribedAt.localeCompare(a.prescribedAt),
  );

  return (
    <div>
      <PageHeader
        title="Prescriptions"
        description="Prescriptions issued by this hospital. New prescriptions are created from a linked patient's page."
        actions={
          <ButtonLink href="/dashboard/patients" variant="outline">
            Choose patient
          </ButtonLink>
        }
      />

      <Card className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                <th scope="col" className="pb-3 pr-4">
                  Patient
                </th>
                <th scope="col" className="px-4 pb-3">
                  Diagnosis
                </th>
                <th scope="col" className="px-4 pb-3">
                  Doctor
                </th>
                <th scope="col" className="px-4 pb-3">
                  Medicines
                </th>
                <th scope="col" className="px-4 pb-3">
                  Prescribed
                </th>
                <th scope="col" className="pb-3 pl-4 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {prescriptions.map((prescription) => (
                <tr key={prescription.id}>
                  <td className="py-4 pr-4">
                    <Link
                      href={`/dashboard/patients/${prescription.patientId}`}
                      className="font-semibold text-green underline-offset-4 hover:underline"
                    >
                      {prescription.patientName}
                    </Link>
                    <p className="mt-1 font-mono text-xs text-green-70">
                      {prescription.phipId}
                    </p>
                  </td>
                  <td className="px-4 py-4 font-semibold text-green">
                    {prescription.diagnosis}
                  </td>
                  <td className="px-4 py-4 text-sm text-green-70">
                    {prescription.doctorName}
                  </td>
                  <td className="px-4 py-4 text-sm text-green-70">
                    {prescription.items.length}
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {formatDate(prescription.prescribedAt)}
                  </td>
                  <td className="py-4 pl-4 text-right">
                    <Link
                      href={`/dashboard/prescriptions/${prescription.id}`}
                      className="text-sm font-semibold text-green underline underline-offset-4"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
