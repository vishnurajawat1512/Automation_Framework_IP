import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { environment } from "../../../config/environment";
import { CrmBookJobPage, qaBooking } from "../../../ui/pages/crm-book-job.page";
import { CrmTeamMemberPage } from "../../../ui/pages/crm-team-member.page";
import { CrmAppPage } from "../../../ui/pages/crm-app.page";
import { CrmJobPage } from "../../../ui/pages/crm-job.page";
import { CrmJobsListPage } from "../../../ui/pages/crm-jobs-list.page";
import { CrmSchedulePage, type ScheduleView } from "../../../ui/pages/crm-schedule.page";
import { chromium, type Page } from "playwright";
import {
  capacityForecast,
  createJobMutation,
  crmGraphql,
  jobByNumber,
  teamMemberByEmail,
  type CrmRole,
  type CrmTeamMember
} from "../../../utils/crm-api";
import { crmDay, crmLocal, time24 } from "../../../utils/crm-dates";
import { FrameworkWorld } from "../../../support/world";

// The two QA subcontractors these scenarios book and dispatch to. Their names are what the
// technician pickers show ("First Last").
const qaTechnicians: Record<string, { email: string; phone: string }> = {
  "QASched TechA": { email: "qa.sched.techa@example.com", phone: "2065550111" },
  "QASched TechB": { email: "qa.sched.techb@example.com", phone: "2065550112" }
};

async function technician(world: FrameworkWorld, name: string, day?: string): Promise<CrmTeamMember> {
  const fixture = qaTechnicians[name];
  assert.ok(fixture, `Unknown QA technician "${name}".`);
  const member = await teamMemberByEmail(world.requireCrmSession(), fixture.email, day ? new Date(`${day}T20:00:00Z`) : undefined);
  assert.ok(member, `${name} does not exist in the CRM yet.`);
  return member;
}

// The capacity forecast's days start at midnight in the account timezone.
async function capacityOn(world: FrameworkWorld, techId: string, iso: string) {
  const days = await capacityForecast(world.requireCrmSession(), techId, 7);
  const day = days.find((entry) => crmLocal(entry.dayStart).iso === iso);
  assert.ok(day, `No capacity forecast for ${iso}: ${JSON.stringify(days.map((entry) => entry.dayStart))}`);
  return day;
}

async function setCapacity(world: FrameworkWorld, name: string, capacity: number | null): Promise<void> {
  const member = await technician(world, name);
  if (member.dailyJobAssignmentCapacity === capacity) {
    return;
  }
  const profile = new CrmTeamMemberPage(world.requirePage());
  await profile.openProfile(member.userId);
  await profile.setDailyCapacity(capacity);
  await profile.save();
  const saved = await eventually(() => technician(world, name), (member) => member.dailyJobAssignmentCapacity === capacity);
  assert.equal(saved.dailyJobAssignmentCapacity, capacity, `${name}'s daily capacity was not saved.`);
}

// Setup

Given("I am signed in to the CRM as {string}", { timeout: 90_000 }, async function (this: FrameworkWorld, role: CrmRole) {
  this.crmSession = await new CrmAppPage(this.requirePage()).signInAs(role);
});

