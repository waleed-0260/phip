import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";

export default function PatientRegisterForm() {
  return (
    <DemoForm submitLabel="Register or link patient" cancelHref="/dashboard/patients">
      <p className="rounded-md border border-green-15 bg-mint p-3 text-sm leading-6 text-green">
        If the national ID already exists in PHIP, this hospital will link to the
        existing patient record instead of creating a duplicate. The relationship
        is set automatically: registered for new patients and treating for linked
        patients.
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="national_id_type" label="National ID type">
          <select
            id="national_id_type"
            name="national_id_type"
            className={inputClass}
            defaultValue="CNIC"
          >
            <option value="CNIC">CNIC</option>
            <option value="B_FORM">B-Form</option>
            <option value="PASSPORT">Passport</option>
          </select>
        </FormField>

        <FormField id="national_id" label="National ID number">
          <input
            id="national_id"
            name="national_id"
            type="text"
            placeholder="e.g. 35202-1234567-1"
            className={inputClass}
          />
        </FormField>

        <FormField id="full_name" label="Full name">
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            placeholder="Patient full name"
            className={inputClass}
          />
        </FormField>

        <FormField id="father_or_guardian" label="Father or guardian">
          <input
            id="father_or_guardian"
            name="father_or_guardian"
            type="text"
            placeholder="Father or guardian name"
            className={inputClass}
          />
        </FormField>

        <FormField id="date_of_birth" label="Date of birth">
          <input
            id="date_of_birth"
            name="date_of_birth"
            type="date"
            className={inputClass}
          />
        </FormField>

        <FormField id="gender" label="Gender">
          <select id="gender" name="gender" className={inputClass} defaultValue="">
            <option value="" disabled>
              Select gender
            </option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </FormField>

        <FormField id="blood_group" label="Blood group">
          <select id="blood_group" name="blood_group" className={inputClass} defaultValue="">
            <option value="" disabled>
              Select blood group
            </option>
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
            placeholder="+92-300-1234567"
            className={inputClass}
          />
        </FormField>

        <FormField id="city" label="City">
          <input
            id="city"
            name="city"
            type="text"
            autoComplete="address-level2"
            placeholder="Patient city"
            className={inputClass}
          />
        </FormField>

        <FormField id="local_mrn" label="Local MRN">
          <input
            id="local_mrn"
            name="local_mrn"
            type="text"
            placeholder="This hospital's medical record number"
            className={inputClass}
          />
        </FormField>

      </div>
    </DemoForm>
  );
}
