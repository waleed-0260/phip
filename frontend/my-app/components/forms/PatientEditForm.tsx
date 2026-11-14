import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import type { DemoPatient } from "@/lib/demo-data";

export default function PatientEditForm({ patient }: { patient: DemoPatient }) {
  return (
    <DemoForm
      submitLabel="Save patient details"
      cancelHref={`/dashboard/patients/${patient.id}`}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="national_id_type" label="National ID type">
          <input
            id="national_id_type"
            type="text"
            value={patient.nationalIdType}
            readOnly
            className={`${inputClass} opacity-70`}
          />
        </FormField>

        <FormField id="phip_id" label="PHIP ID">
          <input
            id="phip_id"
            type="text"
            value={patient.phipId}
            readOnly
            className={`${inputClass} opacity-70`}
          />
        </FormField>

        <FormField id="full_name" label="Full name">
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            defaultValue={patient.fullName}
            className={inputClass}
          />
        </FormField>

        <FormField id="father_or_guardian" label="Father or guardian">
          <input
            id="father_or_guardian"
            name="father_or_guardian"
            type="text"
            defaultValue={patient.fatherOrGuardian}
            className={inputClass}
          />
        </FormField>

        <FormField id="date_of_birth" label="Date of birth">
          <input
            id="date_of_birth"
            name="date_of_birth"
            type="date"
            defaultValue={patient.dateOfBirth}
            className={inputClass}
          />
        </FormField>

        <FormField id="gender" label="Gender">
          <select
            id="gender"
            name="gender"
            className={inputClass}
            defaultValue={patient.gender}
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </FormField>

        <FormField id="blood_group" label="Blood group">
          <select
            id="blood_group"
            name="blood_group"
            className={inputClass}
            defaultValue={patient.bloodGroup}
          >
            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="phone" label="Phone">
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={patient.phone}
            className={inputClass}
          />
        </FormField>

        <FormField id="city" label="City">
          <input
            id="city"
            name="city"
            type="text"
            autoComplete="address-level2"
            defaultValue={patient.city}
            className={inputClass}
          />
        </FormField>
      </div>

      <p className="text-xs leading-5 text-green-70">
        National ID and PHIP ID cannot be changed. Local MRN and hospital status
        are managed separately in the hospital relationship form below.
      </p>
    </DemoForm>
  );
}