// Creates missing QA subcontractors and gives them the fixture job types and service area, so
// they appear in the technician picker for QA bookings.
Given("the QA technicians exist in the CRM", { timeout: 180_000 }, async function (this: FrameworkWorld) {
  const page = this.requirePage();
  const app = new CrmAppPage(page);
  const { jobType, otherJobType, serviceArea } = environment.crm.jobs;
  for (const [name, fixture] of Object.entries(qaTechnicians)) {
    let member = await teamMemberByEmail(this.requireCrmSession(), fixture.email);
    if (!member) {
      const [firstName, lastName] = name.split(" ");
      await app.open("dashboard/teams");
      await page.getByRole("button", { name: "Add Team Member" }).click();
      await page.getByRole("button", { name: "Subcontractor", exact: true }).click();
      const dialog = page.getByRole("dialog");
      // The name fields unlock once the email has been checked, when the email field loses focus.
      await dialog.getByPlaceholder("Email Address").fill(fixture.email);
      await dialog.getByPlaceholder("Email Address").press("Tab");
      await dialog.getByPlaceholder("First Name").and(page.locator(":enabled")).waitFor({ timeout: 15_000 });
      await dialog.getByPlaceholder("First Name").fill(firstName);
      await dialog.getByPlaceholder("Last Name").fill(lastName);
      await dialog.getByPlaceholder("Phone").fill(fixture.phone);
      await dialog.getByRole("button", { name: "Add Subcontractor" }).click();
      await dialog.waitFor({ state: "hidden", timeout: 30_000 });
      member = await teamMemberByEmail(this.requireCrmSession(), fixture.email);
      assert.ok(member, `${name} was not created.`);
    }
    if (member.serviceAreaIds.length === 0 || member.jobTypeIds.length < 2) {
      const profile = new CrmTeamMemberPage(page);
      await profile.openProfile(member.userId);
      await profile.tickOptions("job types", [jobType, otherJobType]);
      await profile.tickOptions("service areas", [serviceArea]);
      await profile.save();
    }
  }
});

Given(
  /^"([^"]+)" has (no|\d+) daily slots? left (\d+) days from now$/,
  { timeout: 120_000 },
  async function (this: FrameworkWorld, name: string, slots: string, days: string) {
    const day = crmDay(Number(days));
    const member = await technician(this, name);
    const { used } = await capacityOn(this, member.userId, day.iso);
    await setCapacity(this, name, used + (slots === "no" ? 0 : Number(slots)));
  }
);

Given("{string} has no daily capacity limit", { timeout: 120_000 }, async function (this: FrameworkWorld, name: string) {
  await setCapacity(this, name, null);
});

// Booking

When(
  /^I book a QA job for (\d+) days from now from (\d{1,2}:\d{2} [AP]M) to (\d{1,2}:\d{2} [AP]M) assigned to "([^"]+)"$/,
  { timeout: 180_000 },
  async function (this: FrameworkWorld, days: string, start: string, end: string, tech: string) {
    this.crmBooking = qaBooking(crmDay(Number(days)), start, end, tech);
    this.crmJobNumber = await new CrmBookJobPage(this.requirePage()).book(this.crmBooking);
    this.log(`Booked job #${this.crmJobNumber} for ${this.crmBooking.day.iso} ${start}-${end}, ${tech}.`);
  }
);

When("I open the Book Job form", async function (this: FrameworkWorld) {
  await new CrmBookJobPage(this.requirePage()).openForm();
});

// Fills everything except the technician, scheduled on the given day, so the picker shows
// that day's slot counts.
When(
  /^I open the Book Job form for (\d+) days from now$/,
  { timeout: 120_000 },
  async function (this: FrameworkWorld, days: string) {
    const page = new CrmBookJobPage(this.requirePage());
    this.crmBooking = qaBooking(crmDay(Number(days)), "11:00 AM", "12:00 PM");
    await page.openForm();
    await page.fillClient(this.crmBooking);
    await page.fillJobDetails(this.crmBooking);
    await page.enterServiceAddress();
    await page.setSchedule(this.crmBooking.day, this.crmBooking.startTime, this.crmBooking.endTime);
  }
);

When("I try to create the job without picking a technician", { timeout: 60_000 }, async function (this: FrameworkWorld) {
  const result = await new CrmBookJobPage(this.requirePage()).submit();
  this.crmJobNumber = result.jobNumber;
});

When("I try to create the job without filling anything in", async function (this: FrameworkWorld) {
  const result = await new CrmBookJobPage(this.requirePage()).submit();
  this.crmJobNumber = result.jobNumber;
});

When("I pick {string} as the technician", async function (this: FrameworkWorld, name: string) {
  await new CrmBookJobPage(this.requirePage()).pickTechnician(name);
  if (this.crmBooking) {
    this.crmBooking.technician = name;
  }
});

