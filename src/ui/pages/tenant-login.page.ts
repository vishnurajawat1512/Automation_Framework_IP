import type { Page } from "playwright";
import { environment } from "../../config/environment";
import { TenantLoginFormComponent } from "../components/tenant-login-form.component";

export class TenantLoginPage {
  readonly form: TenantLoginFormComponent;

  constructor(private readonly page: Page) {
    this.form = new TenantLoginFormComponent(page);
  }

  async open(): Promise<void> {
    await this.page.goto(new URL("/login", environment.tenantBaseUrl).toString(), {
      timeout: 60_000,
      waitUntil: "domcontentloaded"
    });
  }

  async signInWithConfiguredTenant(): Promise<void> {
    if (!environment.tenantEmail || !environment.tenantPassword) {
      throw new Error("Set TENANT_EMAIL and TENANT_PASSWORD in .env to run tenant UI scenarios.");
    }
    await this.signIn(environment.tenantEmail, environment.tenantPassword);
    await this.page.waitForURL((url) => url.pathname === "/te-dashboard");
    await this.page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor({ state: "visible" });
  }

  async signIn(username: string, password: string): Promise<void> {
    await this.form.submit(username, password);
  }
}
