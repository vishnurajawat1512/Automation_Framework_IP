import type { Response } from "playwright";
import { CrmAppPage } from "./crm-app.page";

const statuses = ["Submitted", "In Progress", "Pending", "Done Pending Approval", "Estimate", "Done", "Cancelled"];

// Dashboard > Jobs > <job number>. Status and technician changes save on their own (UpdateJob).
export class CrmJobPage extends CrmAppPage {
  async openJob(jobNumber: number): Promise<void> {
    await this.open(`dashboard/jobs/${jobNumber}`);
    await this.page.getByText(new RegExp(`^Job #${jobNumber} - `)).waitFor({ timeout: 30_000 });
  }

  private updateJobResponse(): Promise<Response> {
    return this.page.waitForResponse(
      (response) => response.url().includes("/graphql") && response.request().postData()?.includes("mutation UpdateJob") === true,
      { timeout: 30_000 }
    );
  }

  private async expectUpdated(response: Response, what: string): Promise<void> {
    const body = (await response.json()) as { data?: { updateJob?: { success: boolean; message: string } }; errors?: Array<{ message: string }> };
    if (!body.data?.updateJob?.success) {
      throw new Error(`${what} was not saved: ${body.errors?.map((error) => error.message).join("; ") ?? body.data?.updateJob?.message}`);
    }
  }

  async changeStatus(status: string): Promise<void> {
    const trigger = this.page
      .getByRole("combobox")
      .filter({ hasText: new RegExp(`^(${statuses.join("|")})$`) })
      .first();
    await trigger.click();
    const saved = this.updateJobResponse();
    await this.page.getByRole("option", { name: status, exact: true }).click();
    await this.expectUpdated(await saved, `Status "${status}"`);
  }

  // Options carry the day's slot count ("Name (1 left)"); a full technician opens the capacity
  // override dialog instead of saving, in which case this returns without waiting for a save.
  async assignTechnician(technician: string): Promise<void> {
    await this.page.locator("label[for='assignTeamMembers'] + button[role='combobox']").click();
    const saved = this.updateJobResponse();
    await this.page.getByRole("option").filter({ hasText: technician }).first().click();
    const outcome = await Promise.race([
      saved.then((response) => ({ response })),
      this.page.getByRole("alertdialog", { name: "Daily limit full" }).waitFor({ timeout: 30_000 }).then(() => ({ response: undefined }))
    ]);
    if (outcome.response) {
      await this.expectUpdated(outcome.response, `Technician "${technician}"`);
    }
  }
}
