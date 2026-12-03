import type { Page } from "playwright";
import { access } from "node:fs/promises";
import { environment } from "../../config/environment";

export interface CreatedBrokerProperty {
  name: string;
  unitNumber: string;
  annualRent: number;
  propertyType: string;
  bedrooms: number;
}

export class BrokerAddPropertyPage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Add Property", exact: true }).isVisible()) &&
      (await this.page.getByRole("heading", { name: "Property details", exact: true }).isVisible())
    );
  }

  async openForm(): Promise<void> {
    await this.page.goto(new URL("/ab-properties/add", environment.brokerBaseUrl).toString());
    await this.page.getByRole("heading", { name: "Add Property", exact: true }).waitFor();
  }

  async enterPropertyDetails(
    propertyType: string,
    annualRent: number,
    bedrooms: number,
    propertyName: string
  ): Promise<CreatedBrokerProperty> {
    const { propertyAddress, propertyStreetName, propertyLandmark, propertyImagePath } =
      environment.rentSavvyE2e;
    if (!propertyAddress || !propertyStreetName || !propertyLandmark || !propertyImagePath) {
      throw new Error(
        "Set E2E_PROPERTY_ADDRESS, E2E_PROPERTY_STREET_NAME, E2E_PROPERTY_LANDMARK, and BROKER_PROPERTY_IMAGE_PATH in .env."
      );
    }
    await access(propertyImagePath);

    const baseName = propertyName.trim();
    if (!baseName) {
      throw new Error("A property name is required to create the sandbox property.");
    }
    const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
    const unitNumber = `QA${Date.now().toString().slice(-7)}`;
    const name = `${baseName} ${timestamp}`;
    await this.page.locator('input[name="buildingCommunityName"]').fill(propertyAddress);
    await this.page.locator('input[name="unitNumber"]').fill(unitNumber);
    await this.page.locator('input[name="listingPrice"]').fill(String(annualRent));
    await this.page.getByRole("button", { name: propertyType, exact: true }).click();
    await this.page.getByRole("button", { name: String(bedrooms), exact: true }).click();

    await this.page.getByRole("combobox").nth(0).click();
    await this.page.getByRole("option", { name: "Dubai", exact: true }).click();
    await this.page.getByRole("combobox").nth(1).click();
    await this.page.getByRole("option", { name: "Al Barsha", exact: true }).click();

    const additionalDetails = this.page.getByRole("button", { name: /Additional details/ });
    if ((await additionalDetails.getAttribute("aria-expanded")) !== "true") {
      await additionalDetails.click();
    }
    await this.page.getByRole("textbox", { name: "Enter property name" }).fill(name);
    await this.page.getByRole("textbox", { name: "Enter street name" }).fill(propertyStreetName);
    await this.page.getByRole("textbox", { name: "Enter landmark" }).fill(propertyLandmark);
    await this.page
      .getByRole("textbox", { name: "Enter description" })
      .fill("Synthetic sandbox property created by the Rent Savvy QA automation scenario.");
    await this.page.locator("#pictureList").setInputFiles(propertyImagePath);
    await this.page.getByRole("button", { name: "Remove file" }).waitFor();
    return { name, unitNumber, annualRent, propertyType, bedrooms };
  }

  async propertyDetailsMatch(property: CreatedBrokerProperty): Promise<boolean> {
    const listingPrice = await this.page.locator('input[name="listingPrice"]').inputValue();
    return (
      (await this.page.locator('input[name="buildingCommunityName"]').inputValue()) ===
        environment.rentSavvyE2e.propertyAddress &&
      (await this.page.locator('input[name="unitNumber"]').inputValue()) === property.unitNumber &&
      Number(listingPrice.replace(/[^\d.]/g, "")) === property.annualRent &&
      (await this.page.getByRole("textbox", { name: "Enter property name" }).inputValue()) ===
        property.name &&
      (await this.page.getByRole("textbox", { name: "Enter street name" }).inputValue()) ===
        environment.rentSavvyE2e.propertyStreetName &&
      (await this.page.getByRole("textbox", { name: "Enter landmark" }).inputValue()) ===
        environment.rentSavvyE2e.propertyLandmark &&
      (await this.page
        .getByRole("textbox", { name: "Enter description" })
        .inputValue()) ===
        "Synthetic sandbox property created by the Rent Savvy QA automation scenario." &&
      (await this.page.getByRole("button", { name: property.propertyType, exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: String(property.bedrooms), exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Remove file" }).isVisible())
    );
  }

  async saveProperty(): Promise<void> {
    await this.page.getByRole("button", { name: "Save Property", exact: true }).click();
    const continueWithoutImage = this.page.getByRole("button", { name: "Continue Without Image" });
    await continueWithoutImage.waitFor({ state: "visible", timeout: 10_000 });
  }

  async propertyImageConfirmationIsDisplayed(): Promise<boolean> {
    return this.page.getByRole("button", { name: "Continue Without Image", exact: true }).isVisible();
  }

  async continueWithoutImage(): Promise<void> {
    const continueWithoutImage = this.page.getByRole("button", {
      name: "Continue Without Image",
      exact: true
    });
    await continueWithoutImage.click();
    await continueWithoutImage.waitFor({ state: "hidden" });
    await this.page.getByRole("button", { name: "Okay", exact: true }).waitFor({
      state: "visible",
      timeout: 10_000
    });
  }

  async propertySavedConfirmationIsDisplayed(): Promise<boolean> {
    const bodyText = await this.page.locator("body").innerText();
    return (
      /property/i.test(bodyText) &&
      /saved|created|success/i.test(bodyText) &&
      (await this.page.getByRole("button", { name: "Okay", exact: true }).isVisible())
    );
  }

  async dismissPropertySavedConfirmation(): Promise<void> {
    await this.page.getByRole("button", { name: "Okay", exact: true }).click();
    await this.page.waitForURL((url) => url.pathname === "/ab-properties");
  }

  async propertyIsListed(name: string, unitNumber: string): Promise<boolean> {
    const propertyCard = this.page
      .getByRole("button", { name: `Property card ${name}` })
      .filter({ hasText: unitNumber });
    await propertyCard.waitFor({ state: "visible", timeout: 10_000 });
    return true;
  }
}
