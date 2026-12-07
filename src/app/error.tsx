"use client";

export default function Error({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main
      role="alert"
      className="flex flex-1 items-center justify-center bg-background px-6 py-16 text-foreground"
    >
      <section className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold tracking-tight">
          We couldn’t load your tracker
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong while checking your session or loading your
          information. Please try again.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
