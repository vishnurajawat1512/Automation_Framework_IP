import type { Page } from "playwright";
import { environment } from "../../config/environment";
import type { CreatedBrokerProperty } from "./broker-add-property.page";

export class BrokerApplicationCreatePage {
  constructor(private readonly page: Page) {}

  async openForm(): Promise<void> {
    await this.page.goto(new URL("/ab-rnpl/create", environment.brokerBaseUrl).toString());
    await this.page.getByRole("heading", { name: "Tenant details", exact: true }).waitFor();
  }

  async isDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Rent Plan", exact: true }).isVisible()) &&
      (await this.page.getByRole("heading", { name: "Tenant details", exact: true }).isVisible())
    );
  }

  async tenantSelectionIsDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Tenant details", exact: true }).isVisible()) &&
      (await this.page.getByRole("textbox", { name: "Search by email" }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Next", exact: true }).isVisible())
    );
  }

  async selectTenantAndContinue(tenantEmail: string): Promise<void> {
    await this.page.getByRole("textbox", { name: "Search by email" }).fill(tenantEmail);
    await this.page.getByText(tenantEmail, { exact: true }).last().click();
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("textbox", { name: "Search by unit number" }).waitFor();
  }

  async propertySelectionIsDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("textbox", { name: "Search by unit number" }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Next", exact: true }).isVisible())
    );
  }

  async selectPropertyAndContinue(property: CreatedBrokerProperty): Promise<void> {
    await this.page
      .getByRole("textbox", { name: "Search by unit number" })
      .fill(property.unitNumber);
    await this.page.getByText(property.name, { exact: true }).click();
    const selectedPropertyText = await this.page.locator("main").innerText();
    if (!selectedPropertyText.includes(property.unitNumber)) {
      throw new Error("The selected Rent Plan property does not show the created unit number.");
    }
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("button", { name: "Custom", exact: true }).waitFor();
  }

  async rentPlanTermsAreDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Rent Plan", exact: true }).isVisible()) &&
      (await this.page.getByRole("heading", { name: "Plan Summary", exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Custom", exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Send To Tenant", exact: true }).isVisible())
    );
  }

  async selectCustomDiscount(): Promise<void> {
    await this.page.getByRole("button", { name: "Custom", exact: true }).click();
    await this.page.getByRole("textbox", { name: "Agreed rent with landlord" }).waitFor();
  }

  async customRentFieldIsDisplayed(): Promise<boolean> {
    return this.page.getByRole("textbox", { name: "Agreed rent with landlord" }).isVisible();
  }

  async enterAgreedRent(property: CreatedBrokerProperty, discountPercent: number): Promise<void> {
    if (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent >= 100) {
      throw new Error("The Rent Plan discount must be a percentage between 0 and 100.");
    }
    const agreedRent = property.annualRent * (1 - discountPercent / 100);
    await this.page
      .getByRole("textbox", { name: "Agreed rent with landlord" })
      .fill(String(agreedRent));
    await this.page.getByText(new RegExp(`off \\(${discountPercent}%\\)`)).waitFor();
  }

  async assertRentPlanSummary(
    property: CreatedBrokerProperty,
    discountPercent: number
  ): Promise<void> {
    const agreedRent = property.annualRent * (1 - discountPercent / 100);
    const mainText = await this.page.locator("main").innerText();
    const rentField = this.page.getByRole("textbox", { name: "Agreed rent with landlord" });
    const rentFieldIsVisible = await rentField.isVisible();
    const enteredRent = Number((await rentField.inputValue()).replaceAll(",", ""));
    const agreedRentIsDisplayed =
      Number.isFinite(enteredRent) && Math.abs(enteredRent - agreedRent) < 0.01;
    const discountIsDisplayed = mainText.includes(`off (${discountPercent}%)`);
    const summaryIsDisplayed = await this.page
      .getByRole("heading", { name: "Plan Summary", exact: true })
      .isVisible();
    if (!rentFieldIsVisible || !agreedRentIsDisplayed || !discountIsDisplayed || !summaryIsDisplayed) {
      throw new Error(
        `Rent Plan summary mismatch: rentFieldVisible=${rentFieldIsVisible}, ` +
          `agreedRentMatches=${agreedRentIsDisplayed}, discountDisplayed=${discountIsDisplayed}, ` +
          `summaryDisplayed=${summaryIsDisplayed}.`
      );
    }
  }

  async sendRentPlan(
    tenantEmail: string,
    property: CreatedBrokerProperty,
    discountPercent: number
  ): Promise<void> {
    const agreedRent = property.annualRent * (1 - discountPercent / 100);
    await this.page.getByRole("button", { name: "Send To Tenant", exact: true }).click();
    await this.page.getByRole("heading", { name: /Rent Plan sent to/ }).waitFor();
    const pageText = await this.page.locator("main").innerText();
    if (
      !pageText.includes(tenantEmail) ||
      !pageText.includes(agreedRent.toLocaleString("en-US"))
    ) {
      throw new Error("The Rent Plan sent confirmation did not match the tenant and agreed rent.");
    }
  }
}
