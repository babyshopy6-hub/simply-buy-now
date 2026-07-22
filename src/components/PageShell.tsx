import { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";

export function PageShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
          {eyebrow && (
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">
              {eyebrow}
            </p>
          )}
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          {subtitle && (
            <p className="mt-3 max-w-2xl text-sm text-primary-foreground/80 sm:text-base">
              {subtitle}
            </p>
          )}
        </div>
      </section>
      <main className="mx-auto max-w-6xl px-4 py-10">{children}</main>
      <SiteFooter />
    </div>
  );
}
