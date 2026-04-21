# Amplify Auth Plop Generator — Design Spec

**Date:** 2026-05-22
**Status:** Approved

---

## Goal

Replace the current cookie/localStorage token auth setup with AWS Amplify v6 Cognito authentication. Expose the setup as a Plop generator (`auth`) so it can be scaffolded consistently across projects.

---

## Current Auth (to be manually removed)

| File | What it does | Action required |
|---|---|---|
| `src/middleware.ts` | Cookie token check → redirect to /login | Remove cookie logic or delete |
| `src/lib/api/index.ts` | Reads Bearer token from localStorage | Replace with Amplify `fetchAuthSession` |
| `src/app/(auth)/login/page.tsx` | Old login page | Remains; new login at `src/app/login/page.tsx` |

No file deletions performed by the generator. All removal is manual (listed in post-scaffold output).

---

## Generator: `auth`

### Prompt

```
? Authentication provider?
❯ Cognito — email + password
  Microsoft Entra (coming soon)           [disabled]
  Both — Cognito + Entra (coming soon)    [disabled]
```

Implemented via Inquirer `disabled` property on non-Cognito choices. Only `cognito` is selectable. The prompt is structural — future providers uncomment and add their action branches.

### Detection Gate

A custom Plop action type (`checkAuthExists`) runs before any file creation. It checks whether any of the 4 target files already exist:

- `amplify_outputs.ts`
- `src/components/AmplifySetup.tsx`
- `src/hooks/useAuth.ts`
- `src/app/login/page.tsx`

If **any** exist → generator aborts and lists detected paths:

```
✖ Auth already scaffolded. Found:
    src/components/AmplifySetup.tsx
    src/hooks/useAuth.ts
  Remove these files to re-run the generator.
```

If none exist → scaffold proceeds.

### Scaffolded Files (Cognito)

| Target path | Template | Description |
|---|---|---|
| `amplify_outputs.ts` | `stamps/auth/amplify-outputs.hbs` | Env-backed Amplify config (no secrets in source) |
| `src/components/AmplifySetup.tsx` | `stamps/auth/amplify-setup.hbs` | Client component: calls `Amplify.configure()` once |
| `src/hooks/useAuth.ts` | `stamps/auth/use-auth.hbs` | `useAuthGuard(required)` hook using `getCurrentUser` |
| `src/app/login/page.tsx` | `stamps/auth/login-page.hbs` | Login + Signup + Confirm flow (RHF + Cognito) |

### Post-Scaffold Output

After successful scaffold, generator prints to terminal:

```
✔ Auth scaffolded (Cognito). Complete setup:

  1. Install:    npm install aws-amplify

  2. Bootstrap:  npm create amplify@latest   (select . when prompted)
                 npx ampx sandbox             (run once — bootstraps AWS)
                 npx ampx sandbox             (run again — deploys, creates amplify_outputs.json)

  3. .env.local — add:
       NEXT_PUBLIC_USER_POOL_ID={value_from_user_pool_id}
       NEXT_PUBLIC_USER_POOL_CLIENT_ID={value_from_user_pool_client_id}
       NEXT_PUBLIC_AWS_REGION={value_from_aws_region}
       NEXT_PUBLIC_IDENTITY_POOL_ID={value_from_identity_pool_id}

  4. layout.tsx — import and render <AmplifySetup /> inside <body>

  5. middleware.ts — remove cookie token logic (Amplify uses client-side useAuthGuard)

  6. Remove old login:  src/app/(auth)/login/  (replaced by src/app/login/)

  7. src/lib/api/index.ts — replace localStorage token read with:
       import { fetchAuthSession } from 'aws-amplify/auth'
       const session = await fetchAuthSession()
       const token = session.tokens?.idToken?.toString()
```

---

## Handlebars Templates (content from Amplify-Auth.md)

### `stamps/auth/amplify-outputs.hbs`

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

### `stamps/auth/amplify-setup.hbs`

```tsx
'use client';

import { Amplify } from 'aws-amplify';
import outputs from '../../amplify_outputs';

Amplify.configure(outputs);

export function AmplifySetup() {
  return null;
}
```

### `stamps/auth/use-auth.hbs`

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

### `stamps/auth/login-page.hbs`

Verbatim from `Amplify-Auth.md` → section `# Create app/login/page.tsx`. Uses RHF + `signIn`, `signUp`, `confirmSignUp` from `aws-amplify/auth`. Three views: `login`, `signup`, `confirm`. Includes `useAuthGuard(false)` redirect for already-authenticated users.

---

## `plopfile.mjs` Changes

1. Register custom action type `checkAuthExists` via `plop.setActionType`
2. Add `Auth` generator with:
   - List prompt (Cognito active, Entra + Both disabled)
   - `checkAuthExists` action (gate)
   - 4 `add` actions (one per file)
   - Final `success` message action with manual steps text

---

## Stamps Directory After Change

```
stamps/
├── api-service/
│   ├── hook.hbs
│   ├── schema.hbs
│   └── service.hbs
├── auth/                      ← new
│   ├── amplify-outputs.hbs
│   ├── amplify-setup.hbs
│   ├── login-page.hbs
│   └── use-auth.hbs
├── components/
│   ├── form.hbs
│   └── table.hbs
└── pages/
    └── page.hbs
```

---

## Out of Scope

- Microsoft Entra implementation (future)
- Amplify backend resource files (`amplify/auth/resource.ts`)
- Automatic file modification of `layout.tsx`, `middleware.ts`, `api/index.ts`
- `amplify_outputs.json` (replaced by env-backed `.ts` file)
- README update for `auth` generator (can be added post-implementation)
