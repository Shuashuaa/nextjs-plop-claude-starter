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
| `npx plop Table "<Name>"` | `components/<Name>Table.tsx` — AntD Table, simple display |
| `npx plop DataTable "<Name>"` | `components/<Name>DataTable.tsx` — AntD Table, sort/filter/paginate |
| `npx plop Page "<Name>"` | `app/<name>/page.tsx` |
| `npx plop Feature "<Name>"` | Resource + Form + Page + a table — prompts for table kind: DataTable (default), Table, or None. When a table is chosen it also generates a `<Name>Manager` client component wiring full CRUD (New/Edit via the shared form in a modal, inline Delete with a confirm modal); the page renders the Manager. With None, the page renders a placeholder. |
| `npx plop Auth` | Amplify Cognito auth scaffold |

### After running a generator

1. **Read** the generated file(s).
2. Find the `[AI GUARDRAIL DIRECTIVE]` header — it lists what is locked.
3. Edit **only** inside the `AI GENERATION ZONE` markers, doing each `@AI_TASK`.
4. **Do not** rename exports, change method/hook signatures, alter query keys, swap the `api` client, or refactor imports — downstream files depend on them.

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
