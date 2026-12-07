import type { Browser } from "webdriverio";
import { environment } from "../../config/environment";
import type { RentSavvyApp } from "../components/rent-savvy-app-launcher.component";

// The broker and tenant React Native apps share the same sign-in form.
export class RentSavvyAppLoginPage {
  constructor(private readonly driver: Browser) {}

  async isDisplayed(): Promise<boolean> {
    return this.driver.$("~Sign In").isDisplayed();
  }

  async signInWithConfiguredAccount(app: RentSavvyApp): Promise<void> {
    const [email, password] =
      app === "broker"
        ? [environment.brokerEmail, environment.brokerPassword]
        : [environment.tenantEmail, environment.tenantPassword];
    if (!email || !password) {
      const prefix = app.toUpperCase();
      throw new Error(`Set ${prefix}_EMAIL and ${prefix}_PASSWORD in .env to run ${app} app scenarios.`);
    }

    await this.fillField("Enter email address", email);
    await this.fillField("Enter password", password);
    await this.driver.$("~Sign In").click();
  }

  // Typing re-renders the form, which can invalidate a field mid-request, so retry the lookup.
  private async fillField(hint: string, value: string): Promise<void> {
    await this.driver.waitUntil(
      async () => {
        try {
          const field = await this.driver.$(`//android.widget.EditText[@hint="${hint}"]`);
          await field.waitForDisplayed({ timeout: 5_000 });
          await field.setValue(value);
          return true;
        } catch {
          return false;
        }
      },
      { timeout: 30_000, interval: 1_000, timeoutMsg: `Could not fill the "${hint}" field.` }
    );
  }
}
