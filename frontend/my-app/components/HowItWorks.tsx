import { ArrowDown, ArrowRight } from "lucide-react";

const steps = [
  {
    title: "A hospital registers and is verified.",
    description:
      "The hospital creates an account with its official details and license number.",
  },
  {
    title: "The hospital connects its systems.",
    description:
      "Hospital systems connect through the PHIP integration engine.",
  },
  {
    title: "Records sync securely.",
    description:
      "After every visit, the patient record is updated in the national record.",
  },
  {
    title: "The record is used safely.",
    description:
      "Authorized hospitals and the patient view the record, and every access is logged.",
  },
];

const diagram = [
  "Hospital systems",
  "PHIP Integration Engine",
  "National Health Record",
  "Registered hospitals and Patient access",
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-green sm:text-4xl">
          How it works
        </h2>

        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="rounded-md border border-green-15 bg-white p-5"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-mint font-heading text-base font-semibold text-green">
                {index + 1}
              </span>
              <h3 className="mt-4 font-heading text-lg font-semibold leading-6 text-green">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-green-70">
                {step.description}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-10 rounded-md border border-green-15 bg-white p-5 sm:p-6">
          <div className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
            {diagram.map((item, index) => (
              <div
                key={item}
                className="flex flex-col items-center gap-3 lg:flex-1 lg:flex-row"
              >
                <div className="w-full rounded-md border border-green bg-white px-4 py-4 text-center text-sm font-semibold leading-5 text-green">
                  {item}
                </div>
                {index < diagram.length - 1 ? (
                  <>
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden h-5 w-5 shrink-0 text-green lg:block"
                    />
                    <ArrowDown
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0 text-green lg:hidden"
                    />
                  </>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
