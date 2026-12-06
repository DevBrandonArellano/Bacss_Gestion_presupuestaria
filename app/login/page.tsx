import Link from "next/link";
import { AuthLayout } from "@/components/auth/auth-layout";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { signIn } from "@/lib/data/auth/actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;

  return (
    <AuthLayout title="Iniciar sesión">
      {typeof error === "string" ? (
        <p className="rounded-2xl p-3 text-center text-sm text-destructive neu-inset-sm">{error}</p>
      ) : null}
      <CredentialsForm action={signIn} submitLabel="Entrar" pendingLabel="Entrando..." next={typeof next === "string" ? next : undefined} />
      <p className="text-center text-sm text-muted-foreground">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-bold text-primary underline-offset-4 hover:underline">
          Regístrate
        </Link>
      </p>
    </AuthLayout>
  );
}
