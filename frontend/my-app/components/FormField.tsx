import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";

export const inputClass =
  "w-full rounded-md border border-green-15 bg-mint px-3.5 py-3 text-sm text-green placeholder:text-green-70 transition-colors duration-200 ease-out focus:border-green focus:outline-none focus:ring-1 focus:ring-green";

type FormFieldProps = {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
};

export default function FormField({
  id,
  label,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-green">
        {label}
      </label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-2 border-l-2 border-green pl-2 text-sm font-semibold leading-5 text-green"
        >
          <AlertCircle
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