When("I choose another technician in the capacity override dialog", async function (this: FrameworkWorld) {
  const page = new CrmBookJobPage(this.requirePage());
  await page.capacityOverrideDialog.getByRole("button", { name: "Choose another tech" }).click();
  await page.capacityOverrideDialog.waitFor({ state: "hidden" });
});

When("I assign anyway in the capacity override dialog", async function (this: FrameworkWorld) {
  const page = new CrmBookJobPage(this.requirePage());
  await page.capacityOverrideDialog.getByRole("button", { name: "Assign anyway" }).click();
  await page.capacityOverrideDialog.waitFor({ state: "hidden", timeout: 30_000 });
});

When("I complete and create the QA job", { timeout: 60_000 }, async function (this: FrameworkWorld) {
  const result = await new CrmBookJobPage(this.requirePage()).submit();
  assert.ok(result.jobNumber, `The job was not created: ${result.error}`);
  this.crmJobNumber = result.jobNumber;
});

Then("the job should be created with a job number", function (this: FrameworkWorld) {
  assert.ok(this.requireCrmJobNumber() > 0);
});

Then("no job should be created", function (this: FrameworkWorld) {
  assert.equal(this.crmJobNumber, undefined, `Job #${this.crmJobNumber} was created although the form was incomplete.`);
});

Then("the Book Job form should flag the required fields", async function (this: FrameworkWorld) {
  const invalid = await new CrmBookJobPage(this.requirePage()).invalidRequiredFields();
  assert.ok(invalid.length > 0, "No required field was flagged.");
  this.log(`Flagged first: ${invalid.join(", ")}`);
});

Then("the saved job should match everything entered on the Book Job form", async function (this: FrameworkWorld) {
  const booking = this.crmBooking!;
  const job = await jobByNumber(this.requireCrmSession(), this.requireCrmJobNumber());
  const tech = await technician(this, booking.technician!);
  const { address, postalCode, serviceArea } = environment.crm.jobs;
  const start = crmLocal(job.schedule.startTime);
  const end = crmLocal(job.schedule.endTime);
  assert.deepEqual(
    {
      client: `${job.client.firstName} ${job.client.lastName}`,
      email: job.client.email,
      phone: job.client.phone.phoneNumber.replace(/\D/g, ""),
      jobType: job.jobType?.name,
      jobSource: job.jobSource?.name,
      description: job.description,
      address: job.address.addressLine,
      postalCode: job.address.postalCode,
      serviceArea: job.serviceArea?.name,
      scheduled: job.schedule.isScheduled,
      start: `${start.iso} ${start.time}`,
      end: `${end.iso} ${end.time}`,
      techId: job.techId,
      status: job.jobStatus
    },
    {
      client: `${booking.firstName} ${booking.lastName}`,
      email: booking.email,
      phone: booking.phone,
      jobType: booking.jobType,
      jobSource: booking.jobSource,
      description: booking.description,
      address: job.address.addressLine.startsWith(address) ? job.address.addressLine : address,
      postalCode,
      serviceArea,
      scheduled: true,
      start: `${booking.day.iso} ${time24(booking.startTime)}`,
      end: `${booking.day.iso} ${time24(booking.endTime)}`,
      techId: tech.userId,
      status: "SUBMITTED"
    }
  );
});

Then("the job page should show the booked details", async function (this: FrameworkWorld) {
  const page = this.requirePage();
  const booking = this.crmBooking!;
  await new CrmAppPage(page).open(`dashboard/jobs/${this.requireCrmJobNumber()}`);
  await page.getByText(`Job #${this.requireCrmJobNumber()} - ${booking.firstName} ${booking.lastName}`).waitFor({ timeout: 30_000 });
  for (const [placeholder, value] of [
    ["First Name", booking.firstName],
    ["Last Name", booking.lastName],
    ["Job Description", booking.description]
  ]) {
    assert.equal(await page.getByPlaceholder(placeholder, { exact: true }).first().inputValue(), value, placeholder);
  }
  await page.getByText(booking.technician!).first().waitFor();
});

