@AGENTS.md

# CLAUDE.md

## Layout

This project uses the **root `app/` layout** (no `src/`). Path alias `@/*` → `./*`.
Feature/UI code lives at the root: `app/`, `components/`, `features/`, `lib/`, `hooks/`.

## Scaffolding workflow (Plop)

This repo scaffolds code with Plop. **Generate structure first, then fill logic — never write a feature file from scratch.**

Generators (`plopfile.mjs`, templates in `stamps/`):

| Command | Creates |
|---|---|
| `npx plop Resource "<Name>"` | `features/<name>/` — schema + service + hooks + index. The service's `getAll` follows the ECV `nextToken` list-pagination cursor until exhausted (bounded by `MAX_LIST_PAGES = 50`) — a single-page fetch would silently cap the UI at the backend's first page. Cursor key adjustable in the `(wiring)` zone. Hook stamps derive single-item identifiers via `singularize` and list identifiers via `pluralize` (`useUser`/`useUsers`, detail key `["user", id]` vs list `["users"]`), so an already-plural feature name (e.g. `users`) can't emit colliding exports. Also emits `<name>.mock.ts` — a sample-row fixture that is the **shape contract**: capture a real backend row into it first, then derive the schema from it (a guessed schema makes `getAll` drop every row via per-row `safeParse`). Reference + test fixture only; not imported by app runtime. |
| `npx plop Form "<Name>"` | `components/<Name>Form.tsx` |
| `npx plop Table "<Name>"` | `components/<Name>Table.tsx` — AntD Table, simple display |
| `npx plop DataTable "<Name>"` | `components/<Name>DataTable.tsx` — AntD Table, sort/filter/paginate |
| `npx plop Page "<Name>"` | `app/<name>/page.tsx` |
| `npx plop Feature "<Name>"` | Resource + Form + Page + a table — prompts for table kind: DataTable (default), Table, or None. When a table is chosen it also generates a `<Name>Manager` client component wiring full CRUD (New/Edit via the shared form in a modal, inline Delete with a confirm modal); the page renders the Manager. With None, the page renders a placeholder. Also prompts to scaffold a Playwright E2E spec + its Page Object (default yes). |
| `npx plop E2E "<Name>"` | `e2e/<name>.spec.ts` + `e2e/pom/<Name>Page.ts` (Page Object) — spec calls POM methods bound to the testid contract; prompts table kind (DataTable/Table/None) to gate which smoke tests emit |
| `npx plop Auth` | Amplify Cognito auth scaffold — login/signup/confirm page + `e2e/auth.spec.ts` (testid-bound login-flow spec) + `e2e/pom/AuthPage.ts` (its Page Object) |

### After running a generator

1. **Capture the real shape first** (Resource/Feature). Schema, service, form, and table all derive from the backend's actual response — a guessed schema makes `getAll` silently drop every row (per-row `safeParse`). Run `curl "$NEXT_PUBLIC_API_URL/<names>" | jq '.data[0]'`, paste the row into `features/<name>/<name>.mock.ts`, then make the schema match those keys (incl. snake_case).
2. **Read** the generated file(s).
3. Find the `[AI GUARDRAIL DIRECTIVE]` header — it lists what is locked.
4. Edit **only** inside the `AI GENERATION ZONE` markers, doing each `@AI_TASK`.
5. **Do not** rename exports, change method/hook signatures, alter query keys, swap the `api` client, or refactor imports — downstream files depend on them.

The boilerplate is the contract. Stay inside the zone.

## UI: Ant Design + Tailwind

**Ant Design v6 is the primary UI framework; Tailwind v4 handles layout.**

- **Components** (buttons, inputs, tables, modals, typography, alerts) come from `antd`. Don't hand-roll what AntD provides.
- **Tailwind** is for layout/spacing only (`flex`, `gap`, `grid`, margins, `max-w-*`). Use it as the escape hatch, not for component styling.
- **Theme** lives in `lib/antd/theme.ts` (brand `colorPrimary` + radius), applied via `<ConfigProvider>` in `app/providers.tsx`. Retheme there, not with inline styles.
- **Forms** keep the React Hook Form + Zod contract. AntD inputs are wired through RHF `<Controller>`; `<Form>` is layout-only (`component={false}`, no `name` on `Form.Item`). Do **not** switch to AntD's own form data collection.

