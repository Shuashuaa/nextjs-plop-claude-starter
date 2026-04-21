# NextJS Starter — with Codegen

Next.js 16 SaaS/admin boilerplate with built-in code generation via Plop. Scaffold full feature modules (schema + service + hooks + UI) with a single command.

## Plop Generators

| Status | Feature |
|---|---|
| Implemented ✅ | `auth` — Cognito login/signup/confirm + useAuthGuard |
| Implemented ✅ | `resource` — Zod schema + Wretch service + TanStack Query hooks |
| Implemented ✅ | `form`, `table`, `page`, `feature` — UI scaffold generators |
| Ongoing 🔄    | `form` + `table` stamps need real field generation |
| Planned 📋    | `auth` — Microsoft Entra SSO |

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) + React 19 |
| Data fetching | TanStack Query v5 + Wretch |
| Forms | React Hook Form + Zod |
| Styling | Tailwind CSS + tailwind-merge |
| Codegen | Plop + Handlebars |
| Auth | AWS Amplify v6 + Cognito (opt-in via `auth` generator) |

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Set environment variables
cp .env.example .env.local
# Edit .env.local:
# NEXT_PUBLIC_API_URL=http://localhost:4000

# 3. Start dev server
npm run dev
```

---

## Code Generation (Plop)

The fastest way to add a new feature. Run:

```bash
npm run plop
```

Select a generator:

| Generator | What it creates |
|---|---|
| `feature` | Everything below in one shot |
| `resource` | Zod schema + Wretch service + TanStack Query hooks |
| `form` | React Hook Form + Zod form component |
| `table` | TanStack Query list/table component |
| `page` | Next.js App Router page shell |
| `auth` | Amplify v6 Cognito auth (amplify_outputs, AmplifySetup, useAuth, login page) |

### Example: scaffold a new feature

```bash
npm run plop
# > feature
# > name: product
```

Output in `src/features/product/`:

```
src/features/product/
├── product.schema.ts     # Zod types (ProductSchema, ProductPayload, etc.)
├── product.service.ts    # Wretch API calls (getProduct, listProducts, createProduct, ...)
├── useProduct.ts         # TanStack Query hooks
└── index.ts              # Barrel exports
```

### Generated hooks (`useProduct.ts`)

```ts
useProduct(id)          // GET /products/:id
useProducts()           // GET /products
useCreateProduct()      // POST /products  → invalidates list
useUpdateProduct()      // PATCH /products/:id → invalidates detail + list
useDeleteProduct()      // DELETE /products/:id → invalidates list
```

All mutations auto-invalidate related queries on success.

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

**Generator also automatically:**
- Injects `<AmplifySetup />` into `src/app/layout.tsx`
- Replaces `src/middleware.ts` with a passthrough (Amplify uses client-side auth)
- Removes old `src/app/(auth)/login/` route
- Updates `src/lib/api/index.ts` to use `fetchAuthSession` instead of localStorage

**After running (3 manual steps):**
1. `npm install aws-amplify`
2. `npm create amplify@latest` → `npx ampx sandbox` (twice)
3. Add 4 Cognito env vars to `.env.local`

**Re-running:** Generator detects existing files and aborts with list of what was found. Delete listed files to re-scaffold.

---

## Project Structure

```
src/
├── app/                  # Next.js App Router pages & layouts
│   ├── layout.tsx
│   ├── page.tsx
│   └── providers.tsx     # TanStack Query provider
├── components/
│   └── ui/index.ts       # Shared Tailwind class constants
├── features/             # Feature modules (generated here)
└── lib/
    ├── api/              # Wretch HTTP client (localStorage token by default)
    ├── tanstack-query/   # Query client config (60s stale, 2 retries)
    └── utils/            # cn() class merger

stamps/                   # Plop Handlebars templates
├── api-service/
│   ├── hook.hbs          # TanStack Query hooks template
│   ├── schema.hbs        # Zod schema template
│   └── service.hbs       # Wretch service template
├── auth/
│   ├── amplify-outputs.hbs  # Amplify env-backed config
│   ├── amplify-setup.hbs    # AmplifySetup client component
│   ├── login-page.hbs       # Login/signup/confirm page
│   └── use-auth.hbs         # useAuthGuard hook
├── components/
│   ├── form.hbs          # React Hook Form template
│   └── table.hbs         # Table component template
└── pages/
    └── page.hbs          # Page shell template
```

---

## Authentication

Not bundled by default. Run `npm run plop` → `Auth` to scaffold Amplify v6 + Cognito. Once scaffolded:

- `useAuthGuard(true)` — protected route, redirects to `/login` if unauthenticated
- `useAuthGuard(false)` — public route, redirects to `/` if already signed in
- `AmplifySetup` component configures Amplify once in root layout
- Login page handles sign-in, sign-up, and email confirmation flows

---

## API Client

Wretch instance pre-configured with:
- Base URL from `NEXT_PUBLIC_API_URL`
- Query string addon
- Auth middleware (Bearer token from `localStorage` by default; `auth` generator swaps it to Amplify `fetchAuthSession`)
- 401 logout handler

```ts
import api from '@/lib/api'

// Use directly in service files
const data = await api.get('/products').json()
```

---

## Design System

Shared Tailwind class strings exported from `src/components/ui/index.ts`:

```ts
import { inputClass, labelClass, buttonClass, errorClass } from '@/components/ui'
```

---

## Scripts

```bash
npm run dev      # Dev server with React Query DevTools
npm run build    # Production build
npm run plop     # Scaffold new feature/form/table/page/resource/auth
npm run lint     # ESLint
```
