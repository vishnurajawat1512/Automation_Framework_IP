import type { Page } from "playwright";
import { environment } from "../../config/environment";
import { TenantNavigationComponent } from "../components/tenant-navigation.component";

export class TenantDashboardPage {
  readonly navigation: TenantNavigationComponent;

  constructor(private readonly page: Page) {
    this.navigation = new TenantNavigationComponent(page);
  }

  async isDisplayed(): Promise<boolean> {
    return this.page.getByRole("heading", { name: "Dashboard", exact: true }).isVisible();
  }

  async selectAssignedRentPlan(unitNumber: string, propertyName: string): Promise<void> {
    if (!(await this.isDisplayed())) {
      throw new Error("Sign in to the tenant dashboard before selecting an assigned Rent Plan.");
    }
    if (!unitNumber.trim() || !propertyName.trim()) {
      throw new Error("The newly assigned Rent Plan requires both a unit number and property name.");
    }

    const propertySelector = this.page.getByRole("main").getByRole("button").nth(1);
    await propertySelector.waitFor();
    if (
      !(await propertySelector.innerText())
        .toLocaleLowerCase()
        .includes(propertyName.toLocaleLowerCase())
    ) {
      await propertySelector.click();
    } else {
      await this.page.getByRole("button", { name: "Continue", exact: true }).waitFor();
      return;
    }

    const assignedProperty = this.page.getByRole("option").filter({ hasText: unitNumber });
    await assignedProperty.waitFor();
    if (!(await assignedProperty.innerText()).toLocaleLowerCase().includes(propertyName.toLocaleLowerCase())) {
      throw new Error("The selected unit option does not match the newly created property name.");
    }
    await assignedProperty.click();
    await this.page.getByRole("button", { name: "Continue", exact: true }).waitFor();
  }

  async assignedRentPlanIsDisplayed(): Promise<boolean> {
    const mainText = await this.page.locator("main").innerText();
    return (
      mainText.toLocaleLowerCase().includes("please continue your rent plan application") &&
      (await this.page.getByRole("button", { name: "Continue", exact: true }).isVisible())
    );
  }

  async continueAssignedRentPlan(): Promise<void> {
    if (!(await this.assignedRentPlanIsDisplayed())) {
      throw new Error("Select an assigned Rent Plan before continuing its application.");
    }

    await this.page.getByRole("button", { name: "Continue", exact: true }).click();
    await this.page.waitForURL((url) => url.pathname.startsWith("/update-rnpl-application/"));
    await this.page.getByRole("button", { name: "Next", exact: true }).waitFor();
  }

  async openApplication(applicationUrl: string): Promise<void> {
    if (!(await this.isDisplayed())) {
      throw new Error("Sign in to the tenant dashboard before opening a Rent Plan application.");
    }

    const targetUrl = new URL(applicationUrl);
    const tenantOrigin = new URL(environment.tenantBaseUrl).origin;
    if (targetUrl.origin !== tenantOrigin || !/^\/link\/[^/]+\/?$/.test(targetUrl.pathname)) {
      throw new Error(
        "The Rent Plan application URL is outside the configured tenant application route."
      );
    }

    await this.page.goto(targetUrl.toString());
    await this.page.getByRole("heading", { name: "OTPValidation!" }).waitFor();
    await this.page.getByText("Request OTP", { exact: true }).waitFor();
  }

  async isShowingApplicationFor(propertyName: string): Promise<boolean> {
    const applicationText = await this.page.locator("main").innerText();
    return applicationText.toLocaleLowerCase().includes(propertyName.toLocaleLowerCase());
  }
}
