import Link from "next/link";
import type { ReactNode } from "react";

export type ButtonVariant = "solid" | "outline" | "white" | "outline-white";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-semibold transition-colors duration-200 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

const variants: Record<ButtonVariant, string> = {
  solid:
    "bg-green text-white hover:opacity-90 focus-visible:outline-green",
  outline:
    "border border-green bg-white text-green hover:bg-mint focus-visible:outline-green",
  white:
    "bg-white text-green hover:bg-mint focus-visible:outline-white",
  "outline-white":
    "border border-white bg-transparent text-white hover:bg-white hover:text-green focus-visible:outline-white",
};

export function buttonStyles(
  variant: ButtonVariant = "solid",
  className = "",
): string {
  return `${base} ${variants[variant]} ${className}`;
}

type ButtonLinkProps = {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
};

export default function ButtonLink({
  href,
  variant = "solid",
  className = "",
  children,
}: ButtonLinkProps) {
  return (
    <Link href={href} className={buttonStyles(variant, className)}>
      {children}
    </Link>
  );
}
