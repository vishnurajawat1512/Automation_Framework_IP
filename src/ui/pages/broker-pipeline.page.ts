import type { Page } from "playwright";

export class BrokerPipelinePage {
  constructor(private readonly page: Page) {}

  async isDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Pipeline", exact: true }).isVisible()) &&
      (await this.page.getByRole("heading", { name: "Rent plan applications", exact: true }).isVisible())
    );
  }
}
