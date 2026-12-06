import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";

// Plus Jakarta Sans: geometría redondeada que acompaña el estilo neumórfico.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gestión Presupuestaria",
  description: "Plataforma de gestión, control y optimización de presupuestos.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const context = await getCurrentUserContext();

  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${jakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>{context ? <AppShell email={context.email}>{children}</AppShell> : children}</ThemeProvider>
      </body>
    </html>
  );
}