Then("the saved job should have no tags", async function (this: FrameworkWorld) {
  const job = await jobByNumber(this.requireCrmSession(), this.requireCrmJobNumber());
  assert.deepEqual(
    job.tags.map((tag) => tag.name),
    [],
    "The job was booked without choosing tags, but it was saved with tags."
  );
});

// Capacity

Then(
  "the technician picker should show {string} with {string}",
  async function (this: FrameworkWorld, name: string, slots: string) {
    const label = await new CrmBookJobPage(this.requirePage()).technicianOptionLabel(name);
    assert.equal(label, `${name} (${slots})`);
  }
);

Then("the technician picker should show {string} as full", async function (this: FrameworkWorld, name: string) {
  const label = await new CrmBookJobPage(this.requirePage()).technicianOptionLabel(name);
  assert.equal(label, `${name} (full)`);
});

Then(
  "the technician picker should show {string} without a slot count",
  async function (this: FrameworkWorld, name: string) {
    const label = await new CrmBookJobPage(this.requirePage()).technicianOptionLabel(name);
    assert.equal(label, name);
  }
);

Then(
  /^the profile of "([^"]+)" should show "([^"]+)" (\d+) days from now$/,
  { timeout: 60_000 },
  async function (this: FrameworkWorld, name: string, expected: string, days: string) {
    const day = crmDay(Number(days));
    const member = await technician(this, name);
    const profile = new CrmTeamMemberPage(this.requirePage());
    await profile.openProfile(member.userId);
    // Shown as "19 nov, 2026".
    const [year, month, date] = day.iso.split("-").map(Number);
    const key = `${date} ${new Date(Date.UTC(year, month - 1, date)).toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase()}, ${year}`;
    const slots = await profile.dailySlots();
    assert.equal(slots[key], expected, `Daily slots shown: ${JSON.stringify(slots)}`);
  }
);

Then("the capacity override dialog should explain the daily limit is full", async function (this: FrameworkWorld) {
  const dialog = new CrmBookJobPage(this.requirePage()).capacityOverrideDialog;
  await dialog.waitFor({ timeout: 15_000 });
  const text = (await dialog.innerText()).replace(/\s+/g, " ");
  assert.match(text, /daily job assignment limit is full/);
  for (const button of ["Choose another tech", "Assign anyway"]) {
    assert.ok(await dialog.getByRole("button", { name: button }).isVisible(), `No "${button}" button.`);
  }
});

Then("the capacity override dialog should ask for a reason", async function (this: FrameworkWorld) {
  const dialog = new CrmBookJobPage(this.requirePage()).capacityOverrideDialog;
  await dialog.waitFor({ timeout: 15_000 });
  const reasonFields = await dialog.locator("input, textarea, select").count();
  assert.ok(
    reasonFields > 0,
    `The "Daily limit full" dialog has no reason field; "Assign anyway" overrides without one. Dialog: "${(await dialog.innerText()).replace(/\s+/g, " ")}"`
  );
});

Then("the capacity override dialog should not be shown", async function (this: FrameworkWorld) {
  const dialog = new CrmBookJobPage(this.requirePage()).capacityOverrideDialog;
  await this.requirePage().waitForTimeout(1_500);
  assert.equal(await dialog.isVisible(), false, "The capacity override dialog was shown.");
});

Then("{string} should not be selected as the technician", async function (this: FrameworkWorld, name: string) {
  const selected = await new CrmBookJobPage(this.requirePage()).selectedTechnician();
  assert.ok(!selected.startsWith(name), `"${selected}" is still selected.`);
});

Then("the saved job should be assigned to {string}", async function (this: FrameworkWorld, name: string) {
  const member = await technician(this, name);
  const job = await eventually(() => jobByNumber(this.requireCrmSession(), this.requireCrmJobNumber()), (saved) => saved.techId === member.userId);
  assert.equal(job.techId, member.userId, `Job #${job.jobNumber} is assigned to ${job.techId}.`);
});

Then(
  /^"([^"]+)" should be (\d+) jobs? over its daily capacity (\d+) days from now$/,
  async function (this: FrameworkWorld, name: string, over: string, days: string) {
    const member = await technician(this, name);
    const day = await capacityOn(this, member.userId, crmDay(Number(days)).iso);
    assert.equal(day.remaining, -Number(over), `Forecast for the day: ${JSON.stringify(day)}`);
  }
);

