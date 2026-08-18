import Link from "next/link";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { signUp } from "@/lib/data/auth/actions";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-semibold">Crear cuenta</h1>
        <p className="text-sm text-muted-foreground">Gestión Presupuestaria</p>
      </div>
      <CredentialsForm action={signUp} submitLabel="Crear cuenta" pendingLabel="Creando..." />
      <p className="text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}
