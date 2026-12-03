import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { TenantLoginPage } from "../../../ui/pages/tenant-login.page";
import { FrameworkWorld } from "../../../support/world";

Given("I open the tenant sign-in page", async function (this: FrameworkWorld) {
  this.suppressSensitiveScreenshot = true;
  await new TenantLoginPage(this.requirePage()).open();
});

When("I sign in with the configured tenant account", async function (this: FrameworkWorld) {
  await new TenantLoginPage(this.requirePage()).signInWithConfiguredTenant();
});

Then("the tenant dashboard should be displayed", async function (this: FrameworkWorld) {
  assert.equal(new URL(this.requirePage().url()).pathname, "/te-dashboard");
  assert.ok(await this.requirePage().getByRole("heading", { name: "Dashboard", exact: true }).isVisible());
});
