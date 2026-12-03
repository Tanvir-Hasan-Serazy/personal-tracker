# Spec Delta

## Purpose

Lets the owner see, per activity, which local calendar days had tracked time and how long the current and best consecutive-day streaks are.

## ADDED Requirements

### Requirement: Daily activity records

The system SHALL keep at most one daily entry per activity and local calendar date, holding the whole seconds tracked that date. Entries SHALL come only from time committed by stopping or switching a timer, split at local midnights in `APP_TIMEZONE`; multiple sessions on one date SHALL aggregate. A date with at least one tracked second SHALL be complete. Starting totals, total corrections, and renames SHALL NOT affect entries; deleting an activity SHALL delete them.

#### Scenario: Stopping a timer marks the local date

- **WHEN** an activity with no entries runs for 2 hours and the owner stops it on 3 December in `APP_TIMEZONE`
- **THEN** 3 December is recorded with 7,200 tracked seconds and shown as complete

#### Scenario: Multiple sessions on one date aggregate

- **WHEN** the owner tracks 30 minutes and later 45 minutes for the same activity on 3 December
- **THEN** one 3 December entry holds 4,500 seconds

#### Scenario: A session crossing midnight marks both dates

- **WHEN** a timer runs from 23:30 on 3 December to 00:30 on 4 December
- **THEN** 3 December records 1,800 seconds and 4 December records 1,800 seconds

#### Scenario: Switching commits the previous activity's time

- **WHEN** the owner switches from a running activity to another activity on 3 December
- **THEN** the first activity's elapsed seconds are recorded on 3 December before the second activity starts

#### Scenario: Starting totals and corrections do not create days

- **WHEN** the owner creates an activity with a 400-hour starting total or corrects its total
- **THEN** no calendar date becomes complete from that value alone

#### Scenario: Deleting an activity removes its daily records

- **WHEN** the owner deletes an activity with completed dates
- **THEN** its daily records and calendar are removed with it

#### Scenario: A running timer is not complete yet

- **WHEN** an activity's timer is still running on 3 December
- **THEN** 3 December is not marked complete until the timer is stopped or switched

#### Scenario: Local midnight follows APP_TIMEZONE

- **WHEN** it is 00:30 on 3 December in `APP_TIMEZONE` while the UTC date is still 2 December
- **THEN** committed time is recorded on 3 December

### Requirement: Current streak

The system SHALL compute an activity's current streak as the number of consecutive complete dates ending today or yesterday in `APP_TIMEZONE`. When today is complete, the streak ends today. When today is incomplete but yesterday is complete, the streak remains through yesterday. When neither is complete, the current streak SHALL be 0. Future dates SHALL be ignored.

#### Scenario: Consecutive days including today

- **WHEN** 2 and 3 December are complete and today is 3 December
- **THEN** the current streak is 2 days

#### Scenario: Today is not complete yet

- **WHEN** 1 and 2 December are complete and today is 3 December
- **THEN** the current streak remains 2 days through yesterday

#### Scenario: A gap resets the current streak

- **WHEN** 1 and 3 December are complete and today is 4 December
- **THEN** the current streak is 1 day

#### Scenario: No complete dates

- **WHEN** an activity has no complete dates
- **THEN** the current streak is 0 days

#### Scenario: A streak crosses a month or year boundary

- **WHEN** 31 December and 1 January are complete
- **THEN** the current streak is 2 days

### Requirement: Longest streak

The system SHALL compute an activity's longest streak as the greatest number of consecutive complete dates in its full history up to today in `APP_TIMEZONE`. A tie SHALL keep the same value, and an activity with no complete dates SHALL have a longest streak of 0.

#### Scenario: A ten-day run

- **WHEN** an activity has ten consecutive complete dates
- **THEN** the longest streak is 10 days

#### Scenario: Gaps split runs

- **WHEN** an activity has a 3-day run and a later 5-day run
- **THEN** the longest streak is 5 days

#### Scenario: Tied runs keep one value

- **WHEN** an activity has two separate 4-day runs
- **THEN** the longest streak is 4 days

#### Scenario: No complete dates

- **WHEN** an activity has no complete dates
- **THEN** the longest streak is 0 days

### Requirement: Streak calendar

The system SHALL show a month calendar for each activity, opened on the current month in `APP_TIMEZONE`, with previous and next month navigation that does not go beyond the current month. Complete dates SHALL be visibly marked, today SHALL be distinguished even when incomplete, future dates SHALL be shown as unavailable rather than missed, and each date SHALL expose an accessible label with its date and tracked duration or empty state.

#### Scenario: Complete dates are marked

- **WHEN** 3 and 4 December are complete
- **THEN** those dates are visibly marked in the December calendar

#### Scenario: Today is distinguished but not complete

- **WHEN** today is 3 December and no time is recorded for it
- **THEN** 3 December is distinguished from other dates without being marked complete

#### Scenario: Future dates are unavailable

- **WHEN** the calendar shows dates after today
- **THEN** those dates are shown as unavailable rather than missed

#### Scenario: Previous months show history

- **WHEN** the owner navigates to a previous month with complete dates
- **THEN** those complete dates remain marked

#### Scenario: Next navigation stops at the current month

- **WHEN** the calendar is showing the current month
- **THEN** further next-month navigation is unavailable

#### Scenario: Dates have accessible labels

- **WHEN** a date is rendered in the calendar
- **THEN** it announces the date and either its tracked duration or that no time was tracked

#### Scenario: A month with no records

- **WHEN** an activity has no complete dates in the displayed month
- **THEN** the calendar shows an empty month without losing navigation

### Requirement: Activity streak summary

The dashboard SHALL show each activity's current streak and longest streak in days, along with access to that activity's calendar. Streak values and calendars SHALL be scoped to the activity, and a new activity SHALL start with 0-day streaks and an empty calendar.

#### Scenario: Activities keep separate streaks

- **WHEN** "Coding" has a 2-day streak and "Reading" has none
- **THEN** each activity shows its own current and longest streak

#### Scenario: A new activity starts empty

- **WHEN** the owner creates a new activity
- **THEN** it shows 0-day current and longest streaks and an empty calendar

#### Scenario: Stopping a timer updates the summary

- **WHEN** the owner stops a timer on a date that was not previously complete
- **THEN** the activity's current and longest streak summaries reflect the new complete date

#### Scenario: Deleting an activity removes its summary

- **WHEN** the owner deletes an activity
- **THEN** its streak summary and calendar are removed from the dashboard
