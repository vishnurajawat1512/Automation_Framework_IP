import type { Browser } from "webdriverio";
import { environment } from "../../config/environment";

export type RentSavvyApp = keyof typeof environment.rentSavvyApps;

export class RentSavvyAppLauncherComponent {
  constructor(private readonly driver: Browser) {}

  // Both apps persist their session, so clearing app data is the only reliable way to reach
  // the sign-in form. The install is kept; notification permission is re-granted so the
  // system prompt cannot cover the app.
  async launchSignedOut(app: RentSavvyApp): Promise<void> {
    const { appPackage } = environment.rentSavvyApps[app];
    await this.driver.execute("mobile: clearApp", { appId: appPackage });
    await this.driver.execute("mobile: changePermissions", {
      appPackage,
      permissions: ["android.permission.POST_NOTIFICATIONS"],
      action: "grant"
    });
    await this.launch(app);
  }

  // Brings the app to the front as it was left, without restarting it.
  async switchTo(app: RentSavvyApp): Promise<void> {
    const { appPackage } = environment.rentSavvyApps[app];
    await this.driver.activateApp(appPackage);
    await this.waitForForeground(app);
  }

  async launch(app: RentSavvyApp): Promise<void> {
    const { appPackage } = environment.rentSavvyApps[app];
    await this.driver.terminateApp(appPackage);
    await this.driver.activateApp(appPackage);
    await this.waitForForeground(app);
  }

  private async waitForForeground(app: RentSavvyApp): Promise<void> {
    const { appPackage } = environment.rentSavvyApps[app];
    await this.driver.waitUntil(
      async () => (await this.driver.getCurrentPackage()) === appPackage,
      { timeout: 20_000, timeoutMsg: `The ${app} app (${appPackage}) did not come to the foreground.` }
    );
  }
}
