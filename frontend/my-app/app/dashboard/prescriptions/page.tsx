import type { Metadata } from "next";
import Link from "next/link";
import ButtonLink, { buttonStyles } from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import { inputClass } from "@/components/FormField";
import { requirePermission } from "@/lib/auth/require";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import {
  nonnegativeInt,
  pageHref,
  positiveInt,
  single,
  type SearchParams,
} from "@/lib/page-params";
import { getPrescriptions } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Prescriptions",
};

export default async function PrescriptionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requirePermission("prescription:read");

  const params = await searchParams;
  const search = single(params.search);
  const limit = positiveInt(single(params.limit), 50);
  const offset = nonnegativeInt(single(params.offset));
  const { prescriptions, total } = await getPrescriptions({ search, limit, offset });
  const hasPrevious = offset > 0;
  const hasNext = offset + prescriptions.length < total;

  return (
    <div>
      <PageHeader
        title="Prescriptions"
        description="Prescriptions issued by this hospital. New prescriptions are created from a linked patient's page."
        actions={
          can(session.role, "prescription:write") ? (
            <ButtonLink href="/dashboard/patients" variant="outline">
              Choose patient
            </ButtonLink>
          ) : undefined
        }
      />

      <Card className="mt-6">
        <form method="get" className="flex flex-wrap items-end gap-4 pb-5">
          <div>
            <label
              htmlFor="prescription-search"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-green-70"
            >
              Search
            </label>
            <input
              id="prescription-search"
              name="search"
              type="search"
              defaultValue={search}
              placeholder="Patient, doctor, or medicine"
              className={inputClass}
            />
          </div>
          <button type="submit" className={buttonStyles("solid")}>
            Search
          </button>
        </form>

        <p className="border-t border-green-15 py-3 text-xs text-green-70">
          {total} prescription{total === 1 ? "" : "s"} in this workspace.
        </p>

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
                      {prescription.patientName || "Patient"}
                    </Link>
                    <p className="mt-1 font-mono text-xs text-green-70">
                      {prescription.phipId}
                    </p>
                  </td>
                  <td className="px-4 py-4 font-semibold text-green">
                    {prescription.diagnosis || "—"}
                  </td>
                  <td className="px-4 py-4 text-sm text-green-70">
                    {prescription.doctorName || "—"}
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
              {prescriptions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-sm text-green-70">
                    No prescriptions match this search.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {hasPrevious || hasNext ? (
          <div className="flex items-center justify-between gap-4 border-t border-green-15 pt-4 text-sm">
            {hasPrevious ? (
              <Link
                href={pageHref("/dashboard/prescriptions", params, {
                  offset: Math.max(0, offset - limit),
                })}
                className="font-semibold text-green underline underline-offset-4"
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            {hasNext ? (
              <Link
                href={pageHref("/dashboard/prescriptions", params, {
                  offset: offset + limit,
                })}
                className="font-semibold text-green underline underline-offset-4"
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
