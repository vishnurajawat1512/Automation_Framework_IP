import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { TenantLoginPage } from "../../../ui/pages/tenant-login.page";
import { TenantDashboardPage } from "../../../ui/pages/tenant-dashboard.page";
import {
  TenantNavigationComponent,
  type TenantRoute
} from "../../../ui/components/tenant-navigation.component";
import { TenantPaymentsPage } from "../../../ui/pages/tenant-payments.page";
import { TenantProfilePage, type TenantProfileSection } from "../../../ui/pages/tenant-profile.page";
import { FrameworkWorld } from "../../../support/world";
import { eventually } from "../../../utils/wait";

Given("I am signed in to the tenant app", async function (this: FrameworkWorld) {
  this.suppressSensitiveScreenshot = true;
  const loginPage = new TenantLoginPage(this.requirePage());
  await loginPage.open();
  await loginPage.signInWithConfiguredTenant();
});

When(
  "I navigate to tenant route {string}",
  async function (this: FrameworkWorld, route: TenantRoute) {
    await new TenantNavigationComponent(this.requirePage()).navigateTo(route);
  }
);

Then(
  "the tenant route {string} should be displayed",
  async function (this: FrameworkWorld, route: TenantRoute) {
    const page = this.requirePage();
    assert.equal(new URL(page.url()).pathname, route);

    const routeIsDisplayed =
      route === "/te-dashboard"
        ? () => new TenantDashboardPage(page).isDisplayed()
        : route === "/te-payments"
          ? () => new TenantPaymentsPage(page).isDisplayed()
          : () => page.getByRole("heading", { name: "Profile", exact: true }).isVisible();
    assert.ok(await eventually(routeIsDisplayed), `Expected tenant page for route "${route}".`);
  }
);

When(
  "I open the profile section {string}",
  async function (this: FrameworkWorld, section: TenantProfileSection) {
    await new TenantProfilePage(this.requirePage()).openSection(section);
  }
);

Then(
  "the profile section {string} should be displayed",
  async function (this: FrameworkWorld, section: TenantProfileSection) {
    const profilePage = new TenantProfilePage(this.requirePage());
    assert.ok(
      await eventually(() => profilePage.sectionIsDisplayed(section)),
      `Expected profile section "${section}".`
    );
  }
);
