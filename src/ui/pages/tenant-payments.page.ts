import type { Page } from "playwright";
import { TenantNavigationComponent } from "../components/tenant-navigation.component";

export class TenantPaymentsPage {
  readonly navigation: TenantNavigationComponent;

  constructor(private readonly page: Page) {
    this.navigation = new TenantNavigationComponent(page);
  }

  async isDisplayed(): Promise<boolean> {
    return this.page.getByRole("heading", { name: "Payments", exact: true }).isVisible();
  }
}
