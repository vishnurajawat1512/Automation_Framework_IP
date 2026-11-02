import type { Page } from "playwright";

export class FlashMessageComponent {
  constructor(private readonly page: Page) {}

  async text(): Promise<string> {
    return (await this.page.locator("#flash").innerText()).trim();
  }
}
