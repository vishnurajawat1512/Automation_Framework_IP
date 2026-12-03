import type { Page } from "playwright";
import { environment } from "../../config/environment";
import { BrokerLoginFormComponent } from "../components/broker-login-form.component";

export class BrokerLoginPage {
  readonly form: BrokerLoginFormComponent;

  constructor(private readonly page: Page) {
    this.form = new BrokerLoginFormComponent(page);
  }

  async open(): Promise<void> {
    await this.page.goto(new URL("/login", environment.brokerBaseUrl).toString());
  }

  async signInWithConfiguredBroker(): Promise<void> {
    if (!environment.brokerEmail || !environment.brokerPassword) {
      throw new Error("Set BROKER_EMAIL and BROKER_PASSWORD in .env to run broker UI scenarios.");
    }

    await this.form.submit(environment.brokerEmail, environment.brokerPassword);
    await this.page.waitForURL((url) => url.pathname === "/ab-dashboard");
    await this.page
      .getByRole("heading", { name: "Overview of your Dashboard", exact: true })
      .waitFor({ state: "visible" });
  }
}
