import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/data/auth/auth";

// Endpoints de Better Auth (p. ej. GET /api/auth/verify-email, el enlace del
// correo de confirmación). proxy.ts deja pasar /api/* sin exigir sesión.
export const { GET, POST } = toNextJsHandler(auth);