// API-level capacity enforcement, using the client and address of a QA job booked earlier.

When(
  /^a QA job for (\d+) days from now is created for "([^"]+)" through the API (without|with) an override$/,
  { timeout: 60_000 },
  async function (this: FrameworkWorld, days: string, name: string, override: string) {
    const session = this.requireCrmSession();
    const member = await technician(this, name);
    const template = await latestQaJob(this);
    const day = crmDay(Number(days));
    const start = new Date(`${day.iso}T18:00:00Z`);
    this.crmApiResult = await crmGraphql(session, createJobMutation, {
      input: {
        clientId: template.client.clientId,
        serviceAreaId: template.serviceAreaId,
        jobTypeId: template.jobTypeId,
        jobSourceId: template.jobSourceId,
        franchiseeId: session.franchiseeId,
        description: "QASched API capacity check",
        techId: member.userId,
        timezone: template.timezone,
        schedule: {
          startTime: start.toISOString(),
          endTime: new Date(start.getTime() + 3_600_000).toISOString(),
          isScheduled: true,
          isAllDay: false
        },
        address: { ...template.address },
        jobStatus: "SUBMITTED",
        ...(override === "with" ? { overrideCapacity: true } : {})
      }
    });
  }
);

Then("the API should refuse it because the daily job assignment capacity is full", function (this: FrameworkWorld) {
  const result = this.crmApiResult as { data?: { createJob?: { job?: { jobNumber: number } } }; errors?: Array<{ message: string; extensions?: { metadata?: { code?: string } } }> };
  assert.equal(result.data?.createJob?.job?.jobNumber, undefined, `The API created job #${result.data?.createJob?.job?.jobNumber}.`);
  const messages = JSON.stringify(result.errors ?? result);
  assert.match(messages, /TECH_CAPACITY_EXCEEDED|daily job assignment (capacity|limit)/i, messages);
});

Then("the API should create the job", function (this: FrameworkWorld) {
  const result = this.crmApiResult as { data?: { createJob?: { job?: { jobNumber: number } } }; errors?: unknown };
  const jobNumber = result.data?.createJob?.job?.jobNumber;
  assert.ok(jobNumber, `The API did not create the job: ${JSON.stringify(result.errors ?? result)}`);
  this.crmJobNumber = jobNumber;
});

// The newest QA job this run booked through the UI, or the one in this scenario.
async function latestQaJob(world: FrameworkWorld) {
  if (world.crmJobNumber) {
    return jobByNumber(world.requireCrmSession(), world.crmJobNumber);
  }
  const booking = qaBooking(crmDay(5), "9:00 AM", "10:00 AM", "QASched TechB");
  world.crmJobNumber = await new CrmBookJobPage(world.requirePage()).book(booking);
  const job = await jobByNumber(world.requireCrmSession(), world.crmJobNumber);
  world.crmJobNumber = undefined;
  return job;
}

// Polls an API read until the condition holds (saves land a moment after the UI reacts).
async function eventually<T>(read: () => Promise<T>, done: (value: T) => boolean, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let value = await read();
  while (!done(value) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    value = await read();
  }
  return value;
}

// Job page

When("I open the job page", { timeout: 60_000 }, async function (this: FrameworkWorld) {
  await new CrmJobPage(this.requirePage()).openJob(this.requireCrmJobNumber());
});

