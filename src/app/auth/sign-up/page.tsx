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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#11140f] px-5 py-8 text-[#f2f3eb] sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.16] bg-[linear-gradient(rgba(225,232,207,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(225,232,207,0.07)_1px,transparent_1px)] bg-size-[64px_64px] mask-[radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-[28px] border border-white/9 bg-[#171b16] shadow-[0_32px_100px_rgba(0,0,0,0.42)] lg:min-h-162.5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex flex-col justify-between border-b border-white/8 p-7 sm:p-10 lg:border-b-0 lg:border-r lg:p-14">
          <div className="py-12 lg:py-0">
            <div className="mb-7 flex size-12 items-center justify-center rounded-2xl border border-[#d6e78b]/20 bg-[#d6e78b]/8 text-[#d6e78b]">
              <Activity aria-hidden="true" size={22} strokeWidth={1.8} />
            </div>
            <h1 className="max-w-lg text-4xl font-medium leading-[1.08] tracking-[-0.045em] text-[#f2f3eb] sm:text-5xl">
              Start with one focused day.
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-[#a5aa9d]">
              Create the owner account for your private tracker. This setup
              closes automatically once the account is created.
            </p>
            <div className="mt-10 max-w-md divide-y divide-white/8 border-y border-white/8">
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

          <p className="text-xs text-[#73796e]">
            Private by design. This space is for one.
          </p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-97.5">
            <div className="mb-8">
              <h2 className="text-3xl font-medium tracking-[-0.035em] text-[#f2f3eb]">
                Create your account
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#969c90]">
                Set up the one account that can access this tracker.
              </p>
            </div>

            <SignUpForm />

            <div className="mt-8 flex items-start gap-3 border-t border-white/8 pt-5 text-xs leading-5 text-[#7f8579]">
              <LockKeyhole
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#a8b66b]"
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
      <span className="text-[#c8d778]">{icon}</span>
      <div>
        <p className="text-sm font-medium text-[#e3e5dc]">{title}</p>
        <p className="mt-0.5 text-xs text-[#848a7e]">{detail}</p>
      </div>
    </div>
  );
}

function SetupFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#11140f] px-6 text-[#a5aa9d]">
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
