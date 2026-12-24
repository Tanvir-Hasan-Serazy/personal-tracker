-- Defense-in-depth checks for values that are also validated by the application.
ALTER TABLE "Activity"
    ADD CONSTRAINT "Activity_totalSeconds_nonnegative_check"
        CHECK ("totalSeconds" >= 0),
    ADD CONSTRAINT "Activity_targetSeconds_positive_check"
        CHECK ("targetSeconds" IS NULL OR "targetSeconds" > 0);

ALTER TABLE "ActivityDay"
    ADD CONSTRAINT "ActivityDay_trackedSeconds_positive_check"
        CHECK ("trackedSeconds" > 0);

ALTER TABLE "DailyLog"
    ADD CONSTRAINT "DailyLog_calories_bounded_check"
        CHECK ("calories" >= 0 AND "calories" <= 100000);

CREATE UNIQUE INDEX "Activity_one_running_timer_key"
    ON "Activity" (("timerStartedAt" IS NOT NULL))
    WHERE "timerStartedAt" IS NOT NULL;
