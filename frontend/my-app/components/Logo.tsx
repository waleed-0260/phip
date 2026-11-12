import Link from "next/link";

type LogoProps = {
  variant?: "green" | "white";
};

export default function Logo({ variant = "green" }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="Pakistan Health Information Platform home"
      className={`inline-flex items-center gap-3 ${
        variant === "white" ? "text-white" : "text-green"
      }`}
    >
      <svg
        viewBox="0 0 32 36"
        aria-hidden="true"
        className="h-9 w-8 shrink-0"
        fill="none"
      >
        <path
          d="M16 2.5 28.5 7v10.2c0 8.2-5.1 14.3-12.5 16.3C8.6 31.5 3.5 25.4 3.5 17.2V7L16 2.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 10.5a6.5 6.5 0 1 0 0 13 7.6 7.6 0 0 1 0-13Z"
          fill="currentColor"
        />
        <circle cx="22.8" cy="14.2" r="1.1" fill="currentColor" />
      </svg>
      <span className="font-heading text-[11px] font-semibold leading-tight tracking-[0.08em] sm:text-xs">
        <span className="block">PAKISTAN HEALTH</span>
        <span className="block">INFORMATION PLATFORM</span>
      </span>
    </Link>
  );
}
