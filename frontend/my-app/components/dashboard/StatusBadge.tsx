const TONES = {
  green: "border-green-15 bg-mint text-green",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  red: "border-red-200 bg-red-50 text-red-700",
  blue: "border-sky-200 bg-sky-50 text-sky-700",
  neutral: "border-neutral-200 bg-neutral-100 text-neutral-600",
} as const;

type Tone = keyof typeof TONES;

const VALUE_TONES: Record<string, Tone> = {
  active: "green",
  registered: "green",
  pending: "amber",
  archived: "neutral",
  discharged: "neutral",
  revoked: "red",
  emergency: "red",
  treating: "blue",
  referred: "blue",
};

function labelFor(value: string): string {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function StatusBadge({ value }: { value: string }) {
  const tone = VALUE_TONES[value] ?? "neutral";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}
    >
      {labelFor(value)}
    </span>
  );
}
