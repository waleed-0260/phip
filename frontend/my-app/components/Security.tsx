import {
  Building2,
  ClipboardList,
  FileCheck2,
  Lock,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";

const items = [
  {
    icon: Lock,
    text: "Encrypted data in transit and at rest.",
  },
  {
    icon: Building2,
    text: "Registered hospitals only.",
  },
  {
    icon: Users,
    text: "Role-based access for authorized staff.",
  },
  {
    icon: ClipboardList,
    text: "Every access recorded in a log patients can see.",
  },
  {
    icon: FileCheck2,
    text: "Patient consent controls for sharing.",
  },
  {
    icon: MapPin,
    text: "Data stored in Pakistan.",
  },
];

export default function Security() {
  return (
    <section id="security" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-green sm:text-4xl">
          Security and privacy
        </h2>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li
              key={item.text}
              className="flex gap-3 rounded-md border border-green-15 bg-white p-5"
            >
              <item.icon
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-green"
              />
              <span className="text-sm leading-6 text-green-70">
                {item.text}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex gap-3 rounded-md border border-green bg-mint p-4">
          <ShieldCheck
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-green"
          />
          <p className="text-sm font-semibold leading-6 text-green">
            Prototype statements. Final policy text after legal review.
          </p>
        </div>
      </div>
    </section>
  );
}
