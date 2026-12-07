import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";

import { requireSession } from "@/lib/auth/session";

async function ProtectedHome() {
  await connection();
  await requireSession();

  return <section>Hello World!</section>;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center bg-zinc-50 text-zinc-600">
          Loading your private tracker…
        </main>
      }
    >
      <ProtectedHome />
    </Suspense>
  );
}
