# Amplify Auth Plop Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an `auth` Plop generator that scaffolds AWS Amplify v6 Cognito authentication (4 files) with a detection gate that aborts if files already exist.

**Architecture:** Register a `checkAuthExists` custom action type and a `printSetupInstructions` custom action type in `plopfile.mjs`. Add an `Auth` generator with a provider list prompt (Cognito active, Entra + Both disabled). Generator runs the gate check first, then creates 4 files from `stamps/auth/` Handlebars templates, then prints manual-step instructions to the terminal.

**Tech Stack:** Plop 4, Inquirer.js (bundled with Plop), Handlebars, Node.js `fs`/`path` built-ins, AWS Amplify v6, React Hook Form, Next.js App Router.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Create | `stamps/auth/amplify-outputs.hbs` | Static template — env-backed Amplify config |
| Create | `stamps/auth/amplify-setup.hbs` | Static template — `AmplifySetup` client component |
| Create | `stamps/auth/use-auth.hbs` | Static template — `useAuthGuard` hook |
| Create | `stamps/auth/login-page.hbs` | Static template — login/signup/confirm page |
| Modify | `plopfile.mjs` | Add 2 custom action types + Auth generator |

No application files are created or modified by this plan — the generator itself does that at runtime.

---

## Task 1: Create `stamps/auth/amplify-outputs.hbs`

**Files:**
- Create: `stamps/auth/amplify-outputs.hbs`

- [ ] **Step 1: Create the template file**

Create `stamps/auth/amplify-outputs.hbs` with this exact content (no Handlebars variables — pure static):

```ts
const amplifyOutputs = {
  auth: {
    user_pool_id: process.env.NEXT_PUBLIC_USER_POOL_ID!,
    aws_region: process.env.NEXT_PUBLIC_AWS_REGION!,
    user_pool_client_id: process.env.NEXT_PUBLIC_USER_POOL_CLIENT_ID!,
    identity_pool_id: process.env.NEXT_PUBLIC_IDENTITY_POOL_ID!,
    mfa_methods: [] as string[],
    standard_required_attributes: ['email'] as string[],
    username_attributes: ['email'] as string[],
    user_verification_types: ['email'] as string[],
    groups: [] as string[],
    mfa_configuration: 'NONE',
    password_policy: {
      min_length: 8,
      require_lowercase: true,
      require_numbers: true,
      require_symbols: true,
      require_uppercase: true,
    },
    unauthenticated_identities_enabled: true,
  },
  version: '1.4',
};

export default amplifyOutputs;
```

- [ ] **Step 2: Commit**

```bash
git add stamps/auth/amplify-outputs.hbs
git commit -m "feat: add amplify-outputs.hbs stamp template"
```

---

## Task 2: Create `stamps/auth/amplify-setup.hbs`

**Files:**
- Create: `stamps/auth/amplify-setup.hbs`

- [ ] **Step 1: Create the template file**

Create `stamps/auth/amplify-setup.hbs` with this exact content:

```tsx
'use client';

import { Amplify } from 'aws-amplify';
import outputs from '../../amplify_outputs';

Amplify.configure(outputs);

export function AmplifySetup() {
  return null;
}
```

Note: The import path `../../amplify_outputs` is correct — `src/components/AmplifySetup.tsx` is two levels from project root.

- [ ] **Step 2: Commit**

```bash
git add stamps/auth/amplify-setup.hbs
git commit -m "feat: add amplify-setup.hbs stamp template"
```

---

## Task 3: Create `stamps/auth/use-auth.hbs`

**Files:**
- Create: `stamps/auth/use-auth.hbs`

- [ ] **Step 1: Create the template file**

Create `stamps/auth/use-auth.hbs` with this exact content:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { getCurrentUser } from 'aws-amplify/auth';
import { useRouter } from 'next/navigation';

type AuthUser = { username: string; userId: string };

