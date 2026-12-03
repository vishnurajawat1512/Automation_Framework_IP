import type { Page } from "playwright";

export class BrokerPropertiesPage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Properties", exact: true }).isVisible()) &&
      (await this.page.getByRole("heading", { name: "Saved Properties", exact: true }).isVisible())
    );
  }
}
