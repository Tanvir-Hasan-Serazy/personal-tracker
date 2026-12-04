# Spec Delta

## Purpose

Let the owner build cumulative focused-time totals per named activity, run a persistent timer, and see progress toward optional hour targets.

## ADDED Requirements

### Requirement: Activity management

The system SHALL let the owner create activities with a unique name and an optional positive hour target. The database SHALL enforce exact name uniqueness, and backend validation SHALL reject trimmed activity names that match existing names while ignoring case. The owner SHALL be able to rename an activity, adjust its total and target, and delete it after confirmation. When editing, the current total SHALL be shown and remain correctable.

#### Scenario: Duplicate name is rejected

- **WHEN** the owner tries to create an activity whose trimmed name matches an existing trimmed name while ignoring case
- **THEN** the system rejects the duplicate and keeps the existing activity unchanged

#### Scenario: Delete an activity

- **WHEN** the owner confirms deletion of an activity
- **THEN** the activity is removed from the dashboard and its stored total is no longer shown

### Requirement: Explicit starting total and target

The system SHALL require an explicitly entered non-negative starting total when creating an activity. The starting total SHALL accept `0`, decimal hours such as `9.5`, or hours and minutes such as `9:30` (9 hours 30 minutes), and SHALL be stored at whole-second precision. The system SHALL reject a missing starting total rather than defaulting it to zero. The optional target SHALL accept the same decimal or hours-and-minutes formats and SHALL be greater than zero.

#### Scenario: Create an activity with existing progress

- **WHEN** the owner creates "Learn programming" with a 400-hour starting total and a 500-hour target
- **THEN** the activity appears with 400 hours tracked and 80 percent of its target complete

#### Scenario: Fresh activity starts at zero

- **WHEN** the owner enters 0 as the starting total
- **THEN** the activity appears with 0 hours tracked

#### Scenario: Equivalent duration formats are accepted

- **WHEN** the owner enters 9.5 hours as the starting total and 9:30 as the target
- **THEN** the activity appears with 9 hours 30 minutes tracked against a 9-hour-30-minute target

#### Scenario: Missing starting total is rejected

- **WHEN** the owner submits a new activity without a starting total
- **THEN** the system rejects the submission and shows a validation message
- **AND** no activity is created

#### Scenario: Invalid starting total or target is rejected

- **WHEN** the owner submits a negative starting total, a seconds-bearing value such as 9:30:15, a malformed value, or a target that is zero or negative
- **THEN** the system rejects the submission and shows a validation message

### Requirement: Start a timer

The system SHALL start a timer for an activity and record the server time at which it started. Starting a timer SHALL stop any other running activity first and add that activity's elapsed time to its total. Starting a timer that is already running SHALL have no effect.

#### Scenario: Start a timer

- **WHEN** the owner starts a timer for an activity that is not running
- **THEN** the activity shows a running state and its elapsed time begins increasing

#### Scenario: Switch the running activity

- **WHEN** the owner starts a timer for a second activity while another activity is running
- **THEN** the first activity's elapsed time is added to its total, its timer stops, and the second activity starts running

#### Scenario: Restarting a running timer is a no-op

- **WHEN** the owner starts a timer for the activity that is already running
- **THEN** the original start time is preserved and the activity's total does not change

### Requirement: Stop accumulates elapsed time

Stopping a running timer SHALL add its elapsed duration, measured in whole seconds, to the activity's cumulative total and clear the running state. Stopping an activity that is not running SHALL make no change and SHALL report that no timer is running.

#### Scenario: Stopped time adds to the previous total

- **WHEN** an activity with 400 hours tracked runs for 2 hours and the owner stops the timer
- **THEN** the activity's cumulative total becomes 402 hours

#### Scenario: Stopping an inactive timer is rejected

- **WHEN** the owner tries to stop an activity that is not running
- **THEN** the system reports that no timer is running and the activity's total is unchanged

### Requirement: Timer survives reloads

The system SHALL derive elapsed time from the stored start time so a running timer continues to progress after a page reload, navigation, or serverless cold start. Changing an activity's name, target, or total SHALL NOT reset its running start time.

#### Scenario: Reload keeps a timer running

- **WHEN** the owner reloads the dashboard 10 minutes after starting a timer
- **THEN** the running timer shows at least 10 minutes of elapsed time and remains stoppable

#### Scenario: Editing a running activity preserves its timer

- **WHEN** the owner renames a running activity or changes its target
- **THEN** the activity remains running with the same start time and accumulated elapsed time

#### Scenario: Deleting a running activity discards its timer

- **WHEN** the owner confirms deletion of an activity that is currently running
- **THEN** the activity and its unrecorded elapsed time are removed, and no other activity starts running

### Requirement: Target progress

For an activity with a target, the system SHALL show its cumulative total against the target and a completed state when the total is at least the target. A cumulative total SHALL be allowed to exceed the target.

#### Scenario: Progress toward a target

- **WHEN** an activity has 400 hours tracked against a 500-hour target
- **THEN** the dashboard shows 80 percent progress and the remaining 100 hours

#### Scenario: Completed target

- **WHEN** an activity's cumulative total reaches or exceeds its target
- **THEN** the dashboard shows the activity as complete while continuing to show its full total

#### Scenario: Activity without a target

- **WHEN** an activity has no target
- **THEN** the dashboard shows its cumulative total without a progress bar or completed state

### Requirement: Activity overview

The dashboard SHALL show every activity with its cumulative time, whether it is running, and its target progress when configured. When no activities exist, the dashboard SHALL show an empty state that prompts the owner to create one.

#### Scenario: Overview lists all activities

- **WHEN** the owner has multiple activities
- **THEN** each activity is listed with its cumulative time and running state

#### Scenario: Empty activity list

- **WHEN** no activities have been created
- **THEN** the dashboard shows an empty state explaining how to add the first activity

### Requirement: Time display

The system SHALL display cumulative totals in hours and minutes and the running timer in hours, minutes, and seconds.

#### Scenario: Cumulative total formatting

- **WHEN** an activity has 402 hours and 15 minutes tracked
- **THEN** its total is displayed as 402h 15m

#### Scenario: Running timer formatting

- **WHEN** an activity has been running for 1 hour, 2 minutes, and 3 seconds
- **THEN** its running timer is displayed as 1h 02m 03s