### Tailwind / AntD coexistence

AntD's CSS-in-JS is wrapped in `@layer antd` via `<AntdRegistry layer>` (`app/layout.tsx`). `app/globals.css` declares `@layer theme, base, antd, components, utilities;` so AntD beats Tailwind's preflight reset, and Tailwind utilities still override AntD when both apply. There is no `tailwind.config.*`; declare custom tokens via `@theme` in `app/globals.css` when needed.

### SSR & hydration with AntD

AntD v6 enables cssVar by default and several components conditionally rewrap their child. Two things must hold or hydration breaks:

**1. `<App>` must render a real element, not a Fragment.**

The provider is `<App className="contents">` in `app/providers.tsx`. Do **not** use `<App component={false}>` — that renders `React.Fragment` and drops the `.css-var-xxx` class that defines every `--ant-*` token, producing the warning `When using cssVar, ensure component is assigned a valid React component string.` and downstream hydration mismatches. `display: contents` keeps the wrapper layout-transparent (so the body flex stays intact) while still carrying the cssVar class.

**2. AntD components that conditionally wrap their child must not receive that child across the RSC boundary.**

`Tooltip`, `Popover`, `Popconfirm`, and `Dropdown` apply a fallback when the child fails an internal element check: server emits the original element (e.g. `<button>`), client emits `<span>` wrapping it. The symptom is a recoverable hydration error like:

```
+ <span ...>           (client)
- <button ...>          (server)
   at Trigger
   at Tooltip
```

**Rule:** call these components only from inside a Client Component. Two acceptable patterns:

- **Wrapper component** (preferred when the trigger is reusable): a small `"use client"` component that owns the AntD wrapper and the trigger element. Example: [components/HelpTooltip.tsx](components/HelpTooltip.tsx). The Server Component page just renders `<HelpTooltip title={...} ariaLabel="..." />`.
- **Promote the page** to `"use client"` when most of it is already interactive — acceptable but loses Server Component benefits, so prefer the wrapper.

**Anti-patterns that do NOT fix the hydration error:**

- Wrapping `<Tooltip>` in a plain `<div>` in the Server Component — does not change Tooltip's `children`, so the internal element check is unchanged. The visible overlay may disappear because the error is "recoverable" (React regenerates client-side), but the mismatch keeps firing on every load.
- Adding `suppressHydrationWarning` — hides the message, leaves the underlying remount on every navigation.

**When generating new code that uses these AntD components from a server page**, scaffold a `"use client"` wrapper in `components/` rather than embedding `<Tooltip>`/`<Popover>`/`<Popconfirm>`/`<Dropdown>` directly in the Server Component page.

## E2E testing (Playwright)

E2E tests live in `e2e/*.spec.ts` and follow the same scaffold-then-fill contract as the rest of the repo. **FE devs own the testid contract; QA owns the specs.**

- **Config** — `playwright.config.ts`. Serial, single worker, shared page. The dev server auto-starts on port `E2E_PORT` (default 3000). Since that matches `npm run dev`, stop the running dev server first (Next refuses a 2nd `next dev` for the same project), or point at the running app with `E2E_BASE_URL` to skip the auto-start.
- **Auth** — `e2e/auth.setup.ts` signs in once and persists storageState. With no `E2E_USERNAME`/`E2E_PASSWORD` it writes an empty state and tests run unauthenticated (the base scaffold ships no auth). Creds must point at **dev resources only**.
- **Scripts** — `npm run test:e2e`, `:ui` (debug), `:report` (last HTML report).

### Ownership — FE ↔ QA duties

FE owns the testids, the tools that enforce them, and the shared POM base; QA owns the specs, the per-feature POM, and the coverage index. Full map (file-ownership table + change map) is the **`fe-qa-ownership`** skill (`.claude/skills/fe-qa-ownership/SKILL.md`).

**Dev (FE) duties:**

