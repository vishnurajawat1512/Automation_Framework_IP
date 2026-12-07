import type { Browser } from "webdriverio";
import type { RentSavvyApp } from "../components/rent-savvy-app-launcher.component";

// Texts that only appear on each app's signed-in home screen; the greetings change with the time of day.
const homeScreenTexts: Record<RentSavvyApp, string[]> = {
  broker: ["Send a new rent plan", "Pipeline", "Properties"],
  tenant: ["My Home", "Payments", "Profile"]
};

export class RentSavvyAppHomePage {
  constructor(private readonly driver: Browser) {}

  async waitUntilDisplayed(app: RentSavvyApp): Promise<boolean> {
    try {
      await this.driver.waitUntil(
        async () => {
          for (const text of homeScreenTexts[app]) {
            if (!(await this.driver.$(`android=new UiSelector().textStartsWith("${text}")`).isDisplayed())) {
              return false;
            }
          }
          return true;
        },
        { timeout: 30_000, interval: 1_000 }
      );
      return true;
    } catch {
      return false;
    }
  }
}
