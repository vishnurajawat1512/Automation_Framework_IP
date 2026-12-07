import type { Page } from "playwright";
import { TenantNavigationComponent } from "../components/tenant-navigation.component";

export type TenantProfileSection =
  | "Personal Details"
  | "Basic Details"
  | "Employment Details"
  | "Payment Methods";

export class TenantProfilePage {
  readonly navigation: TenantNavigationComponent;

  constructor(private readonly page: Page) {
    this.navigation = new TenantNavigationComponent(page);
  }

  async openSection(section: TenantProfileSection): Promise<void> {
    await this.navigation.navigateTo("/profile");
    await this.page.getByRole("button", { name: section, exact: true }).click();
  }

  async sectionIsDisplayed(section: TenantProfileSection): Promise<boolean> {
    if (section === "Payment Methods") {
      return this.page.getByRole("heading", { name: "Payment methods", exact: true }).isVisible();
    }

    const heading = section.replace("Details", "details");
    return this.page.getByText(heading, { exact: true }).isVisible();
  }
}
