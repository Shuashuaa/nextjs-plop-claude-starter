import { type Page, type Locator } from "@playwright/test";

/**
 * Generic Page Object for any Plop-scaffolded CRUD feature.
 *
 * Binds to the data-testid contract the Form / Table / DataTable / Manager stamps
 * emit (see CLAUDE.md › The testid contract). Construct with the kebab-case feature
 * name; every locator is derived from it, so one class covers every feature.
 *
 * This is SHARED INFRA — treat it like the testid contract: change it via the
 * stamps, not ad hoc. Per-feature helpers belong in the generated
 * `e2e/pom/<Name>Page.ts` subclass, NOT here.
 */
export class CrudPage {
  constructor(
    protected readonly page: Page,
    protected readonly name: string,
  ) {}

  get route(): string {
    return `/${this.name}`;
  }

  async goto(): Promise<void> {
    await this.page.goto(this.route);
  }

  // ── Locators (1:1 with the testid contract) ──────────────────────────────
  root(): Locator {
    return this.page.getByTestId(`${this.name}-page`);
  }
  newButton(): Locator {
    return this.page.getByTestId(`${this.name}-new-btn`);
  }
  form(): Locator {
    return this.page.getByTestId(`${this.name}-form`);
  }
  submit(): Locator {
    return this.page.getByTestId(`${this.name}-form-submit`);
  }
  field(key: string): Locator {
    return this.page.getByTestId(`${this.name}-field-${key}`);
  }
  /** Any field input — schema-agnostic prefix match (for "form has fields" checks). */
  anyField(): Locator {
    return this.page.locator(`[data-testid^="${this.name}-field-"]`);
  }
  table(): Locator {
    return this.page.getByTestId(`${this.name}-table`);
  }
  search(): Locator {
    return this.page.getByTestId(`${this.name}-search`);
  }
  editButtons(): Locator {
    return this.page.getByTestId(`${this.name}-edit-btn`);
  }
  deleteButtons(): Locator {
    return this.page.getByTestId(`${this.name}-delete-btn`);
  }
  /**
   * Delete-confirm OK, scoped to the dialog. A bare getByRole("button",
   * { name: "Delete" }) collides with every row's delete action (strict-mode
   * ambiguous), so always go through the dialog.
   */
  confirmDelete(): Locator {
    return this.page.getByRole("dialog").getByRole("button", { name: "Delete" });
  }
  /**
   * Backend-error Alert — `.ant-alert-error`, NOT getByRole("alert"), which also
   * matches AntD's always-present EMPTY message holder and false-positives.
   */
  errorAlert(): Locator {
    return this.page.locator(".ant-alert-error");
  }

  // ── Actions ──────────────────────────────────────────────────────────────
  async openCreate(): Promise<void> {
    await this.newButton().click();
    await this.form().waitFor({ state: "visible" });
  }

  /**
   * Fill one control per schema key → value, via {@link setField}.
   *
   * The default `setField` uses Playwright `.fill()`, which works only on text /
   * number inputs (`Input`, `InputNumber`, native `input`/`textarea`). For an AntD
   * `Select` / `DatePicker` / `Checkbox` field, OVERRIDE `setField` in the
   * per-feature `<Name>Page` subclass for those keys — do not change this loop.
   */
  async fillFields(values: Record<string, string>): Promise<void> {
    for (const [key, value] of Object.entries(values)) {
      await this.setField(key, value);
    }
  }

  /**
   * Write a single field. Default = `.fill()` (text/number inputs only).
   * Override in the per-feature POM for non-text controls, e.g.
   * `protected async setField(key, value) { if (key === "status") { … } else super... }`.
   */
  protected async setField(key: string, value: string): Promise<void> {
    await this.field(key).fill(value);
  }

  async create(values: Record<string, string>): Promise<void> {
    await this.openCreate();
    await this.fillFields(values);
    await this.submit().click();
  }

  async editFirst(values: Record<string, string>): Promise<void> {
    await this.editButtons().first().click();
    await this.form().waitFor({ state: "visible" });
    await this.fillFields(values);
    await this.submit().click();
  }

  async deleteFirst(): Promise<void> {
    await this.deleteButtons().first().click();
    await this.confirmDelete().click();
  }

  /** Type into the DataTable search box (a simple Table has none). */
  async searchFor(text: string): Promise<void> {
    await this.search().fill(text);
  }

  /**
   * Navigate, then decide if the backend is down: race the error Alert against
   * the table wrapper. If the Alert wins, return true (the spec should
   * `test.skip(await pom.isBackendDown(), "...")`). Otherwise wait for the AntD
   * spinner to clear so rows are painted before any row assertion, and return false.
   */
  async isBackendDown(): Promise<boolean> {
    await this.goto();
    await Promise.race([
      this.errorAlert().waitFor({ state: "visible", timeout: 15_000 }).catch(() => {}),
      this.table().waitFor({ state: "visible", timeout: 15_000 }).catch(() => {}),
    ]);
    const down = await this.errorAlert().isVisible().catch(() => false);
    if (!down) {
      await this.page
        .locator(".ant-spin-spinning")
        .waitFor({ state: "hidden", timeout: 15_000 })
        .catch(() => {});
    }
    return down;
  }
}
