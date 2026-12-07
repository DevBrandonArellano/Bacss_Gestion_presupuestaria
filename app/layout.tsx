import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { I18nProvider } from "@/components/i18n/i18n-provider";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { headers } from "next/headers";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { notificationRepository } from "@/lib/data/repositories/notification-repository";
import { organizationRepository } from "@/lib/data/repositories/organization-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";

// Plus Jakarta Sans: geometría redondeada que acompaña el estilo neumórfico.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getI18n();
  return { title: d.shell.meta.title, description: d.shell.meta.description };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const context = await getCurrentUserContext();
  const unreadCount = context
    ? await withOrgContext(context.organizationId, (tx) => notificationRepository.unreadCount(tx, context.userId))
    : 0;
  const organizations = context ? await organizationRepository.listForUser(context.userId) : [];
  // Nonce de la CSP (proxy.ts): el script inline de next-themes lo necesita para ejecutarse.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const { locale, d } = await getI18n();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${jakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider nonce={nonce}>
          <I18nProvider locale={locale} dictionary={d}>
            {context ? (
              <AppShell
                email={context.email}
                unreadCount={unreadCount}
                organizations={organizations}
                activeOrganizationId={context.organizationId}
                canSeeAudit={can(context.role, "audit:read")}
              >
                {children}
              </AppShell>
            ) : (
              children
            )}
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
