import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "../../components/AuthForms";
import { getSessionUser } from "../../lib/auth";

export const metadata: Metadata = { title: "Create Account" };

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return <RegisterForm />;
}
