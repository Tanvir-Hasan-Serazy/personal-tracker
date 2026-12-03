# Spec Delta

## Purpose

Record one daily entry of calories consumed and workout body parts trained, while keeping recent days easy to review and correct.

## ADDED Requirements

### Requirement: One entry per calendar date

The system SHALL store at most one daily log per calendar date and SHALL use the configured application timezone to determine dates. Saving a date that already has a log SHALL update the existing entry instead of creating a duplicate. Future dates SHALL be rejected.

#### Scenario: First save creates an entry

- **WHEN** the owner saves a daily log for a date that has no entry
- **THEN** a new entry is stored for that date

#### Scenario: Saving the same date updates the entry

- **WHEN** the owner saves a daily log for a date that already has an entry
- **THEN** the existing entry is updated and no duplicate is created

#### Scenario: Future dates are rejected

- **WHEN** the owner selects or submits a date after today in the configured timezone
- **THEN** the system rejects the date and shows a validation message

#### Scenario: Today follows the configured timezone

- **WHEN** it is 00:30 on 3 December in the configured application timezone even though the UTC date is still 2 December
- **THEN** the dashboard treats 3 December as today

### Requirement: Calorie entry

The system SHALL accept a whole-number calorie intake from 0 through 100,000 for a daily log. It SHALL reject negative, fractional, or larger values.

#### Scenario: Valid calories are saved

- **WHEN** the owner saves 2,150 calories for a date
- **THEN** the entry shows 2,150 calories when loaded again

#### Scenario: Invalid calories are rejected

- **WHEN** the owner submits a negative, fractional, or above-100,000 calorie value
- **THEN** the system rejects the submission and shows a validation message

### Requirement: Workout body parts

The system SHALL let the owner select zero or more supported body parts for a daily log. The supported set SHALL be Legs, Back, Chest, Shoulders, Arms, Core, Glutes, Cardio, and Full Body. Repeated selections SHALL be stored once.

#### Scenario: Multiple body parts are saved

- **WHEN** the owner saves a daily log with Legs, Back, and Core selected
- **THEN** the entry shows all three body parts when loaded again

#### Scenario: No body parts selected

- **WHEN** the owner saves a daily log with no body parts selected
- **THEN** the entry is stored with an empty workout selection

#### Scenario: Duplicate body parts are collapsed

- **WHEN** the same body part is submitted more than once for one daily log
- **THEN** the entry stores and displays that body part only once

### Requirement: Load and edit any date

The owner SHALL be able to choose any date up to today and load its existing entry into the daily log form. Saving SHALL replace that date's calories and body parts with the submitted values.

#### Scenario: Existing date loads into the form

- **WHEN** the owner selects a past date that has an entry
- **THEN** the form shows that entry's calories and selected body parts

#### Scenario: Empty date loads an empty form

- **WHEN** the owner selects a past date without an entry
- **THEN** the form shows empty calorie and body-part inputs for that date

#### Scenario: Edited values replace the old entry

- **WHEN** the owner changes the calories or body parts for a saved date and saves
- **THEN** the updated values replace the previous values for that date

### Requirement: Recent daily history

The dashboard SHALL show the seven most recent calendar days, including today, in reverse chronological order. Each day SHALL show its calories and body parts when an entry exists, or an unlogged state when no entry exists.

#### Scenario: Recent entries are listed

- **WHEN** the owner has daily logs within the last seven days
- **THEN** the dashboard lists those days newest first with their calories and body parts

#### Scenario: Days without entries are marked unlogged

- **WHEN** a day in the last seven days has no entry
- **THEN** the dashboard shows that day as unlogged instead of showing empty values as if they were saved
