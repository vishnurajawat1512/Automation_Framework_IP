import type { Page } from "playwright";

export type TenantRoute = "/te-dashboard" | "/te-payments" | "/profile";

export class TenantNavigationComponent {
  constructor(private readonly page: Page) {}

  async navigateTo(route: TenantRoute): Promise<void> {
    const link = this.page.locator(`aside nav a[href="${route}"]`);
    if (!(await link.isVisible())) {
      await this.page.getByRole("button", { name: "Open menu" }).click();
    }
    await link.click();
    await this.page.waitForURL((url) => url.pathname === route);
  }
}
