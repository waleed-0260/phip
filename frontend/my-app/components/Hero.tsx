import ButtonLink from "./ButtonLink";

export default function Hero() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <h1 className="max-w-3xl font-heading text-4xl font-semibold leading-tight tracking-tight text-green sm:text-5xl">
          One national health record, shared only with registered hospitals.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-green-70">
          Every visit, diagnosis, prescription and lab report in one protected
          place, so patients get safer, faster care at any hospital in Pakistan.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/register">Register</ButtonLink>
          <ButtonLink href="/login" variant="outline">
            Login
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
