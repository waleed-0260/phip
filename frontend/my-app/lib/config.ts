export const config = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000",
  siteName: "Pakistan Health Information Platform",
} as const;

export const navLinks = [
  { label: "About", href: "/#about" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Security", href: "/#security" },
  { label: "FAQ", href: "/#faq" },
] as const;

export const footerLinks = [
  { label: "About", href: "/#about" },
  { label: "Security", href: "/#security" },
  { label: "FAQ", href: "/#faq" },
  { label: "Privacy", href: "/#security" },
  { label: "Terms", href: "/#faq" },
] as const;
