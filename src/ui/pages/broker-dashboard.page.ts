import type { Page } from "playwright";

export class BrokerDashboardPage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return this.page.getByRole("heading", { name: "Overview of your Dashboard", exact: true }).isVisible();
  }
}
