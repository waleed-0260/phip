import type { ReactNode } from "react";

type CardProps = {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function Card({
  title,
  description,
  actions,
  children,
  className = "",
}: CardProps) {
  return (
    <section className={`rounded-md border border-green-15 bg-white ${className}`}>
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-green-15 px-4 py-4 sm:px-5">
          <div>
            {title ? (
              <h2 className="font-heading text-lg font-semibold text-green">{title}</h2>
            ) : null}
            {description ? <p className="mt-1 text-sm text-green-70">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}
