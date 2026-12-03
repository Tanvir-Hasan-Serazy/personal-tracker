# Spec Delta

## Purpose

Restrict access to the owner's personal tracking data so every tracker page and mutation requires a valid owner account session.

## ADDED Requirements

### Requirement: Owner account sign-in

The system SHALL authenticate the owner with an email address and password. A valid credential pair SHALL create an authenticated session and show the dashboard; invalid credentials SHALL show a generic error without identifying which credential was incorrect.

#### Scenario: Correct credentials sign in

- **WHEN** the owner submits the correct email and password on the login page
- **THEN** an authenticated session is created and the dashboard is displayed

#### Scenario: Incorrect credentials are rejected

- **WHEN** a visitor submits an invalid email and/or password
- **THEN** the login page shows a generic sign-in error and no authenticated session is created

#### Scenario: Signed-in owner skips login

- **WHEN** an owner with a valid session opens the login page
- **THEN** the system redirects to the dashboard instead of showing the login form

### Requirement: Controlled owner account setup

The system SHALL provide a controlled way to establish the initial owner account and SHALL NOT allow public registration after that account exists.

#### Scenario: Initial owner account is established

- **WHEN** the initial owner completes the configured account setup flow
- **THEN** the owner account is created and can sign in

#### Scenario: Public registration is unavailable after setup

- **WHEN** an unauthenticated visitor attempts to register after the owner account has been established
- **THEN** the registration attempt is rejected and no additional account is created

### Requirement: Protected application routes

The system SHALL require a valid session for every tracker page and SHALL redirect unauthenticated visitors to the sign-in page. The sign-in page SHALL remain reachable without a session.

#### Scenario: Anonymous visitor is redirected

- **WHEN** an unauthenticated visitor requests the dashboard
- **THEN** the system redirects to the sign-in page

#### Scenario: Authenticated visitor reaches the tracker

- **WHEN** the owner with a valid session requests the dashboard
- **THEN** the dashboard displays without a redirect

### Requirement: Protected mutations

Every server-side mutation of tracker data SHALL require a valid owner session. A mutation attempted without a valid session SHALL be rejected and SHALL leave stored data unchanged.

#### Scenario: Mutation without a session is refused

- **WHEN** a request attempts to start a timer, save a daily log, or change an activity without a valid session
- **THEN** the mutation is rejected and stored data is unchanged

### Requirement: Persistent session and logout

An authenticated session SHALL survive page reloads and normal navigation for up to 30 days. Logout SHALL invalidate the session and return the owner to the sign-in page. Session cookies SHALL be HTTP-only and SHALL use secure transport in production.

#### Scenario: Reload keeps the owner signed in

- **WHEN** the owner reloads the dashboard while the session is valid
- **THEN** the dashboard remains accessible without signing in again

#### Scenario: Logout ends access

- **WHEN** the owner selects logout and then requests the dashboard
- **THEN** the sign-in page is shown instead of tracker data
