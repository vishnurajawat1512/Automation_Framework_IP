import type { Page } from "playwright";

export class BrokerEarningsPage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Earnings", exact: true }).first().isVisible()) &&
      (await this.page.getByRole("heading", { name: "Recent payments", exact: true }).isVisible())
    );
  }
}
