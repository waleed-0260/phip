import { Check } from "lucide-react";

const groups = [
  {
    title: "Hospitals",
    points: [
      "Register and verify their facility.",
      "Sync patient records through the integration engine.",
      "View patient history with a logged reason.",
    ],
  },
  {
    title: "Patients",
    points: [
      "View their own health records.",
      "See who accessed their record.",
      "Control consent for sharing.",
    ],
  },
];

export default function Audience() {
  return (
    <section className="bg-mint py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-green sm:text-4xl">
          Who can use it
        </h2>

        <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-0">
          {groups.map((group, index) => (
            <div
              key={group.title}
              className={
                index === 1
                  ? "md:border-l md:border-green-15 md:pl-10 lg:pl-14"
                  : "md:pr-10 lg:pr-14"
              }
            >
              <h3 className="font-heading text-2xl font-semibold text-green">
                {group.title}
              </h3>
              <ul className="mt-5 space-y-4">
                {group.points.map((point) => (
                  <li key={point} className="flex gap-3 text-base leading-7 text-green-70">
                    <Check
                      aria-hidden="true"
                      className="mt-1 h-5 w-5 shrink-0 text-green"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
