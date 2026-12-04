import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  LockKeyhole,
} from "lucide-react";

import { SignInForm } from "@/components/auth/sign-in-form";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

async function SignInGate() {
  await connection();
  const { data: session } = await auth.getSession();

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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#11140f] px-5 py-8 text-[#f2f3eb] sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.16] bg-[linear-gradient(rgba(225,232,207,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(225,232,207,0.07)_1px,transparent_1px)] bg-size-[64px_64px] mask-[radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-[28px] border border-white/9 bg-[#171b16] shadow-[0_32px_100px_rgba(0,0,0,0.42)] lg:min-h-162.5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex flex-col justify-between border-b border-white/8 p-7 sm:p-10 lg:border-b-0 lg:border-r lg:p-14">
          <div className="py-12 lg:py-0">
            <h1 className="max-w-lg text-4xl font-medium leading-[1.08] tracking-[-0.045em] text-[#f2f3eb] sm:text-5xl">
              Make room for the work that matters.
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-[#a5aa9d]">
              A quieter place to build momentum, one focused day at a time.
            </p>

            <div className="mt-10 max-w-md divide-y divide-white/8 border-y border-white/8">
              <FeatureRow
                icon={<Clock3 aria-hidden="true" size={17} />}
                title="Time, carried forward"
                detail="Keep a running record of what you practice."
              />
              <FeatureRow
                icon={<CalendarDays aria-hidden="true" size={17} />}
                title="Days, made visible"
                detail="See the small commitments add up."
              />
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-97.5">
            <div className="mb-9">
              <h2 className="text-3xl font-medium tracking-[-0.035em] text-[#f2f3eb]">
                Welcome back
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#969c90]">
                Sign in to pick up where you left off.
              </p>
            </div>

            <SignInForm setupAvailable={setupAvailable} />

            <div className="mt-8 flex items-start gap-3 border-t border-white/8 pt-5 text-xs leading-5 text-[#7f8579]">
              <LockKeyhole
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#a8b66b]"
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
      <span className="text-[#c8d778]">{icon}</span>
      <div>
        <p className="text-sm font-medium text-[#e3e5dc]">{title}</p>
        <p className="mt-0.5 text-xs text-[#848a7e]">{detail}</p>
      </div>
    </div>
  );
}

function SignInFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#11140f] px-6 text-[#a5aa9d]">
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
