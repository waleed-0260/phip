import type { Metadata } from "next";
import Link from "next/link";
import AuthLayout from "@/components/AuthLayout";
import StaffLoginForm from "@/components/StaffLoginForm";

export const metadata: Metadata = {
  title: "Staff login",
};

export default function StaffLoginPage() {
  return (
    <AuthLayout
      variant="login"
      panelTitle="Hospital workspace access."
      formTitle="Staff login"
      formDescription="Sign in with your staff email to access your assigned workspace."
      footer={
        <>
          Need the hospital account login?{" "}
          <Link
            href="/login"
            className="font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
          >
            Hospital login
          </Link>
        </>
      }
    >
      <StaffLoginForm />
    </AuthLayout>
  );
}
