import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MainNav } from "@/components/layout/main-nav";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";

const geistSans = Geist({
  variable: "--font-geist-sans",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {context ? <MainNav /> : null}
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
