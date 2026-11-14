import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import type { DemoPatient } from "@/lib/demo-data";

export default function PatientLinkForm({ patient }: { patient: DemoPatient }) {
  return (
    <DemoForm
      submitLabel="Update hospital link"
      cancelHref={`/dashboard/patients/${patient.id}`}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="local_mrn" label="Local MRN">
          <input
            id="local_mrn"
            name="local_mrn"
            type="text"
            defaultValue={patient.localMrn}
            className={inputClass}
          />
        </FormField>

        <FormField id="status" label="Hospital status">
          <select
            id="status"
            name="status"
            className={inputClass}
            defaultValue={patient.status === "revoked" ? "active" : patient.status}
          >
            <option value="active">Active</option>
            <option value="discharged">Discharged</option>
          </select>
        </FormField>

        <FormField id="last_visit_at" label="Last visit">
          <input
            id="last_visit_at"
            name="last_visit_at"
            type="datetime-local"
            defaultValue={patient.lastVisitAt ? patient.lastVisitAt.slice(0, 16) : ""}
            className={inputClass}
          />
        </FormField>

        <FormField id="relation_type" label="Relationship">
          <input
            id="relation_type"
            type="text"
            value={patient.relationType}
            readOnly
            className={`${inputClass} opacity-70`}
          />
        </FormField>
      </div>

      <p className="text-xs leading-5 text-green-70">
        This form updates only the link between this hospital and the shared
        patient identity.
      </p>
    </DemoForm>
  );
}
