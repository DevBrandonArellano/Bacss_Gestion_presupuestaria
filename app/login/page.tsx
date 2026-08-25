import Link from "next/link";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { signIn } from "@/lib/data/auth/actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-semibold">Iniciar sesión</h1>
        <p className="text-sm text-muted-foreground">Gestión Presupuestaria</p>
      </div>
      {typeof error === "string" ? <p className="text-sm text-destructive">{error}</p> : null}
      <CredentialsForm action={signIn} submitLabel="Entrar" pendingLabel="Entrando..." />
      <p className="text-sm text-muted-foreground">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-medium text-primary underline-offset-4 hover:underline">
          Regístrate
        </Link>
      </p>
    </div>
  );
}
