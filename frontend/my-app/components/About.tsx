export default function About() {
  return (
    <section id="about" className="bg-mint py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-green sm:text-4xl">
          About the platform
        </h2>
        <div className="mt-8 grid gap-6 text-base leading-8 text-green-70 lg:grid-cols-3">
          <p>
            The Pakistan Health Information Platform is a national system for
            storing patient health records from hospitals across Pakistan. It
            gives every patient one continuous record instead of a file that
            starts again at every hospital.
          </p>
          <p>
            Today, records are scattered across hospitals. Tests are repeated,
            prescriptions are lost, and emergencies are delayed while staff
            search for history. PHIP brings those records into one protected
            place.
          </p>
          <p>
            The platform serves two groups: registered hospitals that enter and
            use patient data, and patients who can securely access their own
            records, see who viewed them and control consent.
          </p>
        </div>
      </div>
    </section>
  );
}
