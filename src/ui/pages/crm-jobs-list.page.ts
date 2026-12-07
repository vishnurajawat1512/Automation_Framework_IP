import type { Page, Response } from "playwright";
import { CrmAppPage } from "./crm-app.page";

export interface JobsListResponse {
  total: number;
  jobNumbers: number[];
  variables: Record<string, unknown>;
}

// The newest jobs list request/response per page, so steps can check what the list asked for.
const latestList = new WeakMap<Page, JobsListResponse>();

async function recordJobsList(page: Page, response: Response): Promise<void> {
  const body = JSON.parse(response.request().postData() ?? "{}") as { operationName?: string; variables?: Record<string, unknown> };
  if (body.operationName !== "GetJobsByFranchisee") {
    return;
  }
  const json = (await response.json().catch(() => ({}))) as {
    data?: { listJobsByFranchisee?: { total?: number; jobs?: Array<{ jobNumber: number }> } };
  };
  const result = json.data?.listJobsByFranchisee;
  latestList.set(page, {
    total: result?.total ?? 0,
    jobNumbers: result?.jobs?.map((job) => job.jobNumber) ?? [],
    variables: body.variables ?? {}
  });
}

// Dashboard > Jobs. Opens on the Submitted status tab, sorted by scheduled start time.
export class CrmJobsListPage extends CrmAppPage {
  async openList(): Promise<void> {
    this.page.on("response", (response) => {
      if (response.url().includes("/graphql")) {
        void recordJobsList(this.page, response);
      }
    });
    await this.waitForRows(() => this.open("dashboard/jobs"));
  }

  latest(): JobsListResponse | undefined {
    return latestList.get(this.page);
  }

  // Waits for the table to settle: the list request an action triggers, then its rows. (The
  // CRM polls constantly, so the network never goes idle.)
  async waitForRows(action?: () => Promise<unknown>): Promise<void> {
    const listed = this.page
      .waitForResponse((response) => response.request().postData()?.includes("GetJobsByFranchisee") === true, { timeout: 15_000 })
      .catch(() => undefined);
    await action?.();
    await listed;
    await this.page.locator("table tbody tr").first().waitFor({ timeout: 30_000 });
    await this.page.waitForTimeout(500);
  }

  async columnValues(column: string): Promise<string[]> {
    const headers = (await this.page.locator("table thead th").allInnerTexts()).map((text) => text.trim());
    const index = headers.indexOf(column);
    if (index < 0) {
      throw new Error(`No "${column}" column; columns: ${headers.join(", ")}`);
    }
    const cells = await this.page.locator(`table tbody tr td:nth-child(${index + 1})`).allInnerTexts();
    return cells.map((text) => text.replace(/\s*Quick view\s*/, "").trim());
  }

  // Header buttons open an Asc/Desc menu. A mouse click doesn't open it in automation, so it is
  // opened from the keyboard (the menu's behaviour is what these scenarios check).
  async sortBy(column: string, direction: "Asc" | "Desc"): Promise<void> {
    const header = this.page.locator("table thead").getByRole("button", { name: column, exact: true });
    await header.focus();
    await this.page.keyboard.press("Enter");
    const item = this.page.getByRole("menuitem", { name: direction, exact: true });
    await item.waitFor({ timeout: 5_000 });
    await this.waitForRows(() => item.click());
  }

  statusTab(status: string) {
    return this.page.locator("button, [role=tab]").filter({ hasText: new RegExp(`^\\s*${status}\\s*\\d+\\s*$`) }).first();
  }

  async statusCount(status: string): Promise<number> {
    return Number(((await this.statusTab(status).innerText()).match(/\d+\s*$/) ?? ["0"])[0]);
  }

  async showStatus(status: string): Promise<void> {
    await this.waitForRows(() => this.statusTab(status).click());
  }

  async search(text: string): Promise<void> {
    await this.waitForRows(() => this.page.locator("input[placeholder='Search ']").pressSequentially(text, { delay: 40 }));
  }

  // Filter results panel: type to narrow the chips, then click the technician's chip.
  async filterByTechnician(name: string): Promise<void> {
    const input = this.page.getByPlaceholder("Filter results...");
    await input.click();
    await input.pressSequentially(name, { delay: 40 });
    await this.waitForRows(() =>
      this.page.locator("button[data-filter-item^='tech-']").filter({ hasText: new RegExp(`^${name}$`) }).first().click()
    );
  }

  async dateRange(preset: string, basis: string): Promise<void> {
    await this.page.getByText("All time", { exact: true }).first().click();
    await this.waitForRows(() => this.page.getByText(preset, { exact: true }).last().click());
    await this.page.getByText("By Time Scheduled", { exact: true }).first().click();
    await this.waitForRows(() => this.page.getByText(basis, { exact: true }).last().click());
  }
}
