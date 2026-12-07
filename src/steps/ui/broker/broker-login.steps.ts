import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { BrokerLoginPage } from "../../../ui/pages/broker-login.page";
import { BrokerDashboardPage } from "../../../ui/pages/broker-dashboard.page";
import { FrameworkWorld } from "../../../support/world";

Given("I open the broker sign-in page", async function (this: FrameworkWorld) {
  this.suppressSensitiveScreenshot = true;
  await new BrokerLoginPage(this.requirePage()).open();
});

When(
  "I sign in with the configured broker account",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await new BrokerLoginPage(this.requirePage()).signInWithConfiguredBroker();
  }
);

Given("I am signed in to the broker app", async function (this: FrameworkWorld) {
  this.suppressSensitiveScreenshot = true;
  const loginPage = new BrokerLoginPage(this.requirePage());
  await loginPage.open();
  await loginPage.signInWithConfiguredBroker();
});

Then("the broker dashboard should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await new BrokerDashboardPage(this.requirePage()).isDisplayed());
});
