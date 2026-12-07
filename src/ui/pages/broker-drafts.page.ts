import type { Page } from "playwright";

export class BrokerDraftsPage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return this.page.getByRole("heading", { name: "Draft applications", exact: true }).first().isVisible();
  }
}
