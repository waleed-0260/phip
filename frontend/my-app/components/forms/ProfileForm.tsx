import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import type { DemoHospital } from "@/lib/demo-data";

export default function ProfileForm({ hospital }: { hospital: DemoHospital }) {
  return (
    <DemoForm submitLabel="Save profile" cancelHref="/dashboard/profile">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField id="name" label="Hospital name">
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="organization"
              defaultValue={hospital.name}
              className={inputClass}
            />
          </FormField>
        </div>

        <FormField id="owner_name" label="Owner or administrator">
          <input
            id="owner_name"
            name="ownerName"
            type="text"
            autoComplete="name"
            defaultValue={hospital.owner_name}
            className={inputClass}
          />
        </FormField>

        <FormField id="city" label="City">
          <input
            id="city"
            name="city"
            type="text"
            autoComplete="address-level2"
            defaultValue={hospital.city}
            className={inputClass}
          />
        </FormField>

        <FormField id="province" label="Province">
          <input
            id="province"
            name="province"
            type="text"
            autoComplete="address-level1"
            defaultValue={hospital.province}
            className={inputClass}
          />
        </FormField>

        <FormField id="district" label="District">
          <input
            id="district"
            name="district"
            type="text"
            autoComplete="address-level2"
            defaultValue={hospital.district}
            className={inputClass}
          />
        </FormField>
      </div>
    </DemoForm>
  );
}
