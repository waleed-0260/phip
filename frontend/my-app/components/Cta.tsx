import ButtonLink from "./ButtonLink";

export default function Cta() {
  return (
    <section className="bg-green py-16 text-white sm:py-20">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
        <h2 className="max-w-2xl font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Join the national health record.
        </h2>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/register" variant="white">
            Register
          </ButtonLink>
          <ButtonLink href="/login" variant="outline-white">
            Login
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
