import assert from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import { TenantAppRentPlanActivationPage } from "../../app/pages/tenant-app-rent-plan-activation.page";
import { FrameworkWorld } from "../../support/world";
import { checkTenantUiBaseline } from "../../utils/ui-baseline";

// UI text baselines for the tenant screens changed this sprint (see src/utils/ui-baseline.ts).

Then("the tenant {string} screen should match its UI baseline", { timeout: 120_000 }, async function (this: FrameworkWorld, screen: string) {
  await checkTenantUiBaseline(this, screen);
});

// Screens that a single step opens and completes (agreement, DDA, cheque, ...) are opened here from
// their home banner, checked together with the banner, and closed again so the step that follows
// starts from the home screen as usual.
Then(
  "the tenant {string} screen opened with {string} from the home banner {string} should match its UI baseline",
  { timeout: 300_000 },
  async function (this: FrameworkWorld, screen: string, action: string, prompt: string) {
    const page = new TenantAppRentPlanActivationPage(this.requireAppDriver());
    await page.waitForHomePrompt(prompt);
    await checkTenantUiBaseline(this, `${screen} home banner`, { scroll: false });
    await page.tapDescription(action);
    await this.requireAppDriver().waitUntil(async () => !(await page.isTextDisplayed(prompt)), {
      timeout: 30_000,
      timeoutMsg: `"${action}" on the home banner did not open the ${screen} screen.`
    });
    await this.requireAppDriver().pause(3_000);
    await checkTenantUiBaseline(this, screen);
    await this.requireAppDriver().back();
    await page.waitForAnyText(["My Homes"], 30_000);
  }
);

Then(
  "the tenant application details during {string} should match the UI baseline",
  { timeout: 120_000 },
  async function (this: FrameworkWorld, stage: string) {
    const page = new TenantAppRentPlanActivationPage(this.requireAppDriver());
    await page.byText("View Application").click();
    await page.waitForText("My Applications");
    await checkTenantUiBaseline(this, `Application details during ${stage}`);
    await this.requireAppDriver().back();
    await page.waitForAnyText(["My Homes"], 30_000);
  }
);

Then("every screen should match its UI baseline", function (this: FrameworkWorld) {
  const report = this.uiBaselineChecks.map(({ screen, missing, recorded, noBaseline }) =>
    recorded
      ? `REC ${screen}`
      : noBaseline
        ? `NEW ${screen} (no baseline yet: record with E2E_UI_BASELINE=record)`
        : `${missing.length ? "BAD" : "OK "} ${screen}${missing.length ? `\n      missing: ${missing.join(" | ")}` : ""}`
  );
  this.log(`UI baselines:\n${report.join("\n")}`);
  const failing = this.uiBaselineChecks.filter(({ missing, noBaseline }) => missing.length || noBaseline);
  assert.equal(failing.length, 0, `UI baselines:\n${report.join("\n")}`);
});
