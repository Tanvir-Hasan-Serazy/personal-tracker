import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Activity, CalendarDays, Clock3, LockKeyhole } from "lucide-react";

import { SignUpForm } from "@/components/auth/sign-up-form";
import { prisma } from "@/lib/prisma";

async function InitialOwnerSetup() {
  await connection();

  const claim = await prisma.ownerSetupClaim.findUnique({
    where: { id: "OWNER" },
    select: { id: true },
  });

  if (claim) {
    redirect("/auth/sign-in");
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-background px-5 py-8 text-foreground sm:px-8">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-3xl border border-border bg-card shadow-[0_24px_70px_rgba(29,32,33,0.28)] lg:min-h-162.5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex flex-col justify-between border-b border-border bg-sidebar p-7 text-sidebar-foreground sm:p-10 lg:border-r lg:border-b-0 lg:p-14">
          <div className="py-12 lg:py-0">
            <div className="mb-7 flex size-12 items-center justify-center rounded-xl border border-sidebar-border bg-sidebar-accent text-primary">
              <Activity aria-hidden="true" size={22} strokeWidth={1.8} />
            </div>
            <h1 className="max-w-lg text-4xl font-medium leading-[1.08] tracking-[-0.045em] text-foreground sm:text-5xl">
              Start with one focused day.
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
              Create the owner account for your private tracker. This setup
              closes automatically once the account is created.
            </p>
            <div className="mt-10 max-w-md divide-y divide-sidebar-border border-y border-sidebar-border">
              <SetupFeature
                icon={<Clock3 aria-hidden="true" size={17} />}
                title="Time, carried forward"
                detail="Keep a running record of what you practice."
              />
              <SetupFeature
                icon={<CalendarDays aria-hidden="true" size={17} />}
                title="Days, made visible"
                detail="See the small commitments add up."
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Private by design. This space is for one.
          </p>
        </section>

        <section className="flex items-center justify-center bg-card p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-97.5">
            <div className="mb-8">
              <h2 className="text-3xl font-medium tracking-[-0.035em] text-card-foreground">
                Create your account
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Set up the one account that can access this tracker.
              </p>
            </div>

            <SignUpForm />

            <div className="mt-8 flex items-start gap-3 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
              <LockKeyhole
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-primary"
                size={15}
              />
              <p>
                Registration closes after setup. Additional accounts cannot be
                created.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function SetupFeature({
  icon,
  title,
  detail,
}: {
  icon: React.ReactNode;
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

function SetupFallback() {
  return (
  <main className="flex flex-1 items-center justify-center bg-background px-6 text-muted-foreground">
      <span className="text-sm">Checking owner setup…</span>
    </main>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<SetupFallback />}>
      <InitialOwnerSetup />
    </Suspense>
  );
}