When("I change the job status to {string}", { timeout: 60_000 }, async function (this: FrameworkWorld, status: string) {
  await new CrmJobPage(this.requirePage()).changeStatus(status);
});

When("I reassign the job to {string} on the job page", { timeout: 60_000 }, async function (this: FrameworkWorld, name: string) {
  await new CrmJobPage(this.requirePage()).assignTechnician(name);
});

Then("the saved job status should be {string}", async function (this: FrameworkWorld, status: string) {
  const job = await eventually(() => jobByNumber(this.requireCrmSession(), this.requireCrmJobNumber()), (saved) => saved.jobStatus === status);
  assert.equal(job.jobStatus, status);
});

// Schedule

When(
  /^I open the schedule in (Day|Week|Month) view on the job's date$/,
  { timeout: 60_000 },
  async function (this: FrameworkWorld, view: ScheduleView) {
    await new CrmSchedulePage(this.requirePage()).openOn(view, this.crmBooking!.day.iso);
  }
);

Then("the schedule should show the job", { timeout: 60_000 }, async function (this: FrameworkWorld) {
  const shown = await new CrmSchedulePage(this.requirePage()).showsJob(this.requireCrmJobNumber(), this.crmBooking!.lastName, this.crmBooking!.day.iso);
  assert.ok(shown, `Job #${this.crmJobNumber} (${this.crmBooking!.day.iso} ${this.crmBooking!.startTime}) is not on the schedule.`);
});

When(
  /^I drag the job (\d+) (hours?|days?) later on the schedule$/,
  { timeout: 60_000 },
  async function (this: FrameworkWorld, amount: string, unit: string) {
    const booking = this.crmBooking!;
    const duration = (Number(time24(booking.endTime).slice(0, 2)) - Number(time24(booking.startTime).slice(0, 2))) || 1;
    const hours = unit.startsWith("hour") ? Number(amount) : 0;
    const days = unit.startsWith("day") ? Number(amount) : 0;
    const page = this.requirePage();
    const saved = page.waitForResponse(
      (response) => response.url().includes("/graphql") && response.request().postData()?.includes("mutation UpdateJob") === true,
      { timeout: 15_000 }
    );
    await new CrmSchedulePage(page).dragJob(this.requireCrmJobNumber(), booking.lastName, hours, days, duration);
    // Some boards ask to confirm a reschedule; accept it if asked.
    const confirm = page.getByRole("button", { name: /^(Confirm|Reschedule|Update|Save|Yes)/ }).last();
    if (await confirm.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await confirm.click();
    }
    await saved.catch(() => undefined);
  }
);

Then(
  /^the saved job should start at (\d{1,2}:\d{2} [AP]M) (\d+) days from now$/,
  async function (this: FrameworkWorld, time: string, days: string) {
    const expected = `${crmDay(Number(days)).iso} ${time24(time)}`;
    const job = await eventually(
      () => jobByNumber(this.requireCrmSession(), this.requireCrmJobNumber()),
      (saved) => { const start = crmLocal(saved.schedule.startTime); return `${start.iso} ${start.time}` === expected; }
    );
    const start = crmLocal(job.schedule.startTime);
    assert.equal(`${start.iso} ${start.time}`, expected, "The drag did not reschedule the job.");
  }
);

// Live updates: a second signed-in browser keeps a screen open while the first changes a job.

async function openObserver(world: FrameworkWorld, route: string): Promise<Page> {
  const browser = await chromium.launch({ headless: environment.headless });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  world.crmObserver = { browser, page };
  const app = new CrmAppPage(page);
  await app.signInAs("admin");
  await app.open(route);
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(2_000);
  return page;
}

Given("a second browser shows the CRM dashboard for this week", { timeout: 90_000 }, async function (this: FrameworkWorld) {
  const page = await openObserver(this, "dashboard");
  this.crmObserverBaseline = await statistic(page, "Done").catch(() => NaN);
});

