#!/usr/bin/env node
/**
 * check-testids.mjs — duplicate `data-testid` detector.
 *
 * Scans rendered source (app/, components/, features/) for hard-coded
 * `data-testid` literals and fails if the SAME id is authored in 2+ places.
 *
 * Why source-level (not runtime): testids in this repo are formulaic — each is
 * written ONCE in a stamp-derived component (`<name>-field-key`, `<name>-form`…)
 * and may render N times (e.g. one `-edit-btn` per table row). A row-repeat is a
 * single SOURCE occurrence, so it is not a duplicate. Two source occurrences of
 * the same literal, however, means a copy-paste or a cross-feature collision —
 * exactly the bug this guards against. The kebab feature name namespaces ids, so
 * a real collision is almost always a mistake.
 *
 * Dynamic ids (`data-testid={`${name}-x`}` / Handlebars `{{...}}`) can't be
 * resolved statically and are counted as "skipped", never flagged.
 *
 * Run: `npm run lint:testids` (exit 1 on any duplicate). No deps, Node 18+.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

// Rendered source only. Stamps (*.hbs) hold UNRESOLVED templates and e2e/ holds
// POM selectors (the consuming side), so both are intentionally out of scope.
const SCAN_DIRS = ["app", "components", "features"];
const SKIP_DIRS = new Set(["node_modules", ".next", "dist", "build", "out"]);
const FILE_RE = /\.(tsx|jsx|ts|js)$/;

// Matches data-testid values written as "x", 'x', {"x"}, {'x'}, or {`x`}.
const TESTID_RE = /data-testid\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*(?:"([^"]+)"|'([^']+)'|`([^`]+)`)\s*\})/g;
// A value we cannot statically resolve (interpolation / Handlebars).
const DYNAMIC = /\$\{|\{\{/;

/**
 * Blank out comment bodies so a `data-testid="…"` mentioned in a doc comment
 * (e.g. the stamps' [AI GUARDRAIL] headers literally cite the contract) is not
 * miscounted as a real attribute. Newlines are preserved so reported line
 * numbers stay accurate.
 */
function blankComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")) // block /* */
    .replace(/([^:]|^)\/\/[^\n]*/g, (m, p) => p + " ".repeat(m.length - p.length)); // line // (skip ://)
}

/** @returns {string[]} every matching file under `dir`, recursively. */
function walk(dir) {
  let out = [];
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out; // dir absent (e.g. no features/ yet) — fine.
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) out = out.concat(walk(join(dir, e.name)));
    } else if (FILE_RE.test(e.name)) {
      out.push(join(dir, e.name));
    }
  }
  return out;
}

const seen = new Map(); // id -> [{ file, line }]
let scanned = 0;
let skipped = 0;

for (const dir of SCAN_DIRS) {
  for (const file of walk(dir)) {
    const lines = blankComments(readFileSync(file, "utf8")).split(/\r?\n/);
    lines.forEach((text, i) => {
      for (const m of text.matchAll(TESTID_RE)) {
        const id = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];
        if (!id || DYNAMIC.test(id)) {
          skipped++;
          continue;
        }
        scanned++;
        const loc = { file: relative(process.cwd(), file).split(sep).join("/"), line: i + 1 };
        if (seen.has(id)) seen.get(id).push(loc);
        else seen.set(id, [loc]);
      }
    });
  }
}

const dupes = [...seen.entries()].filter(([, locs]) => locs.length > 1);

if (dupes.length === 0) {
  console.log(
    `✓ testids: ${scanned} unique, ${seen.size} distinct ids, ${skipped} dynamic skipped. No duplicates.`,
  );
  process.exit(0);
}

console.error(`✗ Duplicate data-testid${dupes.length > 1 ? "s" : ""} found:\n`);
for (const [id, locs] of dupes) {
  console.error(`  "${id}" — ${locs.length}×`);
  for (const { file, line } of locs) console.error(`      ${file}:${line}`);
}
console.error(
  `\nEach data-testid must be authored once. Rename the collision or derive it from the feature name.`,
);
process.exit(1);
