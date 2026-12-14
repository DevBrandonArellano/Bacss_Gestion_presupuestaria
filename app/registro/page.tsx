import Link from "next/link";
import { AuthLayout } from "@/components/auth/auth-layout";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { signUp } from "@/lib/data/auth/actions";
import { getI18n } from "@/lib/i18n/server";

export default async function RegisterPage() {
  const { d } = await getI18n();
  return (
    <AuthLayout title={d.auth.register.title}>
      <CredentialsForm action={signUp} submitLabel={d.auth.register.submit} pendingLabel={d.auth.register.pending} />
      <p className="text-center text-sm text-muted-foreground">
        {d.auth.register.hasAccount}{" "}
        <Link href="/login" className="font-bold text-primary underline-offset-4 hover:underline">
          {d.auth.register.signInLink}
        </Link>
      </p>
    </AuthLayout>
  );
}
