import type { Metadata } from "next";
import Link from "next/link";
import AuthLayout from "@/components/AuthLayout";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      variant="login"
      panelTitle="Recover access securely."
      formTitle="Forgot password"
      formDescription="Enter your hospital license number and the email you registered with. If they match, we will email you a secure reset link."
      footer={
        <>
          Remember your password?{" "}
          <Link
            href="/login"
            className="font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
          >
            Back to login
          </Link>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
