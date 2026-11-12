"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "Who can see my records?",
    answer:
      "Your records are available to you and to registered hospitals authorized to treat you. Every access is recorded in a log you can see.",
  },
  {
    question: "How do I know which hospital viewed my data?",
    answer:
      "Your record includes an access log showing which registered hospital viewed your data, when, and the reason recorded for access.",
  },
  {
    question: "What if my hospital is not registered?",
    answer:
      "Ask your hospital to register on PHIP. Patient records are shared only with registered hospitals.",
  },
  {
    question: "Is my data stored in Pakistan?",
    answer:
      "PHIP is designed to store data in Pakistan. This is a prototype statement; the final policy will follow legal review.",
  },
  {
    question: "How do I register?",
    answer:
      "Hospitals can create an account from the Register page using their license number. Patient access is provided through participating hospitals.",
  },
];

export default function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="bg-mint py-16 sm:py-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-green sm:text-4xl">
          Frequently asked questions
        </h2>

        <div className="mt-8 border-t border-green-15">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            const buttonId = `faq-button-${index}`;
            const panelId = `faq-panel-${index}`;

            return (
              <div key={faq.question} className="border-b border-green-15">
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-semibold text-green transition-colors duration-200 ease-out hover:text-green-70"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-out ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  hidden={!isOpen}
                  className="pb-5 text-sm leading-7 text-green-70"
                >
                  <p>{faq.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
