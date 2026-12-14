import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Activity, CalendarDays, Clock3, LockKeyhole } from "lucide-react";

import { SignInForm } from "@/components/auth/sign-in-form";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

async function SignInGate() {
  await connection();
  const session = await getSession();

  if (session?.user) {
    redirect("/");
  }

  const ownerClaim = await prisma.ownerSetupClaim.findUnique({
    where: { id: "OWNER" },
    select: { id: true },
  });

  return <SignInExperience setupAvailable={!ownerClaim} />;
}

function SignInExperience({ setupAvailable }: { setupAvailable: boolean }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-5 py-8 text-foreground sm:px-8">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-3xl border border-border bg-card shadow-[0_24px_70px_rgba(29,32,33,0.28)] lg:min-h-162.5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex flex-col justify-between border-b border-border bg-sidebar p-7 text-sidebar-foreground sm:p-10 lg:border-r lg:border-b-0 lg:p-14">
          <div className="py-12 lg:py-0">
            <div className="mb-7 flex size-12 items-center justify-center rounded-xl border border-sidebar-border bg-sidebar-accent text-primary">
              <Activity aria-hidden="true" size={22} strokeWidth={1.8} />
            </div>
            <h1 className="max-w-lg text-4xl font-medium leading-[1.08] tracking-[-0.045em] text-foreground sm:text-5xl">
              Make room for the work that matters.
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
              A quieter place to build momentum, one focused day at a time.
            </p>

            <div className="mt-10 max-w-md divide-y divide-sidebar-border border-y border-sidebar-border">
              <FeatureRow
                icon={
                  <Clock3
                    aria-hidden="true"
                    size={17}
                    className="text-primary"
                  />
                }
                title="Time, carried forward"
                detail="Keep a running record of what you practice."
              />
              <FeatureRow
                icon={
                  <CalendarDays
                    aria-hidden="true"
                    size={17}
                    className="text-primary"
                  />
                }
                title="Days, made visible"
                detail="See the small commitments add up."
              />
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center bg-card p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-97.5">
            <div className="mb-9">
              <h2 className="text-3xl font-medium tracking-[-0.035em] text-card-foreground">
                Welcome back
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sign in to pick up where you left off.
              </p>
            </div>

            <SignInForm setupAvailable={setupAvailable} />

            <div className="mt-8 flex items-start gap-3 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
              <LockKeyhole
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-primary"
                size={15}
              />
              <p>
                {setupAvailable
                  ? "This first account becomes the only account for your private tracker."
                  : "Your tracker is private. New account registration is disabled."}
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function FeatureRow({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-center gap-4 py-4">
      <span className="text-chart-2">{icon}</span>
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function SignInFallback() {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-6 text-muted-foreground">
      <span className="text-sm">Opening your private workspace…</span>
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<SignInFallback />}>
      <SignInGate />
    </Suspense>
  );
}
