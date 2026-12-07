import type { Page } from "playwright";

export class BrokerProfilePage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Profile", exact: true }).isVisible()) &&
      (await this.page.getByRole("heading", { name: "Profile details", exact: true }).isVisible())
    );
  }
}
