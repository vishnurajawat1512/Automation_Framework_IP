import { CrmAppPage } from "./crm-app.page";

// Dashboard > Teams > <member> > Profile.
export class CrmTeamMemberPage extends CrmAppPage {
  async openProfile(userId: string): Promise<void> {
    await this.open(`dashboard/teams/${userId}`);
    await this.page.getByRole("button", { name: "Save Changes" }).waitFor();
  }

  // Multi-select pickers ("Choose job types", "Choose service areas"): search, tick each option.
  async tickOptions(picker: "job types" | "service areas", options: string[]): Promise<void> {
    const trigger = this.page.getByRole("combobox", { name: new RegExp(`Choose ${picker}`) });
    await trigger.click();
    // Each picker keeps its own search box in the page; the newest one belongs to this picker.
    const search = this.page.getByPlaceholder("Search options...").last();
    for (const option of options) {
      // Each item's aria-label says whether it is ticked ("Locksmith, not selected");
      // aria-selected only marks the keyboard-highlighted item.
      const item = this.page.locator(`[cmdk-item][data-value="${option}"]`).first();
      await search.fill(option);
      // The search sometimes returns nothing for a listed option; then find it in the full list.
      if (!(await item.waitFor({ timeout: 5_000 }).then(() => true, () => false))) {
        await search.clear();
        await item.scrollIntoViewIfNeeded({ timeout: 15_000 });
      }
      if ((await item.getAttribute("aria-label"))?.endsWith("not selected")) {
        await item.click();
      }
      await search.clear();
    }
    // Escape doesn't close the picker; clicking its trigger again does.
    await trigger.click();
  }

  // Empty means unlimited.
  async setDailyCapacity(capacity: number | null): Promise<void> {
    const input = this.page.getByPlaceholder("Unlimited");
    await input.fill(capacity === null ? "" : String(capacity));
  }

  async save(): Promise<void> {
    const saved = this.page.waitForResponse(
      (response) => response.url().includes("/graphql") && response.request().postData()?.includes("mutation UpdateUser") === true,
      { timeout: 30_000 }
    );
    await this.page.getByRole("button", { name: "Save Changes" }).click();
    const body = (await (await saved).json()) as { data?: { updateUser?: { success: boolean; message: string } }; errors?: Array<{ message: string }> };
    if (!body.data?.updateUser?.success) {
      throw new Error(`Saving the profile failed: ${body.errors?.map((error) => error.message).join("; ") ?? body.data?.updateUser?.message}`);
    }
  }

  // "Daily slots remaining" rows, e.g. { "19 nov, 2026": "2 slots left" }.
  async dailySlots(): Promise<Record<string, string>> {
    // Day labels like "19 nov, 2026" only appear in this panel, so the page text is parsed.
    await this.page.getByText(/^(-?\d+ slots? left|Unlimited)$/).first().waitFor({ timeout: 15_000 });
    const lines = (await this.page.locator("main main").innerText()).split("\n").map((line) => line.trim()).filter(Boolean);
    const slots: Record<string, string> = {};
    for (let index = 0; index < lines.length - 1; index++) {
      if (/^\d{1,2} [a-z]{3}, \d{4}$/i.test(lines[index])) {
        slots[lines[index].toLowerCase()] = lines[index + 1];
      }
    }
    return slots;
  }
}