Given("a second browser shows the Job Statistics report for this week", { timeout: 90_000 }, async function (this: FrameworkWorld) {
  const page = await openObserver(this, "dashboard/reports/job-statistics-report");
  this.crmObserverBaseline = await statistic(page, "Jobs Completed").catch(() => NaN);
});

// The number shown above a statistic's label, e.g. "3" above "Jobs Completed".
async function statistic(page: Page, label: string): Promise<number> {
  const text = await page.getByText(label, { exact: true }).first().locator("xpath=..").innerText();
  return Number((text.match(/-?[\d,]+/) ?? ["NaN"])[0].replace(/,/g, ""));
}

Then(
  /^the second browser's (dashboard|Job Statistics) should count the job as (?:done|completed) within (\d+) seconds without reloading$/,
  { timeout: 60_000 },
  async function (this: FrameworkWorld, screen: string, seconds: string) {
    const observer = this.crmObserver!.page;
    let navigated = false;
    observer.on("framenavigated", (frame) => { if (frame === observer.mainFrame()) navigated = true; });
    const label = screen === "dashboard" ? "Done" : "Jobs Completed";
    const before = this.crmObserverBaseline ?? NaN;
    const deadline = Date.now() + Number(seconds) * 1000;
    let after = before;
    while (Date.now() < deadline) {
      after = await statistic(observer, label).catch(() => NaN);
      if (!Number.isNaN(after) && after !== before) break;
      await observer.waitForTimeout(500);
    }
    assert.equal(navigated, false, "The second browser reloaded.");
    assert.ok(after > before || (Number.isNaN(before) && !Number.isNaN(after)), `"${label}" stayed at ${before} for ${seconds} seconds after the job was marked Done.`);
  }
);

// Jobs list

When("I open the jobs list", { timeout: 60_000 }, async function (this: FrameworkWorld) {
  await new CrmJobsListPage(this.requirePage()).openList();
});

const sortFields: Record<string, (value: string) => string | number> = {
  "Job #": (value) => Number(value),
  Client: (value) => value.toLowerCase(),
  "Created At": (value) => new Date(value).getTime()
};

When(
  /^I sort the jobs list by "([^"]+)" (ascending|descending)$/,
  { timeout: 60_000 },
  async function (this: FrameworkWorld, column: string, direction: string) {
    await new CrmJobsListPage(this.requirePage()).sortBy(column, direction === "ascending" ? "Asc" : "Desc");
  }
);

Then(
  /^the jobs list should be sorted by "([^"]+)" (ascending|descending)$/,
  async function (this: FrameworkWorld, column: string, direction: string) {
    const values = (await new CrmJobsListPage(this.requirePage()).columnValues(column)).map(sortFields[column]);
    // Text sorts naturally ("cap 2" before "cap 11"), as the server does.
    const sorted = [...values].sort((a, b) =>
      typeof a === "string" && typeof b === "string" ? a.localeCompare(b, "en", { numeric: true }) : a < b ? -1 : a > b ? 1 : 0
    );
    if (direction === "descending") sorted.reverse();
    assert.deepEqual(values, sorted, `"${column}" is not ${direction} on the first page.`);
  }
);

When("I filter the jobs list by the {string} status", { timeout: 60_000 }, async function (this: FrameworkWorld, status: string) {
  await new CrmJobsListPage(this.requirePage()).showStatus(status);
});

Then("every job in the list should have the {string} status", async function (this: FrameworkWorld, status: string) {
  const values = await new CrmJobsListPage(this.requirePage()).columnValues("Status");
  const wrong = values.filter((value) => value.toUpperCase() !== status.toUpperCase());
  assert.deepEqual(wrong, [], `Rows with another status under "${status}".`);
});

Then("the list total should match the {string} count", async function (this: FrameworkWorld, status: string) {
  const list = new CrmJobsListPage(this.requirePage());
  assert.equal(list.latest()?.total, await list.statusCount(status), "The tab count and the list total differ.");
});