- **Scaffold via Plop** — `plopfile.mjs` + `stamps/` (the `ecv-frontend` skill's scaffold-then-fill loop).
- **Own + emit the testid contract** — stamps bake `data-testid` (derived from the kebab name) into Form / Table / DataTable / Manager / page.
- **Own the POM templates + committed base** — all `stamps/e2e/*` templates (`pom.hbs`, `feature.spec.hbs`, `auth.spec.hbs`, `auth-pom.hbs`) + the committed `e2e/pom/CrudPage.ts` base & `e2e/auth.setup.ts`. QA extends/fills the generated output, never hand-edits these.
- **Lint missing/malformed IDs** — `ecv/require-testid` (in `npm run lint`); **detect duplicates** — `npm run lint:testids`. Both gated by `finalize-frontend` (Step 1 + Step 1b).

**QA duties:**

- **Write/run E2E against testids** (Playwright only) and **fill the spec AI zone** — the CRUD lifecycle bound to POM methods.
- **Fill/own the per-feature POM** — `e2e/pom/<Name>Page.ts` extends `CrudPage` (typed helpers in its AI zone).
- **Triage** selector/auth/backend-down failures via traces; backend-down → `test.skip(await pom.isBackendDown())`, never silent-pass.
- **Maintain `E2E_TEST_PLAN.md`** and **report coverage gaps** via `check-e2e-coverage` (plan ↔ spec).

### The testid contract

The Form / Table / DataTable / Manager stamps emit stable `data-testid` attrs from the kebab-case feature name. **Specs bind to these, never to text or CSS classes** — so a restyle doesn't break a test:

| testid | Element |
|---|---|
| `<name>-page` | Page `<main>` root (incl. `table=None` placeholder — no-backend smoke) |
| `<name>-new-btn` | Manager "New" button |
| `<name>-form` / `<name>-form-submit` | create/edit form + Save button |
| `<name>-field-<key>` | one per schema field |
| `<name>-table` | Table / DataTable list wrapper |
| `<name>-edit-btn` / `<name>-delete-btn` | row actions |
| `<name>-search` | DataTable search box |

When you add a form field, set `data-testid="<name>-field-<schemaKey>"` on its input — this is the FE↔QA contract. `<schemaKey>` may be **snake_case** when it mirrors a snake_case backend column (e.g. `<name>-field-release_year`): `ecv/require-testid` permits underscores in the trailing key segment only (everything else stays strict kebab), so the testid stays **identical to the schema key** and the POM's `field(key)` resolves with no key→testid translation. The AntD delete confirm is imperative; target its OK via the dialog-scoped `getByRole("dialog").getByRole("button", { name: "Delete" })` — a bare `getByRole("button", { name: "Delete" })` also matches every row's delete action and is strict-mode ambiguous. New rows append (may paginate off page 1), so filter via `<name>-search` before asserting a created/deleted row, and detect "backend down" via the `.ant-alert-error` Alert, never a bare `getByRole("alert")` (which matches AntD's always-present empty message holder).

#### Enforcing the contract (lint)

Two checks keep the contract honest — both run in `finalize-frontend` and should gate CI:

- **`npm run lint`** includes the local ESLint rule **`ecv/require-testid`** ([eslint-rules/require-testid.mjs](eslint-rules/require-testid.mjs)). Targeted scope: every form control (`Input`/`Select`/`DatePicker`/… incl. `Input.Password`, native `input`/`select`/`textarea`) and every primary/submit button (`type="primary"` or `htmlType="submit"`) must carry a **kebab-case** `data-testid` — with one exception: the key segment after `-field-` may be **snake_case** to mirror a backend column (`<name>-field-release_year`). Decorative `type="link"`/default buttons and `<a>` are not enforced. Currently `warn`; promote to `error` once a tree is clean. Intentional exceptions: `// eslint-disable-next-line ecv/require-testid -- <reason>`. The stamps already satisfy this rule, so freshly-scaffolded code passes out of the box.
- **`npm run lint:testids`** ([scripts/check-testids.mjs](scripts/check-testids.mjs)) — cross-file duplicate detector. Fails if the same `data-testid` literal is authored in 2+ places across `app/`/`components/`/`features/`. Row-repeats (one `-edit-btn` per row) are a single source occurrence, so they don't trip it; dynamic (`${…}`) and comment-cited testids are ignored.

#### Auth testid contract

The `Auth` generator's login page is **not** name-parameterized — it is a singleton at `/login`, so it emits a fixed `auth-*` testid set (and ships its own `e2e/auth.spec.ts` + `e2e/pom/AuthPage.ts`, generated together as one unit):

| testid | Element |
|---|---|
| `auth-email` / `auth-password` / `auth-submit` | Sign In form inputs + button |
| `auth-status` | status Alert (error on bad creds, success after confirm) |
| `auth-signup-name` / `-email` / `-password` / `-confirm` / `-submit` | Sign Up view |
| `auth-confirm-code` / `auth-confirm-submit` | email-confirm view |
| `auth-home` / `auth-signout` | post-login dashboard root + Sign out button |

The Sign In / Sign Up toggle is an AntD `Segmented` — its options can't carry a per-option testid, so the spec clicks the tab **label** (the one permitted text selector). Real sign-in is data-dependent (needs Amplify + DEV creds) and skips gracefully; the form-render smoke tests need no backend.

### Page Objects (POM)

Specs never hold selectors — they call **Page Object** methods. The POM is the testid contract made concrete, so a testid change touches one class, not every spec.

- **`e2e/pom/CrudPage.ts`** — committed generic base. Constructed with the kebab-case feature name; derives every locator (`root`, `newButton`, `form`, `field(key)`, `anyField`, `table`, `search`, `editButtons`, `deleteButtons`, `confirmDelete`, `errorAlert`) and the generic actions (`goto`, `openCreate`, `create`, `editFirst`, `deleteFirst`, `fillFields`, `searchFor`, `isBackendDown`). **Shared infra** — change it via the stamps, not ad hoc.
- **`e2e/pom/AuthPage.ts`** — POM for the singleton `/login` page (fixed `auth-*` testids), **generated by `npx plop Auth`** from `stamps/e2e/auth-pom.hbs` alongside the login page + `e2e/auth.spec.ts` (page + spec + POM ship as one unit; no dangling POM in a no-auth project). FE-owned contract — don't hand-edit; report a gap.
- **`e2e/pom/<Name>Page.ts`** — per-feature subclass, generated by `Feature`/`E2E` from `stamps/e2e/pom.hbs`. Extends `CrudPage`; QA adds feature-specific helpers in its AI GENERATION ZONE (never re-declares inherited members).

**Ownership (templates = FE / generated = QA):** FE owns every `stamps/e2e/*` template + the two committed base-infra files (`e2e/pom/CrudPage.ts`, `e2e/auth.setup.ts`); QA owns the generated `e2e/*` files but edits only inside their `AI GENERATION ZONE` (the per-feature `<Name>Page` subclass + the specs). The generated `AuthPage`/`CrudPage` and the scaffolded smoke skeletons are FE contract — a selector the base lacks = a reported gap (FE updates the stamp/base), not an inline `getByTestId`. Backend-down skip is `test.skip(await pom.isBackendDown(), "backend unreachable")`.

### QA workflow

- **`qa-e2e` skill** — how-to for authoring/running/triaging specs and the testid contract.
- **The QA loop** (per `qa-e2e`): scaffold the spec via `npx plop E2E`, fill only the `AI GENERATION ZONE`, run Playwright, triage, sync `E2E_TEST_PLAN.md`. Never edit app code or testids to force a green — defects and missing testids are reported, not patched.
- **`E2E_TEST_PLAN.md`** (root) is the living coverage index; `check-e2e-coverage` cross-references it against `e2e/*.spec.ts`.
- Backend-dependent tests skip gracefully (`test.skip`) when the API is unreachable — never silent-pass. The smoke tests need no backend and adapt to the table kind: every spec asserts `<name>-page` loads; the "New opens modal" smoke is emitted only when a Manager exists (DataTable/Table), so a `table=None` page gets the page-load check alone. The form-field smoke is schema-agnostic — it matches `[data-testid^="<name>-field-"]` rather than a specific key.
