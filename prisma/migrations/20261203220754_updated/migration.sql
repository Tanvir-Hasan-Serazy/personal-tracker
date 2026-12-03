-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "totalSeconds" INTEGER NOT NULL,
    "targetSeconds" INTEGER,
    "timerStartedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- Activity names are unique regardless of letter case.
CREATE UNIQUE INDEX "Activity_name_lower_key"
ON "Activity" (LOWER("name"));

-- Total time can be zero, but not negative.
ALTER TABLE "Activity"
ADD CONSTRAINT "Activity_totalSeconds_nonnegative"
CHECK ("totalSeconds" >= 0);

-- A target, when present, must be positive.
ALTER TABLE "Activity"
ADD CONSTRAINT "Activity_targetSeconds_positive"
CHECK ("targetSeconds" IS NULL OR "targetSeconds" > 0);

-- Only one activity may have a running timer.
CREATE UNIQUE INDEX "Activity_one_running_timer_key"
ON "Activity" ((TRUE))
WHERE "timerStartedAt" IS NOT NULL;