import inflection from "inflection";
import fs from "fs";
import path from "path";

export default function (plop) {
  // Literal brace helpers (escape JSX from Handlebars)
  plop.setHelper("lb", () => "{");
  plop.setHelper("rb", () => "}");

  // Pluralize helper
  plop.setHelper("pluralize", (text) => inflection.pluralize(text));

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

  // ─── Custom Action: Remove Old Login Route ───────────────────────────────────
  plop.setActionType("removeOldLoginRoute", function (_answers, _config, _plop) {
    const cwd = process.cwd();
    const oldLogin = path.join(cwd, "src", "app", "(auth)", "login");
    if (fs.existsSync(oldLogin)) {
      fs.rmSync(oldLogin, { recursive: true, force: true });
      return "Removed src/app/(auth)/login/";
    }
    return "src/app/(auth)/login/ not found — skipped.";
  });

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
`;
    console.log(msg);
    return "Setup instructions printed.";
  });

  // ─── Custom Action: Feature Next-Steps Notes ─────────────────────────────────
  plop.setActionType("printFeatureNextSteps", function (answers, _config, _plop) {
    const pascal = plop.getHelper("pascalCase")(answers.name);
    const camel = plop.getHelper("camelCase")(answers.name);
    const kebab = plop.getHelper("kebabCase")(answers.name);
    const tableFile =
      answers.table === "datatable"
        ? `src/components/${pascal}DataTable.tsx`
        : answers.table === "table"
          ? `src/components/${pascal}Table.tsx`
          : null;

    const msg = `
╔══════════════════════════════════════════════════════════════╗
║  ${pascal} scaffolded. Fill the AI GENERATION ZONES — in order: ║
╚══════════════════════════════════════════════════════════════╝

  1. Fields — define the real resource shape:
       src/features/${camel}/${camel}.schema.ts   (replace placeholder \`name\`)
       src/components/${pascal}Form.tsx            (inputs)${
         tableFile ? `\n       ${tableFile}            (columns)` : ""
       }

  2. Wiring — match the service to the REAL backend (ZONE: wiring):
       src/features/${camel}/${camel}.service.ts
       - Set each ROUTES path to the real endpoint.
       - Set UPDATE_METHOD to "put" or "patch".
       - Adjust unwrapItem/unwrapList keys to the response envelope.
${
  tableFile
    ? `
  CRUD is already wired in src/components/${pascal}Manager.tsx:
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

  Edit ONLY inside the [AI GENERATION ZONE] markers. Do not rename
  exports, change signatures, or swap the \`api\` client.
`;
    console.log(msg);
    return "Feature next-steps printed.";
  });

  // ─── Resource ────────────────────────────────────────────────────────────────
  // Creates: Zod schema + wretch service + TanStack Query hooks in src/features/<name>/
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
        path: "src/features/{{camelCase name}}/{{camelCase name}}.schema.ts",
        templateFile: "stamps/api-service/schema.hbs",
      },
      {
        type: "add",
        path: "src/features/{{camelCase name}}/{{camelCase name}}.service.ts",
        templateFile: "stamps/api-service/service.hbs",
      },
      {
        type: "add",
        path: "src/features/{{camelCase name}}/use{{pascalCase name}}.ts",
        templateFile: "stamps/api-service/hook.hbs",
      },
      {
        type: "add",
        path: "src/features/{{camelCase name}}/index.ts",
        template:
          'export * from "./{{camelCase name}}.schema";\nexport * from "./{{camelCase name}}.service";\nexport * from "./use{{pascalCase name}}";',
      },
    ],
  });

  // ─── Form ────────────────────────────────────────────────────────────────────
  // Creates: RHF + Zod form component in src/components/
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
        path: "src/components/{{pascalCase name}}Form.tsx",
        templateFile: "stamps/components/form.hbs",
      },
    ],
  });

  // ─── Table ───────────────────────────────────────────────────────────────────
  // Creates: plain HTML list table (TanStack Query fetch) in src/components/
  plop.setGenerator("Table", {
    description: "Plain HTML list table — simple display (TanStack Query fetch)",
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
        path: "src/components/{{pascalCase name}}Table.tsx",
        templateFile: "stamps/components/table.hbs",
      },
    ],
  });

  // ─── DataTable ─────────────────────────────────────────────────────────────
  // Creates: TanStack Table component (sort + filter + pagination) in src/components/
  plop.setGenerator("DataTable", {
    description: "TanStack Table component with sort, filter & pagination",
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
        path: "src/components/{{pascalCase name}}DataTable.tsx",
        templateFile: "stamps/components/data-table.hbs",
      },
    ],
  });

  // ─── Page ────────────────────────────────────────────────────────────────────
  // Creates: thin Next.js server page in src/app/<name>/page.tsx
  plop.setGenerator("Page", {
    description: "Thin Next.js App Router page",
    prompts: [
      {
        type: "input",
        name: "name",
        message: "Page / route name (e.g. Dashboard)?",
      },
    ],
    actions: (answers) => [
      {
        type: "add",
        path: "src/app/{{kebabCase name}}/page.tsx",
        templateFile: "stamps/pages/page.hbs",
        // Standalone page keeps prior behavior: render the simple <Name>Table.
        data: {
          tableComponent: `${plop.getHelper("pascalCase")(answers.name)}Table`,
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
          { name: "DataTable — sort, filter & pagination (TanStack Table)", value: "datatable" },
          { name: "Table — plain HTML, simple display", value: "table" },
          { name: "None — no table component", value: "none" },
        ],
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
          path: "src/features/{{camelCase name}}/{{camelCase name}}.schema.ts",
          templateFile: "stamps/api-service/schema.hbs",
        },
        {
          type: "add",
          path: "src/features/{{camelCase name}}/{{camelCase name}}.service.ts",
          templateFile: "stamps/api-service/service.hbs",
        },
        {
          type: "add",
          path: "src/features/{{camelCase name}}/use{{pascalCase name}}.ts",
          templateFile: "stamps/api-service/hook.hbs",
        },
        {
          type: "add",
          path: "src/features/{{camelCase name}}/index.ts",
          template:
            'export * from "./{{camelCase name}}.schema";\nexport * from "./{{camelCase name}}.service";\nexport * from "./use{{pascalCase name}}";',
        },
        // Form component
        {
          type: "add",
          path: "src/components/{{pascalCase name}}Form.tsx",
          templateFile: "stamps/components/form.hbs",
        },
      ];

      if (wantsTable) {
        actions.push({
          type: "add",
          path: "src/components/{{pascalCase name}}Table.tsx",
          templateFile: "stamps/components/table.hbs",
        });
      }

      if (wantsDataTable) {
        actions.push({
          type: "add",
          path: "src/components/{{pascalCase name}}DataTable.tsx",
          templateFile: "stamps/components/data-table.hbs",
        });
      }

      // Manager — CRUD wrapper around the chosen table (always on when a table
      // exists). Renders New/Edit (shared form modal) + inline Delete + confirm.
      if (managerComponent) {
        actions.push({
          type: "add",
          path: "src/components/{{pascalCase name}}Manager.tsx",
          templateFile: "stamps/components/manager.hbs",
          data: { tableComponent },
        });
      }

      // Page — renders the Manager when present, else the bare table.
      actions.push({
        type: "add",
        path: "src/app/{{kebabCase name}}/page.tsx",
        templateFile: "stamps/pages/page.hbs",
        data: { tableComponent, managerComponent },
      });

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
      // New files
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
      // Wire AmplifySetup into layout.tsx
      {
        type: "modify",
        path: "src/app/layout.tsx",
        pattern: /(import "\.\/globals\.css";)/,
        template: '$1\nimport { AmplifySetup } from "@/components/AmplifySetup";',
      },
      {
        type: "modify",
        path: "src/app/layout.tsx",
        pattern: /<body>/,
        template: "<body>\n        <AmplifySetup />",
      },
      // Remove old cookie-based login route
      { type: "removeOldLoginRoute" },
      // Protect home page — unauthenticated users redirect to /login
      {
        type: "add",
        path: "src/app/page.tsx",
        templateFile: "stamps/auth/home-page.hbs",
        force: true,
      },
      // Replace Wretch auth middleware with Amplify fetchAuthSession
      {
        type: "add",
        path: "src/lib/api/index.ts",
        templateFile: "stamps/auth/api-client.hbs",
        force: true,
      },
      { type: "printSetupInstructions" },
    ],
  });
}
