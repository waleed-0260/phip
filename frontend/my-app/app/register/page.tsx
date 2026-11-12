import type { Metadata } from "next";
import Link from "next/link";
import AuthLayout from "@/components/AuthLayout";
import RegisterForm from "@/components/RegisterForm";

export const metadata: Metadata = {
  title: "Register",
};

export default function RegisterPage() {
  return (
    <AuthLayout
      variant="register"
      panelTitle="Create your account"
      panelPoints={[
        "Registered hospitals only",
        "Patient-controlled access",
        "Every access is logged",
      ]}
      formTitle="Register your hospital"
      formDescription="Create an account for your hospital. Only registered hospitals can access patient records."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
          >
            Login
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthLayout>
  );
}
