import Link from "next/link";
import { AuthLayout } from "@/components/auth/auth-layout";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { signUp } from "@/lib/data/auth/actions";

export default function RegisterPage() {
  return (
    <AuthLayout title="Crear cuenta">
      <CredentialsForm action={signUp} submitLabel="Crear cuenta" pendingLabel="Creando..." />
      <p className="text-center text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-bold text-primary underline-offset-4 hover:underline">
          Inicia sesión
        </Link>
      </p>
    </AuthLayout>
  );
}
