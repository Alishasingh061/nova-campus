import { redirect } from "next/navigation";
import { LoginForm } from "../../components/AuthForms";
import { getSessionUser } from "../../lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  const params = await searchParams;
  return <LoginForm nextPath={params.next ?? "/dashboard"} />;
}
