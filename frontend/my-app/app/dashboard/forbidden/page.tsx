import type { Metadata } from "next";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";

export const metadata: Metadata = {
  title: "Access denied",
};

export default function ForbiddenPage() {
  return (
    <div>
      <PageHeader
        title="403 — Access denied"
        description="Your current role does not have permission to view this page."
      />

      <Card className="mt-6 max-w-2xl">
        <p className="text-sm leading-7 text-green-70">
          If you believe this is a mistake, ask an administrator to review your
          assigned role. Any role change takes effect on your next request — you
          do not need to sign in again.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/dashboard">Back to dashboard</ButtonLink>
          <ButtonLink href="/login" variant="outline">
            Sign in as another user
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
