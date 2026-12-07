import type { Page } from "playwright";

export class BrokerLoginFormComponent {
  constructor(private readonly page: Page) {}

  async submit(email: string, password: string): Promise<void> {
    await this.page.locator('input[name="username"]').fill(email);
    await this.page.locator('input[name="password"]').fill(password);
    await this.page.locator('button[type="submit"]').click();
  }
}
