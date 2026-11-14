type StatCardProps = {
  label: string;
  value: string | number;
  hint?: string;
};

export default function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <div className="rounded-md border border-green-15 bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-green-70">{label}</p>
      <p className="mt-2 font-heading text-3xl font-semibold text-green">{value}</p>
      {hint ? <p className="mt-1 text-xs text-green-70">{hint}</p> : null}
    </div>
  );
}
