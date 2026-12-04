import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import AuthLayout from "@/components/AuthLayout";
import ResetPasswordForm from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
};

function ResetPasswordFallback() {
  return (
    <div className="rounded-md border border-green-15 bg-mint p-3 text-sm font-semibold text-green">
      Loading...
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      variant="login"
      panelTitle="Choose a strong new password."
      formTitle="Reset password"
      formDescription="Create a new password for your hospital account. Reset links expire 30 minutes after they are sent."
      footer={
        <>
          Need a new link?{" "}
          <Link
            href="/hospital/forgot-password"
            className="font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
          >
            Forgot password
          </Link>
        </>
      }
    >
      <Suspense fallback={<ResetPasswordFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
