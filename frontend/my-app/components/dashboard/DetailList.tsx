import type { ReactNode } from "react";

export type DetailItem = {
  label: string;
  value: ReactNode;
};

export default function DetailList({ items }: { items: DetailItem[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-green-70">
            {item.label}
          </dt>
          <dd className="mt-1 break-words text-sm font-medium text-green">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