When(/^I filter the jobs list to jobs created "([^"]+)"$/, { timeout: 60_000 }, async function (this: FrameworkWorld, preset: string) {
  await new CrmJobsListPage(this.requirePage()).dateRange(preset, "By Time Created");
});

Then("every job in the list should have been created today", async function (this: FrameworkWorld) {
  const values = await new CrmJobsListPage(this.requirePage()).columnValues("Created At");
  // Created At shows in the browser's timezone; "Today" is the account's day.
  const today = [new Date().toLocaleDateString("en-US"), new Date().toLocaleDateString("en-US", { timeZone: "America/Los_Angeles" })];
  const other = values.filter((value) => !today.some((day) => value.startsWith(day)));
  assert.deepEqual(other, [], "Rows created on another day.");
});

Then("the jobs list should include the booked job", async function (this: FrameworkWorld) {
  const list = new CrmJobsListPage(this.requirePage());
  const numbers = list.latest()?.jobNumbers ?? [];
  assert.ok(numbers.includes(this.requireCrmJobNumber()) || (list.latest()?.total ?? 0) > numbers.length,
    `Job #${this.crmJobNumber} is not in the filtered list (${numbers.join(", ")}).`);
  if (!numbers.includes(this.requireCrmJobNumber())) {
    await list.search(String(this.requireCrmJobNumber()));
    assert.ok(list.latest()?.jobNumbers.includes(this.requireCrmJobNumber()), `Job #${this.crmJobNumber} is not in the filtered list.`);
  }
});

When("I search the jobs list for the job number", { timeout: 60_000 }, async function (this: FrameworkWorld) {
  await new CrmJobsListPage(this.requirePage()).search(String(this.requireCrmJobNumber()));
});

Then("the jobs list should show only the booked job", async function (this: FrameworkWorld) {
  const values = await new CrmJobsListPage(this.requirePage()).columnValues("Job #");
  assert.deepEqual(values, [String(this.requireCrmJobNumber())]);
});

When("I filter the jobs list by the technician {string}", { timeout: 60_000 }, async function (this: FrameworkWorld, name: string) {
  await new CrmJobsListPage(this.requirePage()).filterByTechnician(name);
});

Then("every job in the list should be assigned to {string}", async function (this: FrameworkWorld, name: string) {
  const values = await new CrmJobsListPage(this.requirePage()).columnValues("Tech");
  const other = values.filter((value) => value !== name);
  assert.deepEqual(other, [], `Rows assigned to someone other than ${name}.`);
});

Then("the jobs list should show {string} as the job's technician", { timeout: 60_000 }, async function (this: FrameworkWorld, name: string) {
  const list = new CrmJobsListPage(this.requirePage());
  await list.openList();
  await list.search(String(this.requireCrmJobNumber()));
  assert.deepEqual(await list.columnValues("Tech"), [name]);
});

Then("the jobs list should show the job as {string}", { timeout: 60_000 }, async function (this: FrameworkWorld, status: string) {
  const list = new CrmJobsListPage(this.requirePage());
  await list.openList();
  // Done and Cancelled jobs have no tab; they must drop out of the open tabs.
  const tab = { IN_PROGRESS: "In Progress", PENDING: "Pending", SUBMITTED: "Submitted" }[status];
  if (!tab) {
    await list.search(String(this.requireCrmJobNumber()));
    assert.equal(list.latest()?.jobNumbers.includes(this.requireCrmJobNumber()), false, `Job #${this.crmJobNumber} is still listed as Submitted.`);
    return;
  }
  await list.showStatus(tab);
  // Search matches substrings (phone numbers too), so look at this job's row only.
  await list.search(String(this.requireCrmJobNumber()));
  const numbers = await list.columnValues("Job #");
  const statuses = await list.columnValues("Status");
  const row = numbers.indexOf(String(this.requireCrmJobNumber()));
  assert.ok(row >= 0, `Job #${this.crmJobNumber} is not under the ${tab} tab.`);
  assert.equal(statuses[row].toUpperCase().replace(/\s+/g, "_"), status);
});
