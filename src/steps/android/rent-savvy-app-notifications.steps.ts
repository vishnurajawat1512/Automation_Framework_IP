import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Given, Then, When, type DataTable } from "@cucumber/cucumber";
import { environment } from "../../config/environment";
import type { RentSavvyApp } from "../../app/components/rent-savvy-app-launcher.component";
import { RentSavvyAppScreen } from "../../app/pages/rent-savvy-app-screen";
import { deviceNotifications, notificationId, type DeviceNotification } from "../../utils/android-notifications";
import { FrameworkWorld } from "../../support/world";

// The tenant home bell has no accessibility label, so it is tapped by its share of the screen.
const tenantNotificationBell = [980 / 1080, 156 / 2400] as const;
const tenantHomeGreeting = "Hello";
// How long a journey checkpoint waits for a push notification to reach the emulator.
const notificationWaitMs = Number(process.env.E2E_NOTIFICATION_WAIT_MS || 60_000);

function appScreen(world: FrameworkWorld): RentSavvyAppScreen {
  return new RentSavvyAppScreen(world.requireAppDriver());
}

const describe = (notification: DeviceNotification) =>
  `"${notification.title}"${notification.text ? ` - ${notification.text}` : ""}`;

Given("I note the device notifications already shown", function (this: FrameworkWorld) {
  this.seenNotificationIds = new Set(deviceNotifications().map(notificationId));
});

// Journey checkpoints wait for the notification but never stop the journey; the last step of the
// scenario asserts every checkpoint, so a missing push still leaves the rest of the flow tested.
When(
  "I wait for a {string} app notification about {string}",
  { timeout: notificationWaitMs + 30_000 },
  async function (this: FrameworkWorld, app: RentSavvyApp, event: string) {
    const appPackage = environment.rentSavvyApps[app].appPackage;
    const deadline = Date.now() + notificationWaitMs;
    let arrived: DeviceNotification[] = [];
    while (Date.now() < deadline) {
      arrived = deviceNotifications(appPackage).filter((item) => !this.seenNotificationIds.has(notificationId(item)));
      if (arrived.length) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    }
    arrived.forEach((item) => this.seenNotificationIds.add(notificationId(item)));
    this.notificationCheckpoints.push({ app, event, notifications: arrived });
    this.log(
      `${app} notification after "${event}": ${arrived.length ? arrived.map(describe).join("; ") : `none within ${notificationWaitMs / 1000}s`}`
    );
  }
);

Then("the Rent Savvy apps should have notified about every checkpoint", function (this: FrameworkWorld) {
  const summary = this.notificationCheckpoints.map(
    ({ app, event, notifications }) =>
      `${app} / ${event}: ${notifications.length ? notifications.map(describe).join("; ") : "NO NOTIFICATION"}`
  );
  this.log(`Notifications during the journey:\n${summary.join("\n")}`);
  const missing = this.notificationCheckpoints.filter(({ notifications }) => !notifications.length);
  assert.deepEqual(
    missing.map(({ app, event }) => `${app} app after "${event}"`),
    [],
    `No push notification arrived on the device (within ${notificationWaitMs / 1000}s) for:\n${summary.join("\n")}`
  );
});

When("I tap the notification bell in the tenant app", async function (this: FrameworkWorld) {
  await appScreen(this).tapAtScreenRatio(...tenantNotificationBell);
});

Then("the tenant app should open the notifications screen", async function (this: FrameworkWorld) {
  const screen = appScreen(this);
  const opened = await this.requireAppDriver()
    .waitUntil(
      async () => !(await screen.textContaining(tenantHomeGreeting)) && (await screen.textContaining("Notification")) !== undefined,
      { timeout: 10_000, interval: 1_000 }
    )
    .then(() => true)
    .catch(() => false);
  assert.ok(opened, "Tapping the notification bell did not open a notifications screen; the home screen is still shown.");
});

// Rows near the bottom sit behind the floating tab bar, so lift the row before tapping it.
When("I open the tenant profile setting {string}", async function (this: FrameworkWorld, setting: string) {
  const screen = appScreen(this);
  await screen.scrollLabelToUpperHalf(setting);
  await screen.tapDescriptionStartingWith(`${setting},`);
});

Then(
  "the tenant app should leave the profile for the {string} screen",
  async function (this: FrameworkWorld, setting: string) {
    const screen = appScreen(this);
    const opened = await this.requireAppDriver()
      .waitUntil(async () => !(await screen.isTextDisplayed("General Settings")), { timeout: 10_000, interval: 1_000 })
      .then(() => true)
      .catch(() => false);
    assert.ok(opened, `Tapping "${setting}" in the profile did nothing; the profile is still shown.`);
  }
);

Then("the app notification switches should be on:", async function (this: FrameworkWorld, table: DataTable) {
  const screen = appScreen(this);
  const off: string[] = [];
  for (const label of table.raw().flat().map((text) => text.trim()).filter(Boolean)) {
    if (!(await screen.isSwitchOnNextTo(label))) {
      off.push(label);
    }
  }
  assert.deepEqual(off, [], `Notification switches that are off: ${off.join(", ")}`);
});

