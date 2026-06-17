import inflection from "inflection";
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";

export default function (plop) {
  // Literal brace helpers (escape JSX from Handlebars)
  plop.setHelper("lb", () => "{");
  plop.setHelper("rb", () => "}");

  // Pluralize / singularize helpers. Stamps derive list identifiers via
  // pluralize and single-item identifiers via singularize so an already-plural
  // feature name (e.g. "users") can't collide (useUsers list vs useUser detail).
  plop.setHelper("pluralize", (text) => inflection.pluralize(text));
  plop.setHelper("singularize", (text) => inflection.singularize(text));

  // ─── Custom Action: Auth Existence Gate ──────────────────────────────────────
  plop.setActionType("checkAuthExists", function (_answers, _config, _plop) {
    const targets = [
      "amplify/backend.ts",
      "amplify_outputs.ts",
      "components/AmplifySetup.tsx",
      "hooks/useAuth.ts",
      "app/login/page.tsx",
      "e2e/pom/AuthPage.ts",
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

  // ─── Custom Action: Remove Old Login Route ───────────────────────────────────
  plop.setActionType("removeOldLoginRoute", function (_answers, _config, _plop) {
    const cwd = process.cwd();
    const oldLogin = path.join(cwd, "app", "(auth)", "login");
    if (fs.existsSync(oldLogin)) {
      fs.rmSync(oldLogin, { recursive: true, force: true });
      return "Removed app/(auth)/login/";
    }
    return "app/(auth)/login/ not found — skipped.";
  });

  // ─── Custom Action: Post-scaffold Instructions ────────────────────────────────
  plop.setActionType("printSetupInstructions", function (_answers, _config, _plop) {
    const msg = `
╔══════════════════════════════════════════════════════════════╗
║  Auth scaffolded (Cognito). Complete setup:                  ║
╚══════════════════════════════════════════════════════════════╝

  Running \x1b[1mnpm run sandbox\x1b[0m — wraps ampx sandbox, auto-syncs .env.local on each deploy
`;
    console.log(msg);
    return "Setup instructions printed.";
  });

  // ─── Custom Action: Auto-start Dev Server ────────────────────────────────────
  plop.setActionType("runDev", function (_answers, _config, _plop) {
    spawnSync("npm", ["run", "sandbox"], { stdio: "inherit", shell: true });
    return "Sandbox exited.";
  });

  // ─── Nav injection (file-based App Router) ───────────────────────────────────
  // Page / Feature generators register a nav <Link> on the Dashboard via the
  // PLOP_INJECT_LINK marker in app/page.tsx. Routes are file-based — no Route
  // table to inject into — so this is the only marker the generators touch.
  // The `import Link` is injected on first use (idempotent) so the pristine
  // Dashboard carries no unused import.
  const navInjectAction = () => ({
    type: "modify",
    path: "app/page.tsx",
    transform: (content, answers) => {
      const link = plop.renderString(
        '<Link href="/{{kebabCase name}}" className="text-sm text-blue-600 hover:text-blue-700">{{titleCase (pluralize name)}}</Link>',
        answers,
      );
      let next = content.replace(
        /(\{\/\* PLOP_INJECT_LINK \*\/\})/,
        `${link}\n            $1`,
      );
      if (!/^import Link from "next\/link";$/m.test(next)) {
        next = `import Link from "next/link";\n${next}`;
      }
      return next;
    },
  });

  // ─── Custom Action: Feature Next-Steps Notes ─────────────────────────────────
  plop.setActionType("printFeatureNextSteps", function (answers, _config, _plop) {
    const pascal = plop.getHelper("pascalCase")(answers.name);
    const camel = plop.getHelper("camelCase")(answers.name);
    const kebab = plop.getHelper("kebabCase")(answers.name);
    const kebabPlural = plop.getHelper("pluralize")(kebab);
    const tableFile =
      answers.table === "datatable"
        ? `components/${pascal}DataTable.tsx`
        : answers.table === "table"
          ? `components/${pascal}Table.tsx`
          : null;

    const msg = `
╔══════════════════════════════════════════════════════════════╗
║  ${pascal} scaffolded. Fill the AI GENERATION ZONES — in order: ║
╚══════════════════════════════════════════════════════════════╝

  0. Shape FIRST — capture a REAL backend row so the schema isn't guessed:
       curl "$NEXT_PUBLIC_API_URL/${kebabPlural}" | jq ".data[0]"
       paste it into features/${camel}/${camel}.mock.ts, then make the schema match it.

  1. Fields — define the real resource shape:
       features/${camel}/${camel}.schema.ts   (replace placeholder \`name\`)
       components/${pascal}Form.tsx            (inputs)${
         tableFile ? `\n       ${tableFile}            (columns)` : ""
       }

  2. Wiring — match the service to the REAL backend (ZONE: wiring):
       features/${camel}/${camel}.service.ts
       - Set each ROUTES path to the real endpoint.
       - Set UPDATE_METHOD to "put" or "patch".
       - Adjust unwrapItem/unwrapList keys to the response envelope.
${
  tableFile
    ? `
  CRUD is already wired in components/${pascal}Manager.tsx:
       - New + Edit open the shared ${pascal}Form in a modal (submits as-is).
       - Delete is inline per-row with a confirm modal — works unchanged.
       Customise the form fields (step 1); leave the Manager handlers intact.
`
    : ""
}
  3. Env — set the API base URL (local offline → dev resources only):
       .env.local → NEXT_PUBLIC_API_URL=https://<your-api>

  4. Verify:
       npm run dev    # visit /${kebab}
${
  answers.e2e
    ? `
  5. E2E (QA): fill the CRUD zone in e2e/${kebab}.spec.ts, then:
       npm run test:e2e        # smoke tests pass with no backend
       (or follow the qa-e2e skill to author + run + triage)
`
    : ""
}
  Edit ONLY inside the [AI GENERATION ZONE] markers. Do not rename
  exports, change signatures, or swap the \`api\` client.
`;
    console.log(msg);
    return "Feature next-steps printed.";
  });

  // ─── Resource ────────────────────────────────────────────────────────────────
  // Creates: Zod schema + wretch service + TanStack Query hooks in features/<name>/
  plop.setGenerator("Resource", {
    description: "Zod schema + wretch service + TanStack Query hooks (feature module)",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Resource name (e.g. User Profile)?",
      },
    ],
    actions: [
      {
        type: "add",
        path: "features/{{camelCase name}}/{{camelCase name}}.schema.ts",
        templateFile: "stamps/api-service/schema.hbs",
      },
      {
        type: "add",
        path: "features/{{camelCase name}}/{{camelCase name}}.service.ts",
        templateFile: "stamps/api-service/service.hbs",
      },
      {
        type: "add",
        path: "features/{{camelCase name}}/use{{pascalCase name}}.ts",
        templateFile: "stamps/api-service/hook.hbs",
      },
      {
        type: "add",
        path: "features/{{camelCase name}}/{{camelCase name}}.mock.ts",
        templateFile: "stamps/api-service/mock.hbs",
      },
      {
        type: "add",
        path: "features/{{camelCase name}}/index.ts",
        template:
          'export * from "./{{camelCase name}}.schema";\nexport * from "./{{camelCase name}}.service";\nexport * from "./use{{pascalCase name}}";',
      },
    ],
  });

  // ─── Form ────────────────────────────────────────────────────────────────────
  // Creates: RHF + Zod form component in components/
  plop.setGenerator("Form", {
    description: "RHF + Zod form component",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Resource name (e.g. User)?",
      },
    ],
    actions: [
      {
        type: "add",
        path: "components/{{pascalCase name}}Form.tsx",
        templateFile: "stamps/components/form.hbs",
      },
    ],
  });

  // ─── Table ───────────────────────────────────────────────────────────────────
  // Creates: simple AntD Table (TanStack Query fetch) in components/
  plop.setGenerator("Table", {
    description: "AntD Table — simple display (TanStack Query fetch)",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Resource name (e.g. User)?",
      },
    ],
    actions: [
      {
        type: "add",
        path: "components/{{pascalCase name}}Table.tsx",
        templateFile: "stamps/components/table.hbs",
      },
    ],
  });

  // ─── DataTable ─────────────────────────────────────────────────────────────
  // Creates: AntD Table component (sort + filter + pagination) in components/
  plop.setGenerator("DataTable", {
    description: "AntD Table component with sort, filter & pagination",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Resource name (e.g. User)?",
      },
    ],
    actions: [
      {
        type: "add",
        path: "components/{{pascalCase name}}DataTable.tsx",
        templateFile: "stamps/components/data-table.hbs",
      },
    ],
  });

  // ─── Page ────────────────────────────────────────────────────────────────────
  // Creates: thin Next.js server page in app/<name>/page.tsx
  plop.setGenerator("Page", {
    description: "Thin Next.js App Router page",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Page / route name (e.g. Dashboard)?",
      },
    ],
    actions: () => [
      {
        type: "add",
        path: "app/{{kebabCase name}}/page.tsx",
        templateFile: "stamps/pages/page.hbs",
        // Standalone page is a thin placeholder route — it does NOT reference a
        // table/manager (those come from the Feature generator). Renders the
        // AI GENERATION ZONE placeholder so there is no dangling import.
      },
      navInjectAction(),
    ],
  });

  // ─── E2E ─────────────────────────────────────────────────────────────────────
  // Creates: Playwright spec skeleton in e2e/<name>.spec.ts. Binds to the
  // data-testid contract emitted by the Form/Table/Manager stamps. QA fills the
  // data-dependent CRUD inside the AI GENERATION ZONE (see qa-e2e skill).
  plop.setGenerator("E2E", {
    description: "Playwright E2E spec skeleton (testid-bound CRUD smoke + CRUD zone)",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Feature / route name to test (e.g. Product)?",
      },
      {
        type: "list",
        name: "table",
        message: "What does this feature render? (gates which smoke tests emit)",
        default: "datatable",
        choices: [
          { name: "DataTable + Manager — New/modal + search smoke", value: "datatable" },
          { name: "Table + Manager — New/modal smoke (no search)", value: "table" },
          { name: "None — page-load smoke only (placeholder/custom page)", value: "none" },
        ],
      },
    ],
    actions: (answers) => [
      {
        type: "add",
        path: "e2e/pom/{{pascalCase name}}Page.ts",
        templateFile: "stamps/e2e/pom.hbs",
      },
      {
        type: "add",
        path: "e2e/{{kebabCase name}}.spec.ts",
        templateFile: "stamps/e2e/feature.spec.hbs",
        data: {
          hasManager: answers.table !== "none",
          isDataTable: answers.table === "datatable",
        },
      },
    ],
  });

  // ─── Feature ─────────────────────────────────────────────────────────────────
  // One-shot: Resource + Form + Table + Page
  plop.setGenerator("Feature", {
    description: "Full feature: schema + service + hooks + form + table + page",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Feature / resource name (e.g. Product)?",
      },
      {
        type: "list",
        name: "table",
        message: "Which table component?",
        default: "datatable",
        choices: [
          { name: "DataTable — sort, filter & pagination (AntD Table)", value: "datatable" },
          { name: "Table — AntD Table, simple display", value: "table" },
          { name: "None — no table component", value: "none" },
        ],
      },
      {
        type: "confirm",
        name: "e2e",
        message: "Scaffold a Playwright E2E spec (e2e/<name>.spec.ts)?",
        default: true,
      },
    ],
    actions: (answers) => {
      const pascal = plop.getHelper("pascalCase")(answers.name);
      const wantsTable = answers.table === "table";
      const wantsDataTable = answers.table === "datatable";
      const hasTable = wantsTable || wantsDataTable;

      // The page renders the richer DataTable when present, else the simple
      // Table, else nothing (placeholder zone).
      const tableComponent = wantsDataTable
        ? `${pascal}DataTable`
        : wantsTable
          ? `${pascal}Table`
          : null;

      // CRUD is always on when a table exists: a Manager client component wraps
      // the table with New/Edit (shared form, modal) + inline Delete (confirm).
      const managerComponent = hasTable ? `${pascal}Manager` : null;

      const actions = [
        // Schema + service + hooks
        {
          type: "add",
          path: "features/{{camelCase name}}/{{camelCase name}}.schema.ts",
          templateFile: "stamps/api-service/schema.hbs",
        },
        {
          type: "add",
          path: "features/{{camelCase name}}/{{camelCase name}}.service.ts",
          templateFile: "stamps/api-service/service.hbs",
        },
        {
          type: "add",
          path: "features/{{camelCase name}}/use{{pascalCase name}}.ts",
          templateFile: "stamps/api-service/hook.hbs",
        },
        {
          type: "add",
          path: "features/{{camelCase name}}/{{camelCase name}}.mock.ts",
          templateFile: "stamps/api-service/mock.hbs",
        },
        {
          type: "add",
          path: "features/{{camelCase name}}/index.ts",
          template:
            'export * from "./{{camelCase name}}.schema";\nexport * from "./{{camelCase name}}.service";\nexport * from "./use{{pascalCase name}}";',
        },
        // Form component
        {
          type: "add",
          path: "components/{{pascalCase name}}Form.tsx",
          templateFile: "stamps/components/form.hbs",
        },
      ];

      if (wantsTable) {
        actions.push({
          type: "add",
          path: "components/{{pascalCase name}}Table.tsx",
          templateFile: "stamps/components/table.hbs",
        });
      }

      if (wantsDataTable) {
        actions.push({
          type: "add",
          path: "components/{{pascalCase name}}DataTable.tsx",
          templateFile: "stamps/components/data-table.hbs",
        });
      }

      // Manager — CRUD wrapper around the chosen table (always on when a table
      // exists). Renders New/Edit (shared form modal) + inline Delete + confirm.
      if (managerComponent) {
        actions.push({
          type: "add",
          path: "components/{{pascalCase name}}Manager.tsx",
          templateFile: "stamps/components/manager.hbs",
          data: { tableComponent },
        });
      }

      // Page — renders the Manager when present, else the bare table.
      actions.push({
        type: "add",
        path: "app/{{kebabCase name}}/page.tsx",
        templateFile: "stamps/pages/page.hbs",
        data: { tableComponent, managerComponent },
      });

      // Register nav link in app/page.tsx.
      actions.push(navInjectAction());

      // E2E spec skeleton + its Page Object — testid-bound CRUD smoke + a zone QA
      // fills (opt-out). Pass the table kind so the spec emits only the smoke tests
      // that apply: hasManager gates the New/modal test; None → page-load check only.
      // The POM (extends CrudPage) carries the selectors; the spec calls its methods.
      if (answers.e2e) {
        actions.push({
          type: "add",
          path: "e2e/pom/{{pascalCase name}}Page.ts",
          templateFile: "stamps/e2e/pom.hbs",
        });
        actions.push({
          type: "add",
          path: "e2e/{{kebabCase name}}.spec.ts",
          templateFile: "stamps/e2e/feature.spec.hbs",
          data: { hasManager: hasTable, isDataTable: wantsDataTable },
        });
      }

      // Post-scaffold guidance — what the human fills in next, in order.
      actions.push({ type: "printFeatureNextSteps" });

      return actions;
    },
  });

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
      // Amplify backend definition (required by ampx sandbox / sandbox delete)
      {
        type: "add",
        path: "amplify/backend.ts",
        templateFile: "stamps/auth/amplify-backend.hbs",
      },
      {
        type: "add",
        path: "amplify/auth/resource.ts",
        templateFile: "stamps/auth/amplify-auth-resource.hbs",
      },
      {
        type: "add",
        path: "amplify/package.json",
        templateFile: "stamps/auth/amplify-package.hbs",
      },
      {
        type: "add",
        path: "amplify/tsconfig.json",
        templateFile: "stamps/auth/amplify-tsconfig.hbs",
      },
      // Frontend auth files
      {
        type: "add",
        path: "amplify_outputs.ts",
        templateFile: "stamps/auth/amplify-outputs.hbs",
      },
      {
        type: "add",
        path: "components/AmplifySetup.tsx",
        templateFile: "stamps/auth/amplify-setup.hbs",
      },
      {
        type: "add",
        path: "hooks/useAuth.ts",
        templateFile: "stamps/auth/use-auth.hbs",
      },
      {
        type: "add",
        path: "app/login/page.tsx",
        templateFile: "stamps/auth/login-page.hbs",
      },
      // Page Object for the login singleton — generated WITH the page + spec so the
      // page, its spec, and this POM ship as one unit (no dangling POM in a no-auth
      // project). FE-owned contract infra; QA fills only the auth.spec AI zone.
      {
        type: "add",
        path: "e2e/pom/AuthPage.ts",
        templateFile: "stamps/e2e/auth-pom.hbs",
      },
      // E2E spec for the login flow — testid-bound to the login-page stamp.
      // Fixed route (/login), singleton, so it ships with the Auth scaffold
      // (no name arg needed). QA runs + fills its AI GENERATION ZONE (qa-e2e skill).
      {
        type: "add",
        path: "e2e/auth.spec.ts",
        templateFile: "stamps/e2e/auth.spec.hbs",
      },
      // Wire AmplifySetup into layout.tsx
      {
        type: "modify",
        path: "app/layout.tsx",
        pattern: /(import "\.\/globals\.css";)/,
        template: '$1\nimport { AmplifySetup } from "@/components/AmplifySetup";',
      },
      {
        type: "modify",
        path: "app/layout.tsx",
        pattern: /(<body[^>]*>)/,
        template: "$1\n        <AmplifySetup />",
      },
      // Remove old cookie-based login route
      { type: "removeOldLoginRoute" },
      // Protect home page — unauthenticated users redirect to /login
      {
        type: "add",
        path: "app/page.tsx",
        templateFile: "stamps/auth/home-page.hbs",
        force: true,
      },
      // Replace Wretch auth middleware with Amplify fetchAuthSession
      {
        type: "add",
        path: "lib/api/index.ts",
        templateFile: "stamps/auth/api-client.hbs",
        force: true,
      },
      { type: "printSetupInstructions" },
      { type: "runDev" },
    ],
  });
}
