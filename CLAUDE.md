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
| `npx plop Resource "<Name>"` | `features/<name>/` — schema + service + hooks + index |
| `npx plop Form "<Name>"` | `components/<Name>Form.tsx` |
| `npx plop Table "<Name>"` | `components/<Name>Table.tsx` — plain HTML table, simple display |
| `npx plop DataTable "<Name>"` | `components/<Name>DataTable.tsx` — TanStack Table, sort/filter/paginate |
| `npx plop Page "<Name>"` | `app/<name>/page.tsx` |
| `npx plop Feature "<Name>"` | Resource + Form + Page + a table — prompts for table kind: DataTable (default), Table, or None. When a table is chosen it also generates a `<Name>Manager` client component wiring full CRUD (New/Edit via the shared form in a modal, inline Delete with a confirm modal); the page renders the Manager. With None, the page renders a placeholder. |
| `npx plop Auth` | Amplify Cognito auth scaffold |

### After running a generator

1. **Read** the generated file(s).
2. Find the `[AI GUARDRAIL DIRECTIVE]` header — it lists what is locked.
3. Edit **only** inside the `AI GENERATION ZONE` markers, doing each `@AI_TASK`.
4. **Do not** rename exports, change method/hook signatures, alter query keys, swap the `api` client, or refactor imports — downstream files depend on them.

The boilerplate is the contract. Stay inside the zone.

## Tailwind

This project is on **Tailwind v4** (`@tailwindcss/postcss`, `@import "tailwindcss"` in `app/globals.css`). There is no `tailwind.config.*`. Declare custom tokens (`brand`, `sidebar` from the design language) via `@theme` in `app/globals.css` when needed — the slate/blue utility classes used by the scaffold are v4 defaults.