// Deep links: each push opens a page, named as in the notification sheets' "Opens" column. A page
// counts as opened when one of its labels shows (label prefixes, as on the screen).
const deepLinkPages: Record<RentSavvyApp, Record<string, string[]>> = {
  tenant: {
    "Application details": ["My Applications", "Track application"],
    "Terms and conditions": ["Review and accept the terms and conditions", "Terms and conditions"],
    "Offer details": ["Rent plan offer"],
    "Pay onboarding fee": ["Onboarding Fee Payment"],
    "Agreement review": ["Tenancy Agreement"],
    "DDA setup": ["Direct Debit Authority"],
    "Security cheque": ["Security Cheque"],
    "Approval documents": ["Sign Approval Documents"],
    "Landlord verification": ["Landlord Details"],
    "Updated landlord details": ["Landlord Details", "Tenancy Agreement"],
    "Transfer of funds to landlord": ["Transfer of funds to landlord"],
    "Pay first payment": ["First month's payment"],
    Home: ["My Homes"],
    Payments: ["Payments", "Monthly Payments"]
  },
  broker: {
    "Upload agreement": ["Upload tenancy agreement", "Upload Agreement"],
    Application: ["Application Details"],
    "Correct landlord details": ["Landlord details", "Update landlord details"],
    "Application, earnings": ["Application Details", "Earnings"],
    Earnings: ["Earnings"]
  }
};
const deepLinkWaitMs = 20_000;
// Pushes that follow a sandbox assessment (approval, offer) can take a few minutes.
const deepLinkPushWaitMs = Number(process.env.E2E_DEEP_LINK_WAIT_MS || 240_000);

// Each check is also appended to a file and printed, so results survive a run that stops early.
const deepLinkResultsFile = path.resolve(process.cwd(), "test-results/notification-deep-links.json");

function recordDeepLinkCheck(check: FrameworkWorld["deepLinkChecks"][number]): void {
  const entry = { ...check, checkedAt: new Date().toISOString() };
  const existing = existsSync(deepLinkResultsFile) ? (JSON.parse(readFileSync(deepLinkResultsFile, "utf8")) as unknown[]) : [];
  mkdirSync(path.dirname(deepLinkResultsFile), { recursive: true });
  writeFileSync(deepLinkResultsFile, `${JSON.stringify([...existing, entry], null, 2)}\n`);
  console.log(`[deep link] ${check.opened ? "OK " : "BAD"} ${check.app} "${check.title}" -> ${check.page}: ${check.landing}`);
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Waits for the push (title compared case-insensitively), sends the app to the background, taps
// the push in the shade and records where it lands.
// The app is relaunched afterwards so the journey continues from its home screen.
Then(
  "the {string} app should be notified {string} and the notification should open the {string} page",
  { timeout: 300_000 },
  async function (this: FrameworkWorld, app: RentSavvyApp, title: string, page: string) {
    const labels = deepLinkPages[app][page];
    assert.ok(labels, `Unknown ${app} deep link page "${page}".`);
    const driver = this.requireAppDriver();
    const appPackage = environment.rentSavvyApps[app].appPackage;
    // "{tenant}" in a broker title stands for the tenant's name (E2E_TENANT_NAME, else any name).
    const tenantName = environment.rentSavvyE2e.tenantName ? escapeRegex(environment.rentSavvyE2e.tenantName) : ".+";
    const pattern = new RegExp(`^${escapeRegex(title).replace("\\{tenant\\}", tenantName)}$`, "i");
    const matches = (item: DeviceNotification) => pattern.test(item.title);
    const deadline = Date.now() + deepLinkPushWaitMs;
    let push: DeviceNotification | undefined;
    while (!push && Date.now() < deadline) {
      push = deviceNotifications(appPackage).find((item) => matches(item) && !this.seenNotificationIds.has(notificationId(item)));
      if (!push) {
        await new Promise((resolve) => setTimeout(resolve, 3_000));
      }
    }
    this.notificationCheckpoints.push({ app, event: title, notifications: push ? [push] : [] });
    if (!push) {
      const check = { app, title, body: "", page, opened: false, landing: "no notification arrived" };
      this.deepLinkChecks.push(check);
      recordDeepLinkCheck(check);
      this.log(`${app}: no "${title}" notification arrived.`);
      return;
    }
    this.seenNotificationIds.add(notificationId(push));
    // Send the app to the background (force-stopping it would also remove its notifications).
    await driver.pressKeyCode(3);
    await driver.openNotifications();
    const item = driver.$(`android=new UiSelector().textMatches("(?i)${escapeRegex(push.title)}")`);
    const screen = appScreen(this);
    for (let swipe = 0; swipe < 5 && !(await item.isExisting()); swipe++) {
      await screen.scroll("down");
    }
    let landing = "";
    let opened = false;
    if (await item.isExisting()) {
      await item.click();
      opened = await screen
        .waitForAnyText(labels, deepLinkWaitMs)
        .then(() => true)
        .catch(() => false);
      landing = (await screen.visibleTexts()).slice(0, 8).join(" | ");
      await this.attach(Buffer.from(await driver.takeScreenshot(), "base64"), "image/png");
    } else {
      await driver.back();
      landing = "not found in the notification shade";
    }
    const check = { app, title: push.title, body: push.text, page, opened, landing };
    this.deepLinkChecks.push(check);
    recordDeepLinkCheck(check);
    this.log(`${app} "${push.title}" - ${push.text}\nexpected ${page}; ${opened ? "opened" : "landed on"}: ${landing}`);
    await driver.terminateApp(appPackage);
    await driver.activateApp(appPackage);
  }
);

Then("every notification should have opened its page", function (this: FrameworkWorld) {
  const report = this.deepLinkChecks.map(
    ({ app, title, page, opened, landing }) => `${opened ? "OK " : "BAD"} ${app} "${title}" -> ${page}${opened ? "" : ` (landed on: ${landing})`}`
  );
  this.log(`Notification deep links:\n${report.join("\n")}`);
  assert.ok(this.deepLinkChecks.length, "No notification deep links were checked.");
  assert.ok(this.deepLinkChecks.every(({ opened }) => opened), `Notification deep links:\n${report.join("\n")}`);
});

Then("the journey should have no other findings", function (this: FrameworkWorld) {
  assert.deepEqual(this.journeyFindings, [], `Findings during the journey:\n${this.journeyFindings.join("\n")}`);
});
