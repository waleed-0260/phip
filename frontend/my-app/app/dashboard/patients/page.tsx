import type { Metadata } from "next";
import Link from "next/link";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { demoPatients, formatDate } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Patients",
};

export default function PatientsPage() {
  return (
    <div>
      <PageHeader
        title="Patients"
        description="Patients linked to this hospital workspace. Registering an existing national ID creates a link instead of a duplicate patient."
        actions={
          <ButtonLink href="/dashboard/patients/new">Register patient</ButtonLink>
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
                  PHIP ID
                </th>
                <th scope="col" className="px-4 pb-3">
                  Local MRN
                </th>
                <th scope="col" className="px-4 pb-3">
                  Relationship
                </th>
                <th scope="col" className="px-4 pb-3">
                  Status
                </th>
                <th scope="col" className="px-4 pb-3">
                  Last visit
                </th>
                <th scope="col" className="pb-3 pl-4 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {demoPatients.map((patient) => (
                <tr key={patient.id}>
                  <td className="py-4 pr-4">
                    <Link
                      href={`/dashboard/patients/${patient.id}`}
                      className="font-semibold text-green underline-offset-4 hover:underline"
                    >
                      {patient.fullName}
                    </Link>
                    <p className="mt-1 text-xs text-green-70">
                      {patient.city} · {patient.bloodGroup}
                    </p>
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-green-70">
                    {patient.phipId}
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-green-70">
                    {patient.localMrn}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={patient.relationType} />
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={patient.status} />
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {formatDate(patient.lastVisitAt)}
                  </td>
                  <td className="py-4 pl-4 text-right">
                    <Link
                      href={`/dashboard/patients/${patient.id}`}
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
