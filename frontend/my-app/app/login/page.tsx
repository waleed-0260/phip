import type { Metadata } from "next";
import Link from "next/link";
import AuthLayout from "@/components/AuthLayout";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Login",
};

export default function LoginPage() {
  return (
    <AuthLayout
      variant="login"
      panelTitle="Your health record. Protected."
      formTitle="Login"
      formDescription="Access your hospital account to view and sync patient records."
        footer={
          <>
            New here?{" "}
            <Link
              href="/register"
              className="font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
            >
              Register
            </Link>
            <span className="mx-2 text-green-70">|</span>
            Staff member?{" "}
            <Link
              href="/staff-login"
              className="font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
            >
              Staff login
            </Link>
          </>
        }
    >
      <LoginForm />
    </AuthLayout>
  );
}
