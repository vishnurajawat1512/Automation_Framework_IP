import type { Locator } from "playwright";
import { environment } from "../../config/environment";
import { time24, type CrmDay } from "../../utils/crm-dates";
import { CrmAppPage } from "./crm-app.page";

export interface CrmJobBooking {
  firstName: string;
  lastName: string;
  email: string;
  // 10 digits, US format.
  phone: string;
  jobType: string;
  jobSource: string;
  description: string;
  day: CrmDay;
  // As the time pickers show them, e.g. "10:00 AM".
  startTime: string;
  endTime: string;
  technician?: string;
}

export function qaBooking(day: CrmDay, startTime: string, endTime: string, technician?: string): CrmJobBooking {
  // A unique phone per booking creates a new client each time, so earlier runs' jobs never mix in.
  const stamp = Date.now().toString().slice(-7);
  const { jobType, jobSource } = environment.crm.jobs;
  return {
    firstName: "QASched",
    lastName: `Client${stamp}`,
    email: `qa.sched.client${stamp}@example.com`,
    phone: `206${stamp}`,
    jobType,
    jobSource,
    description: `QASched automated job ${stamp}: scheduling and dispatch test.`,
    day,
    startTime,
    endTime,
    technician
  };
}

// Dashboard > Jobs > Create Job ("Create New Job").
export class CrmBookJobPage extends CrmAppPage {
  async openForm(): Promise<void> {
    await this.open("dashboard/jobs/new-jobs");
    await this.page.getByPlaceholder("First Name").waitFor();
  }

  get technicianInput(): Locator {
    return this.page.getByRole("combobox").and(this.page.getByPlaceholder(/team member|select a job type first/));
  }

  async fillClient(booking: CrmJobBooking): Promise<void> {
    await this.page.getByPlaceholder("First Name").fill(booking.firstName);
    await this.page.getByPlaceholder("Last Name").fill(booking.lastName);
    await this.page.getByPlaceholder("Email", { exact: true }).fill(booking.email);
    await this.page.getByPlaceholder("Phone", { exact: true }).fill(booking.phone);
  }

  async fillJobDetails(booking: CrmJobBooking): Promise<void> {
    await this.chooseFromCombobox(this.page.getByPlaceholder("Search and select job type..."), booking.jobType);
    await this.chooseFromCombobox(this.page.getByPlaceholder("Search and select job source..."), booking.jobSource);
    await this.page.getByPlaceholder("Job Description").fill(booking.description);
  }

  // Picking an address suggestion fills the city, region, postal code and country, and the
  // postal code selects the only matching service area.
  async enterServiceAddress(): Promise<void> {
    const { address, addressSuggestion, serviceArea } = environment.crm.jobs;
    const input = this.page.getByPlaceholder(/Enter full address/);
    const suggestion = this.page.getByText(addressSuggestion, { exact: true }).first();
    // Google's suggestions sometimes don't come back for the first keystrokes; retype if so.
    for (let attempt = 0; attempt < 3 && !(await suggestion.isVisible()); attempt++) {
      await input.clear();
      await input.click();
      await input.pressSequentially(address, { delay: 60 });
      await suggestion.waitFor({ timeout: 10_000 }).catch(() => undefined);
    }
    await suggestion.click();
    await this.page.waitForFunction(
      (expected) =>
        (document.querySelector('input[placeholder="Search and select service location..."]') as HTMLInputElement | null)
          ?.value === expected,
      serviceArea,
      { timeout: 20_000 }
    );
    // The suggestion list stays open after the pick; close it so it can't cover other fields.
    await this.page.keyboard.press("Escape");
  }

  async setSchedule(day: CrmDay, startTime: string, endTime: string): Promise<void> {
    // Picked from the calendar, as users do: it moves the end date with the start date (typing a
    // start date leaves the end date behind).
    const dates = this.page.getByPlaceholder("Select a date...");
    await this.page.getByRole("button", { name: "Select date" }).first().click();
    const [year, month, date] = day.iso.split("-");
    const dayButton = this.page.locator(`td button[data-day="${month}/${date}/${year}"]`);
    for (let step = 0; step < 3 && !(await dayButton.isVisible()); step++) {
      await this.page.getByRole("button", { name: /next month/i }).first().click();
    }
    await dayButton.click();
    const timeSelects = this.page.locator("select:has(option[value='00:00'])");
    await timeSelects.nth(0).selectOption(time24(startTime));
    await timeSelects.nth(1).selectOption(time24(endTime));
    for (const index of [0, 1]) {
      const value = await dates.nth(index).inputValue();
      if (value !== day.label) {
        throw new Error(`The ${index ? "end" : "start"} date shows "${value}", expected "${day.label}".`);
      }
    }
  }

  // The option label carries the slot count for the scheduled day: "Name (2 left)" or "Name (full)".
  async technicianOptionLabel(technician: string): Promise<string> {
    await this.technicianInput.click();
    await this.technicianInput.fill(technician);
    const option = this.page.getByRole("option").filter({ hasText: technician }).first();
    await option.waitFor({ timeout: 15_000 });
    const label = (await option.innerText()).trim().replace(/\s+/g, " ");
    await this.page.keyboard.press("Escape");
    return label;
  }

  async pickTechnician(technician: string): Promise<void> {
    await this.technicianInput.click();
    await this.technicianInput.fill(technician);
    const option = this.page.getByRole("option").filter({ hasText: technician }).first();
    await option.waitFor({ timeout: 15_000 });
    await option.click();
  }

  async selectedTechnician(): Promise<string> {
    return (await this.technicianInput.inputValue()).trim();
  }

  get capacityOverrideDialog(): Locator {
    return this.page.getByRole("alertdialog", { name: "Daily limit full" });
  }

  // Creates the job and returns its number (from the CreateJob response), or the error shown.
  async submit(): Promise<{ jobNumber?: number; error?: string }> {
    const created = this.page.waitForResponse(
      (response) => response.url().includes("/graphql") && response.request().postData()?.includes("mutation CreateJob") === true,
      { timeout: 30_000 }
    );
    await this.page.getByRole("button", { name: "Create Job" }).last().click();
    const response = await created.catch(() => undefined);
    if (!response) {
      const invalid = await this.invalidRequiredFields();
      return {
        error: `No job was created. Unfilled required fields: ${invalid.join(", ") || "none"}; messages: ${(await this.visibleToasts()).join(" | ") || "none"}`
      };
    }
    const body = (await response.json()) as {
      data?: { createJob?: { success: boolean; message: string; job?: { jobNumber: number } } };
      errors?: Array<{ message: string }>;
    };
    const jobNumber = body.data?.createJob?.job?.jobNumber;
    return jobNumber
      ? { jobNumber }
      : { error: body.errors?.map((error) => error.message).join("; ") ?? body.data?.createJob?.message };
  }

  async book(booking: CrmJobBooking): Promise<number> {
    await this.openForm();
    await this.fillClient(booking);
    await this.fillJobDetails(booking);
    await this.enterServiceAddress();
    await this.setSchedule(booking.day, booking.startTime, booking.endTime);
    if (booking.technician) {
      await this.pickTechnician(booking.technician);
    }
    const result = await this.submit();
    if (!result.jobNumber) {
      throw new Error(`Booking the job failed: ${result.error}`);
    }
    return result.jobNumber;
  }

  // The browser marks required inputs that are still empty as :invalid.
  async invalidRequiredFields(): Promise<string[]> {
    return this.page.locator("form input:invalid, form textarea:invalid").evaluateAll((inputs) =>
      inputs.map((input) => input.getAttribute("placeholder") || input.getAttribute("name") || input.id)
    );
  }
}
