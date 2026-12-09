import { ResetPasswordForm } from "../../components/AuthForms";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  return <ResetPasswordForm initialToken={params.token ?? ""} />;
}
