import Link from "next/link";
import { AuthLayout } from "@/components/auth/auth-layout";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { signIn } from "@/lib/data/auth/actions";
import { getI18n } from "@/lib/i18n/server";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  const { d } = await getI18n();

  return (
    <AuthLayout title={d.auth.login.title}>
      {typeof error === "string" ? (
        <p className="rounded-2xl p-3 text-center text-sm text-destructive neu-inset-sm">{d.auth.errors.linkError}</p>
      ) : null}
      <CredentialsForm action={signIn} submitLabel={d.auth.login.submit} pendingLabel={d.auth.login.pending} next={typeof next === "string" ? next : undefined} />
      <p className="text-center text-sm text-muted-foreground">
        {d.auth.login.noAccount}{" "}
        <Link href="/registro" className="font-bold text-primary underline-offset-4 hover:underline">
          {d.auth.login.signUpLink}
        </Link>
      </p>
    </AuthLayout>
  );
}
