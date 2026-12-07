import { AppDropdownComponent, optionsBelow } from "../components/app-dropdown.component";
import { RentSavvyAppScreen } from "./rent-savvy-app-screen";

export interface BrokerAppProperty {
  buildingName: string;
  unitNumber: string;
  propertyType: string;
  bedrooms: number;
  emirate: string;
  area: string;
  annualRent: number;
}

const emirates = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah"
] as const;

export function formatAed(amount: number, fractionDigits = 0): string {
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits
  });
}

export class BrokerAppRentPlanPage extends RentSavvyAppScreen {
  // The Create New / drafts chooser only appears when the broker has drafts; otherwise the
  // client details form opens directly.
  async openNewRentPlan(): Promise<void> {
    await this.tapDescriptionStartingWith("Send a");
    if ((await this.waitForAnyText(["Create New", "Client details"])) === "Create New") {
      await this.tapDescription("Create New");
    }
    await this.waitForText("Client details");
  }

  // Entering a registered tenant's email fills in their phone number and name once the field blurs.
  async enterRegisteredTenant(email: string): Promise<void> {
    await this.tapDescription("Email");
    const emailField = this.driver.$("//android.widget.EditText[@focused='true']");
    await emailField.waitForExist({ timeout: 10_000 });
    await emailField.setValue(email);
    // Since broker build of 2 Dec 2026 the phone field's label includes its country code ("+971, Phone Number").
    await this.tapDescriptionContaining("Phone Number");
    await this.driver.waitUntil(
      async () => {
        const values = await this.driver.$$("//android.widget.EditText").map((field) => field.getText());
        return values.filter((value) => value.trim()).length >= 3;
      },
      {
        timeout: 20_000,
        interval: 500,
        timeoutMsg: `The tenant details were not filled in for ${email}; is it a registered tenant?`
      }
    );
    await this.hideKeyboard();
  }

  async clientDetailsAreFilled(email: string): Promise<boolean> {
    return (await this.driver.$(`//android.widget.EditText[@text="${email}"]`).isExisting());
  }

  async continueToPropertyDetails(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Property details");
  }

  async addPropertyManually(property: BrokerAppProperty): Promise<void> {
    await this.tapDescriptionStartingWith("Did not find the property?");
    await this.tapDescription("Enter Manually");
    await this.waitForText("Please fill all the mandatory details");

    await this.fillByHint("Enter building name", property.buildingName);
    await this.fillByHint("Enter unit number", property.unitNumber);
    await this.hideKeyboard();
    await this.tapDescription(property.propertyType);
    await this.tapDescription(property.bedrooms >= 6 ? "6+" : String(property.bedrooms));
    await new AppDropdownComponent(this.driver, "Emirate *").select(
      property.emirate,
      optionsBelow(emirates, 78, 112)
    );
    await new AppDropdownComponent(this.driver, "Area *").search(property.area);
    await this.fillByHint("Enter as advertised", String(property.annualRent));
    await this.hideKeyboard();
  }

  async propertyFormMatches(property: BrokerAppProperty): Promise<string[]> {
    const mismatches: string[] = [];
    const checks: Array<[string, string, string]> = [
      ["Building / Community Name *", "Enter building name", property.buildingName],
      ["Unit Number *", "Enter unit number", property.unitNumber],
      ["Annual Listing Price *", "Enter as advertised", formatAed(property.annualRent)]
    ];
    await this.scrollToTop();
    for (const [label, hint, expected] of checks) {
      await this.scrollToText(label);
      const actual = await this.byHint(hint).getText();
      if (actual !== expected) {
        mismatches.push(`${hint}: expected "${expected}", found "${actual}"`);
      }
    }
    for (const [label, expected] of [
      ["Emirate *", property.emirate],
      ["Area *", property.area]
    ] as const) {
      await this.scrollToText(label);
      const actual = await new AppDropdownComponent(this.driver, label).selectedValue();
      if (actual !== expected) {
        mismatches.push(`${label}: expected "${expected}", found "${actual}"`);
      }
    }
    return mismatches;
  }

  async saveProperty(): Promise<void> {
    await this.tapDescription("Add Property");
    await this.waitForText("Add a property photo?");
  }

  async continueWithoutImage(): Promise<void> {
    await this.tapDescription("Continue Without Image");
    await this.waitForText("Change");
  }

  async continueToPaymentDetails(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Plan Summary");
  }

  async selectCustomDiscount(annualRent: number, discountPercent: number): Promise<number> {
    const agreedRent = Math.round(annualRent * (1 - discountPercent / 100));
    await this.tapDescription("Custom");
    await this.fillByHint("0.00", String(agreedRent));
    await this.hideKeyboard();
    await this.waitForText(`${formatAed(annualRent - agreedRent)} off (${discountPercent}%)`);
    return agreedRent;
  }

  async sendToTenant(): Promise<void> {
    await this.tapDescription("Send To Tenant");
    await this.waitForAnyText(["Rent Plan sent to"], 60_000);
  }
}
