import type { ReactNode } from "react";
import { Check, ShieldCheck } from "lucide-react";
import Logo from "./Logo";

type AuthLayoutProps = {
  variant: "register" | "login";
  formTitle: string;
  formDescription?: string;
  panelTitle: string;
  panelPoints?: string[];
  children: ReactNode;
  footer: ReactNode;
};

function ShieldIllustration() {
  return (
    <svg
      viewBox="0 0 320 300"
      role="img"
      aria-label="A protected health record shield"
      className="mx-auto mt-10 w-full max-w-xs"
    >
      <circle cx="160" cy="146" r="112" fill="var(--white)" />
      <path
        d="M160 42 248 74v72c0 58-30 94-88 114-58-20-88-56-88-114V74l88-32Z"
        fill="var(--white)"
        stroke="var(--green)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="148" y="88" width="24" height="104" rx="3" fill="var(--green)" />
      <rect x="108" y="128" width="104" height="24" rx="3" fill="var(--green)" />
      <path
        d="M160 218v22"
        stroke="var(--green)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="160" cy="252" r="10" fill="var(--mint)" stroke="var(--green)" strokeWidth="2.5" />
    </svg>
  );
}

export default function AuthLayout({
  variant,
  formTitle,
  formDescription,
  panelTitle,
  panelPoints,
  children,
  footer,
}: AuthLayoutProps) {
  const isRegister = variant === "register";

  const panel = (
    <aside
      className={`h-full ${
        isRegister ? "bg-green text-white" : "bg-mint text-green"
      }`}
    >
      <div className="flex h-full flex-col justify-center px-5 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
        <Logo variant={isRegister ? "white" : "green"} />

        {!isRegister ? <ShieldIllustration /> : null}

        <h1 className="mt-6 max-w-md font-heading text-2xl font-semibold leading-tight tracking-tight sm:text-3xl lg:mt-10 lg:text-4xl">
          {panelTitle}
        </h1>

        {panelPoints ? (
          <ul className="mt-6 hidden space-y-4 lg:block">
            {panelPoints.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm leading-6">
                <Check
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {!isRegister ? (
          <p className="mt-5 flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
            Protected national health records.
          </p>
        ) : null}
      </div>
    </aside>
  );

  const form = (
    <div className="flex items-center justify-center bg-white px-4 py-10 sm:px-8 lg:px-12 lg:py-14">
      <div className="w-full max-w-md">
        <div className="rounded-md border border-green-15 bg-white p-6 sm:p-8">
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-green sm:text-3xl">
            {formTitle}
          </h2>
          {formDescription ? (
            <p className="mt-3 text-sm leading-6 text-green-70">
              {formDescription}
            </p>
          ) : null}
          <div className="mt-6">{children}</div>
        </div>
        <div className="mt-6 text-center text-sm text-green-70">{footer}</div>
      </div>
    </div>
  );

  return (
    <main
      id="main-content"
      className={`grid min-h-screen bg-white ${
        isRegister
          ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
          : "lg:grid-cols-2"
      }`}
    >
      <div className="order-1">{isRegister ? panel : form}</div>
      <div className="order-2">{isRegister ? form : panel}</div>
    </main>
  );
}
