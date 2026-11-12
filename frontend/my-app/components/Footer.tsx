import Link from "next/link";
import Logo from "./Logo";
import { footerLinks } from "@/lib/config";

export default function Footer() {
  return (
    <footer className="bg-green text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.5fr_1fr] lg:px-8">
        <div>
          <Logo variant="white" />
          <p className="mt-5 max-w-md text-sm leading-6 text-mint">
            A national platform for patient health records, connecting
            registered hospitals and the patients they serve across Pakistan.
          </p>
          <p className="mt-4 text-sm text-mint">
            Contact: contact@phip.gov.pk (placeholder)
          </p>
        </div>

        <nav aria-label="Footer" className="lg:justify-self-end">
          <ul className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-2">
            {footerLinks.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  className="transition-colors duration-200 ease-out hover:text-mint"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-mint">
        <div className="mx-auto max-w-7xl px-4 py-5 text-xs leading-5 text-mint sm:px-6 lg:px-8">
          © PHIP. Prototype interface, not yet an official government service.
        </div>
      </div>
    </footer>
  );
}
