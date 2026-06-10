# E2E Test Plan

Living index of Playwright E2E coverage. The `check-e2e-coverage` command cross-
references this plan against `e2e/*.spec.ts` to find gaps. Keep it in sync:
**every feature that ships a page gets an entry here before or alongside its spec**
(see `.claude/rules/coding.md` › Spec Update Rule).

## Conventions

- One `## <Feature>` section per feature, matching the `test.describe("<Feature>")`
  name in `e2e/<name>.spec.ts`.
- Each test case is a bullet; mark intentional gaps as `_(not covered: reason)_`.
- Data-dependent cases that `test.skip()` when the backend is down are still
  "covered" — note them as `(skips if backend down)`.

## Setup

- `e2e/auth.setup.ts` — sign in once, persist storageState.
  - Runs unauthenticated (empty state) when no `E2E_USERNAME`/`E2E_PASSWORD`.

## Auth

Route: `/login` · Spec: `e2e/auth.spec.ts` (shipped by `npx plop Auth`)

Singleton login page — fixed `auth-*` testids (not name-parameterized).

- login page renders the sign-in form (`auth-email` / `auth-password` / `auth-submit`)
- switching to Sign Up reveals the registration fields (`auth-signup-*`)
- rejected credentials surface the status alert (`auth-status`)
- _(AI ZONE)_ valid credentials sign in and redirect home (skips if no `E2E_USERNAME`/`E2E_PASSWORD`)
- _(not covered: sign-up / email-confirm — needs a disposable inbox for the code)_

## Features

<!-- qa-agent / FE devs append a section per feature. Template: -->
<!--
## <Feature>

Route: `/<name>` · Spec: `e2e/<name>.spec.ts`

- page loads with heading and New action
- New opens the create form modal
- creates a <name> (skips if backend down)
- edits a <name> (skips if backend down)
- deletes a <name> (skips if backend down)
- _(not covered: <reason>)_
-->
