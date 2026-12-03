import type { Locator } from "playwright";
import { CrmAppPage } from "./crm-app.page";

export type ScheduleView = "Day" | "Week" | "Month";

// Dashboard > Schedule. Day and Week are a time grid of job buttons labelled
// "#<job> · <type> · <start> – <end>"; Month is a calendar of events showing the client.
export class CrmSchedulePage extends CrmAppPage {
  // Opens the view on the period containing `iso` (YYYY-MM-DD) through "Jump to date".
  async openOn(view: ScheduleView, iso: string): Promise<void> {
    await this.open("dashboard/schedule");
    await this.page.getByRole("button", { name: view, exact: true }).click();
    const [year, month, day] = iso.split("-").map(Number);
    await this.page.getByRole("button", { name: "Jump to date" }).click();
    const picker = this.page.locator("[data-radix-popper-content-wrapper]").last();
    const dayButton = picker.locator(`button[data-day="${month}/${day}/${year}"]`);
    for (let step = 0; step < 3 && !(await dayButton.isVisible()); step++) {
      await picker.getByRole("button", { name: /next month/i }).first().click();
    }
    await dayButton.click();
    if (view === "Day") {
      const long = new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
      await this.page.getByText(long).first().waitFor({ timeout: 10_000 });
    }
    await this.page.waitForTimeout(2_000);
  }

  job(jobNumber: number, clientLastName: string): Locator {
    return this.page
      .locator(`[aria-label^="#${jobNumber} ·"]`)
      .or(this.page.locator(".fc-event").filter({ hasText: clientLastName }))
      .first();
  }

  async showsJob(jobNumber: number, clientLastName: string, iso?: string): Promise<boolean> {
    const job = this.job(jobNumber, clientLastName);
    await job.waitFor({ state: "attached", timeout: 20_000 }).catch(() => undefined);
    // A busy Month day shows "+N more" instead of every job.
    const more = this.page.locator(`.fc-daygrid-day[data-date="${iso}"] .fc-daygrid-more-link`);
    // Overflow events stay in the page but hidden, so check visibility, not presence.
    if (iso && !(await job.isVisible()) && (await more.count())) {
      await more.first().click();
      const listed = this.page.locator(".fc-popover").getByText(`#${jobNumber} ·`, { exact: false }).first();
      return listed.waitFor({ timeout: 10_000 }).then(() => true, () => false);
    }
    if (!(await job.count())) {
      return false;
    }
    await job.scrollIntoViewIfNeeded();
    return job.isVisible();
  }

  // Drags a job on the Week/Day time grid by whole hours and days, like a user with the mouse.
  async dragJob(jobNumber: number, clientLastName: string, hours: number, days: number, durationHours: number): Promise<void> {
    const job = this.job(jobNumber, clientLastName);
    await job.scrollIntoViewIfNeeded();
    const box = await job.boundingBox();
    if (!box) {
      throw new Error(`Job #${jobNumber} is not on the schedule.`);
    }
    const hourHeight = box.height / durationHours;
    const column = await this.page.getByText(/^(SUN|MON|TUE|WED|THU|FRI|SAT)$/).first().locator("xpath=../..").boundingBox();
    const startX = box.x + box.width / 2;
    const startY = box.y + Math.min(10, box.height / 2);
    const endX = startX + days * (column?.width ?? 0);
    const endY = startY + hours * hourHeight;
    await this.page.mouse.move(startX, startY);
    await this.page.mouse.down();
    for (let step = 1; step <= 10; step++) {
      await this.page.mouse.move(startX + ((endX - startX) * step) / 10, startY + ((endY - startY) * step) / 10);
      await this.page.waitForTimeout(50);
    }
    await this.page.mouse.up();
  }
}
