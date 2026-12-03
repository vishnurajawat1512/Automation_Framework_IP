import type { Page } from "playwright";

export class TenantLoginFormComponent {
  constructor(private readonly page: Page) {}

  async submit(username: string, password: string): Promise<void> {
    await this.page.locator("#username").fill(username);
    await this.page.locator("#password").fill(password);
    await this.page.locator('button[type="submit"]').click();
  }
}