export function useAuthGuard(required: boolean) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentUser()
      .then(({ username, userId }) => {
        if (!required) {
          router.replace('/');
        } else {
          setUser({ username, userId });
          setLoading(false);
        }
      })
      .catch(() => {
        if (required) {
          router.replace('/login');
        } else {
          setLoading(false);
        }
      });
  }, [router, required]);

  return { user, loading };
}
```

- [ ] **Step 2: Commit**

```bash
git add stamps/auth/use-auth.hbs
git commit -m "feat: add use-auth.hbs stamp template"
```

---

## Task 4: Create `stamps/auth/login-page.hbs`

**Files:**
- Create: `stamps/auth/login-page.hbs`

**Important note on Handlebars escaping:** Handlebars only interpolates `{{expression}}` (double braces). Single `{` in JSX and `${...}` in template literals pass through untouched. This template has no Handlebars variables — it is static.

- [ ] **Step 1: Create the template file**

Create `stamps/auth/login-page.hbs` with this exact content:

```tsx
'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { signIn, signUp, confirmSignUp } from 'aws-amplify/auth';
import { useAuthGuard } from '@/hooks/useAuth';

type View = 'login' | 'signup' | 'confirm';
type FormValues = { email: string; password: string; confirmPassword: string; code: string };
type Status = { type: 'error' | 'success'; message: string } | null;

const inputClass = 'w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-100 transition';
const btnClass = 'w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50';

export default function LoginPage() {
  const router = useRouter();
  const { loading } = useAuthGuard(false);
  const [view, setView] = useState<View>('login');
  const [status, setStatus] = useState<Status>(null);

  const { register, handleSubmit, getValues, watch, reset, control, formState: { isSubmitting, errors } } = useForm<FormValues>({
    defaultValues: { email: '', password: '', confirmPassword: '', code: '' },
  });

  function switchView(v: View) {
    reset({ email: getValues('email'), password: '', confirmPassword: '', code: '' });
    setStatus(null); setView(v);
  }

  async function onLogin({ email, password }: FormValues) {
    setStatus(null);
    try {
      const { isSignedIn } = await signIn({ username: email, password });
      if (isSignedIn) router.push('/');
    } catch (err: unknown) {
      setStatus({ type: 'error', message: err instanceof Error ? err.message : 'Sign in failed.' });
    }
  }

  async function onSignup({ email, password }: FormValues) {
    setStatus(null);
    try {
      const { nextStep } = await signUp({ username: email, password, options: { userAttributes: { email } } });
      if (nextStep.signUpStep === 'CONFIRM_SIGN_UP') { setStatus(null); setView('confirm'); }
    } catch (err: unknown) {
      setStatus({ type: 'error', message: err instanceof Error ? err.message : 'Sign up failed.' });
    }
  }

  async function onConfirm({ email, code }: FormValues) {
    setStatus(null);
    try {
      const { isSignUpComplete } = await confirmSignUp({ username: email, confirmationCode: code });
      if (isSignUpComplete) { switchView('login'); setStatus({ type: 'success', message: 'Account confirmed! You can now sign in.' }); }
    } catch (err: unknown) {
      setStatus({ type: 'error', message: err instanceof Error ? err.message : 'Confirmation failed.' });
    }
  }

  if (loading) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Sign in</h1>
          <p className="mt-1 text-sm text-zinc-500">Cognito Authentication</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          {view !== 'confirm' && (
            <div className="mb-6 flex rounded-lg bg-zinc-100 p-1">
              {(['login', 'signup'] as const).map((v) => (
                <button key={v} type="button" onClick={() => switchView(v)}
                  className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
                    view === v ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'
                  }`}>
                  {v === 'login' ? 'Sign In' : 'Sign Up'}
                </button>
              ))}
            </div>
          )}
          {view === 'confirm' && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-zinc-900">Check your email</h2>
              <p className="mt-1 text-sm text-zinc-500">We sent a 6-digit code to <span className="font-medium text-zinc-700">{watch('email')}</span></p>
            </div>
          )}
          {status && (
            <div className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
              status.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'
            }`}>{status.message}</div>
          )}
          {view === 'login' && (
            <form onSubmit={handleSubmit(onLogin)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700">Email</label>
                <input {...register('email', { required: true })} type="email" autoComplete="email" placeholder="you@example.com" className={inputClass} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700">Password</label>
                <input {...register('password', { required: true })} type="password" autoComplete="current-password" placeholder="••••••••" className={inputClass} />
              </div>
              <button type="submit" disabled={isSubmitting} className={btnClass}>{isSubmitting ? 'Signing in…' : 'Sign In'}</button>
            </form>
          )}
          {view === 'signup' && (
            <form onSubmit={handleSubmit(onSignup)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700">Email</label>
                <input {...register('email', { required: true })} type="email" autoComplete="email" placeholder="you@example.com" className={inputClass} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700">Password</label>
                <input {...register('password', { required: true, minLength: 8 })} type="password" autoComplete="new-password" placeholder="••••••••" className={inputClass} />
                <p className="mt-1.5 text-xs text-zinc-400">Min 8 chars · uppercase · lowercase · number · symbol</p>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700">Confirm Password</label>
                <input {...register('confirmPassword', { required: true, validate: (val) => val === getValues('password') || 'Passwords do not match.' })} type="password" autoComplete="new-password" placeholder="••••••••" className={inputClass} />
                {errors.confirmPassword && <p className="mt-1.5 text-xs text-red-500">{errors.confirmPassword.message}</p>}
              </div>
              <button type="submit" disabled={isSubmitting} className={btnClass}>{isSubmitting ? 'Creating account…' : 'Create Account'}</button>
            </form>
          )}
          {view === 'confirm' && (
            <form onSubmit={handleSubmit(onConfirm)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-zinc-700">Verification Code</label>
                <Controller name="code" control={control} rules={{ required: true, minLength: { value: 6, message: 'Must be 6 digits.' } }}
                  render={({ field }) => (
                    <input {...field} type="text" inputMode="numeric" maxLength={6} placeholder="123456"
                      onChange={(e) => field.onChange(e.target.value.replace(/\D/g, ''))}
                      className={`${inputClass} text-center font-mono text-lg tracking-widest`} />
                  )} />
                {errors.code && <p className="mt-1.5 text-xs text-red-500">{errors.code.message}</p>}
              </div>
              <button type="submit" disabled={isSubmitting} className={btnClass}>{isSubmitting ? 'Verifying…' : 'Confirm Account'}</button>
              <button type="button" onClick={() => switchView('signup')} className="w-full text-sm text-zinc-500 transition hover:text-zinc-700">Back to sign up</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add stamps/auth/login-page.hbs
git commit -m "feat: add login-page.hbs stamp template"
```

---

## Task 5: Register custom action types in `plopfile.mjs`

**Files:**
- Modify: `plopfile.mjs`

Current `plopfile.mjs` imports only `inflection`. Add `fs` and `path` imports, then register two custom action types before any `plop.setGenerator` calls.

- [ ] **Step 1: Add Node.js imports to top of `plopfile.mjs`**

Open `plopfile.mjs`. Change the top from:

```js
import inflection from "inflection";
```

To:

```js
import inflection from "inflection";
import fs from "fs";
import path from "path";
```

- [ ] **Step 2: Register `checkAuthExists` action type**

Inside the default export function, add this block immediately after the existing `plop.setHelper` calls (before the first `plop.setGenerator`):

```js
  // ─── Custom Action: Auth Existence Gate ──────────────────────────────────────
  plop.setActionType("checkAuthExists", function (_answers, _config, _plop) {
    const targets = [
      "amplify_outputs.ts",
      "src/components/AmplifySetup.tsx",
      "src/hooks/useAuth.ts",
      "src/app/login/page.tsx",
    ];
    const cwd = process.cwd();
    const existing = targets.filter((f) => fs.existsSync(path.join(cwd, f)));
    if (existing.length > 0) {
      throw new Error(
        `Auth already scaffolded. Found:\n${existing.map((f) => `  ${f}`).join("\n")}\nRemove these files to re-run the generator.`
      );
    }
    return "Auth files check passed.";
  });
```

- [ ] **Step 3: Register `printSetupInstructions` action type**

Add this block immediately after the `checkAuthExists` block:

```js
  // ─── Custom Action: Post-scaffold Instructions ────────────────────────────────
  plop.setActionType("printSetupInstructions", function (_answers, _config, _plop) {
    const msg = `
╔══════════════════════════════════════════════════════════════╗
║  Auth scaffolded (Cognito). Complete setup:                  ║
╚══════════════════════════════════════════════════════════════╝

  1. Install:    npm install aws-amplify

  2. Bootstrap:  npm create amplify@latest   (select . when prompted)
                 npx ampx sandbox             (run once — bootstraps AWS)
                 npx ampx sandbox             (run again — deploys)

  3. .env.local — add:
       NEXT_PUBLIC_USER_POOL_ID={value_from_user_pool_id}
       NEXT_PUBLIC_USER_POOL_CLIENT_ID={value_from_user_pool_client_id}
       NEXT_PUBLIC_AWS_REGION={value_from_aws_region}
       NEXT_PUBLIC_IDENTITY_POOL_ID={value_from_identity_pool_id}

  4. layout.tsx — import and render <AmplifySetup /> inside <body>:
       import { AmplifySetup } from "@/components/AmplifySetup";
       // inside <body>: <AmplifySetup />

  5. middleware.ts — remove cookie token check (or delete the file).
                     Amplify uses client-side useAuthGuard instead.

  6. Remove old login: src/app/(auth)/login/  (replaced by src/app/login/)

  7. src/lib/api/index.ts — replace localStorage token read with:
       import { fetchAuthSession } from 'aws-amplify/auth';
       const session = await fetchAuthSession();
       const token = session.tokens?.idToken?.toString();
`;
    console.log(msg);
    return "Setup instructions printed.";
  });
```

- [ ] **Step 4: Verify the file still parses correctly**

Run:

```bash
node --check plopfile.mjs && echo "OK" || echo "SYNTAX ERROR"
```

Expected: `OK`. If you see `SYNTAX ERROR`, check for unclosed braces or quote mismatches in the added blocks.

- [ ] **Step 5: Commit**

```bash
git add plopfile.mjs
git commit -m "feat: register checkAuthExists and printSetupInstructions plop action types"
```

---

## Task 6: Add `Auth` generator to `plopfile.mjs`

**Files:**
- Modify: `plopfile.mjs`

- [ ] **Step 1: Add the Auth generator**

Add this block at the end of the default export function body, after the existing `Feature` generator:

```js
  // ─── Auth ────────────────────────────────────────────────────────────────────
  // Creates: amplify_outputs.ts + AmplifySetup.tsx + useAuth.ts + login/page.tsx
  plop.setGenerator("Auth", {
    description: "Amplify v6 Cognito auth (amplify_outputs, AmplifySetup, useAuth, login page)",
    prompts: [
      {
        type: "list",
        name: "provider",
        message: "Authentication provider?",
        choices: [
          { name: "Cognito — email + password", value: "cognito" },
          {
            name: "Microsoft Entra (coming soon)",
            value: "entra",
            disabled: "Coming soon",
          },
          {
            name: "Both — Cognito + Entra (coming soon)",
            value: "both",
            disabled: "Coming soon",
          },
        ],
      },
    ],
    actions: [
      { type: "checkAuthExists" },
      {
        type: "add",
        path: "amplify_outputs.ts",
        templateFile: "stamps/auth/amplify-outputs.hbs",
      },
      {
        type: "add",
        path: "src/components/AmplifySetup.tsx",
        templateFile: "stamps/auth/amplify-setup.hbs",
      },
      {
        type: "add",
        path: "src/hooks/useAuth.ts",
        templateFile: "stamps/auth/use-auth.hbs",
      },
      {
        type: "add",
        path: "src/app/login/page.tsx",
        templateFile: "stamps/auth/login-page.hbs",
      },
      { type: "printSetupInstructions" },
    ],
  });
```

- [ ] **Step 2: Verify parse**

```bash
node --check plopfile.mjs && echo "OK" || echo "SYNTAX ERROR"
```

Expected: `OK`.

- [ ] **Step 3: Commit**

```bash
git add plopfile.mjs
git commit -m "feat: add Auth plop generator with Cognito scaffold and detection gate"
```

---

## Task 7: Verify — first run (clean state)

This is a manual smoke test. Run the generator with no auth files present.

- [ ] **Step 1: Confirm target files do not exist**

```bash
ls amplify_outputs.ts src/components/AmplifySetup.tsx src/hooks/useAuth.ts src/app/login/page.tsx 2>&1
```

Expected: all lines show `No such file or directory` (or similar). If any exist, delete them first.

- [ ] **Step 2: Run the generator**

```bash
npm run plop
```

Select `Auth` from the generator list. Select `Cognito — email + password` from the provider list. Confirm the other two choices are grayed out and unselectable.

- [ ] **Step 3: Verify files created**

```bash
ls amplify_outputs.ts src/components/AmplifySetup.tsx src/hooks/useAuth.ts src/app/login/page.tsx
```

Expected: all 4 files listed with no errors.

- [ ] **Step 4: Verify file content spot-check**

```bash
head -5 amplify_outputs.ts
head -5 src/components/AmplifySetup.tsx
head -5 src/hooks/useAuth.ts
head -5 src/app/login/page.tsx
```

Expected output:
- `amplify_outputs.ts` → starts with `const amplifyOutputs = {`
- `AmplifySetup.tsx` → starts with `'use client';`
- `useAuth.ts` → starts with `'use client';`
- `login/page.tsx` → starts with `'use client';`

- [ ] **Step 5: Verify post-scaffold instructions printed**

Terminal output should include the boxed instructions block with all 7 manual steps.

---

## Task 8: Verify — detection gate (files already exist)

- [ ] **Step 1: Run the generator again (files now present)**

```bash
npm run plop
```

Select `Auth`.

- [ ] **Step 2: Confirm gate fires**

Expected output:

```
✖ Auth already scaffolded. Found:
    amplify_outputs.ts
    src/components/AmplifySetup.tsx
    src/hooks/useAuth.ts
    src/app/login/page.tsx
  Remove these files to re-run the generator.
```

Generator must halt — no new files created, no overwrite.

- [ ] **Step 3: Clean up generated files (they were test artifacts)**

```bash
rm amplify_outputs.ts src/components/AmplifySetup.tsx src/hooks/useAuth.ts src/app/login/page.tsx
```

The generated files are removed because this is a generator template project — the scaffolded output is not committed here. The generator will be run in target projects.

---

## Task 9: Update README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add `auth` generator to the generators table in README.md**

Open `README.md`. Find the generators table:

```markdown
| Generator | What it creates |
|---|---|
| `feature` | Everything below in one shot |
| `resource` | Zod schema + Wretch service + TanStack Query hooks |
| `form` | React Hook Form + Zod form component |
| `table` | TanStack Query list/table component |
| `page` | Next.js App Router page shell |
```

Replace with:

```markdown
| Generator | What it creates |
|---|---|
| `feature` | Everything below in one shot |
| `resource` | Zod schema + Wretch service + TanStack Query hooks |
| `form` | React Hook Form + Zod form component |
| `table` | TanStack Query list/table component |
| `page` | Next.js App Router page shell |
| `auth` | Amplify v6 Cognito auth (amplify_outputs, AmplifySetup, useAuth, login page) |
```

- [ ] **Step 2: Add auth usage section after the generators table**

After the generators table and example block, add:

````markdown
### `auth` generator — Amplify Cognito

```bash
npm run plop
# > Auth
# > Cognito — email + password
```

Creates 4 files:

| File | Description |
|---|---|
| `amplify_outputs.ts` | Env-backed Amplify config (no credentials in source) |
| `src/components/AmplifySetup.tsx` | Client component — calls `Amplify.configure()` once |
| `src/hooks/useAuth.ts` | `useAuthGuard(required)` — protects routes client-side |
| `src/app/login/page.tsx` | Login + Signup + Email confirmation flow |

**After running:**
1. `npm install aws-amplify`
2. `npm create amplify@latest` → `npx ampx sandbox` (twice)
3. Add 4 Cognito env vars to `.env.local`
4. Add `<AmplifySetup />` to `src/app/layout.tsx`
5. Remove or clean `src/middleware.ts` cookie token logic
6. Remove old `src/app/(auth)/login/` directory
7. Update `src/lib/api/index.ts` to use `fetchAuthSession` instead of localStorage

**Re-running:** Generator detects existing files and aborts with a list of what was found. Delete listed files to re-scaffold.
````

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add auth generator to README"
```

---

## Self-Review Notes

- Task 5 step 2 `node --input-type=module` command verifies parse without invoking Plop UI — correct for ESM plopfile.
- Gate check uses `process.cwd()` which equals project root when `npm run plop` is invoked from root — consistent with how all other Plop paths resolve.
- `printSetupInstructions` uses `console.log` directly inside the action — this outputs before Plop's final success summary, which is acceptable.
- `login-page.hbs` content is verbatim from `Amplify-Auth.md` with one change: generic title ("Sign in" / "Cognito Authentication") instead of project-specific strings from the reference doc.
- All 4 template files have no Handlebars variable expressions — they are static copies. No escaping needed.
