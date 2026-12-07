# single-user-auth Specification

## Purpose

Provides private, single-owner authentication for the personal tracker, including initial account setup, sign-in, persistent sessions, and protection of tracker data.

## Requirements

### Requirement: Local initial owner setup
The system SHALL allow the initial owner account to be created while the application is running locally, without requiring an externally hosted callback to the developer's machine.

#### Scenario: Initial owner registers on localhost
- **WHEN** no owner account exists and a visitor submits valid registration details from the local application
- **THEN** the owner account is created without requiring a public URL or third-party callback to localhost

#### Scenario: Invalid initial registration
- **WHEN** a visitor submits invalid or incomplete registration details
- **THEN** no owner account is created and the registration page presents a useful, non-sensitive error

### Requirement: Single owner registration
The system SHALL permit at most one owner account and SHALL reject further registration once an owner exists.

#### Scenario: Concurrent initial registrations
- **WHEN** multiple visitors attempt initial registration concurrently while no owner exists
- **THEN** at most one account is established as the owner

#### Scenario: Registration after setup
- **WHEN** a visitor attempts to register after the owner account exists
- **THEN** registration is rejected and no additional account is created

### Requirement: Owner authentication and sessions
The system SHALL authenticate the owner using email and password and SHALL maintain a secure session across reloads until logout or session expiration.

#### Scenario: Correct credentials sign in
- **WHEN** the owner submits the correct email and password
- **THEN** an authenticated session is created and the tracker is available

#### Scenario: Incorrect credentials are rejected
- **WHEN** a visitor submits invalid credentials
- **THEN** sign-in is rejected without creating an authenticated session

#### Scenario: Session persists and logout ends access
- **WHEN** the owner reloads the application with a valid session and later logs out
- **THEN** the session remains valid across reloads until logout, after which protected tracker access is denied

### Requirement: Password recovery
The system SHALL let the owner request a password-reset link by email and use a valid, unexpired link to set a new password.

#### Scenario: Reset link is requested
- **WHEN** the owner submits an email address on the password-recovery page
- **THEN** the system sends a reset link through the configured email provider without revealing whether the address belongs to an account

#### Scenario: Valid reset link updates credentials
- **WHEN** the owner submits a new password using a valid reset link
- **THEN** the password is updated and can be used to sign in

### Requirement: Tracker access requires owner session
The system SHALL require a valid owner session to view or mutate private tracker data.

#### Scenario: Anonymous access is denied
- **WHEN** a visitor without a valid owner session requests a protected tracker page or mutation
- **THEN** page access is redirected to sign-in or the mutation is rejected without changing tracker data

#### Scenario: Owner accesses tracker
- **WHEN** the owner requests a protected tracker page or mutation with a valid session
- **THEN** the request is allowed
