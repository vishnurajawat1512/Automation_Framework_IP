import type { Browser } from "webdriverio";
import { environment } from "../../config/environment";
import { appHomeReadyText } from "../pages/rent-savvy-app-navigation";
import { RentSavvyAppLoginPage } from "../pages/rent-savvy-app-login.page";
import { RentSavvyAppScreen } from "../pages/rent-savvy-app-screen";
import { RentSavvyAppLauncherComponent, type RentSavvyApp } from "./rent-savvy-app-launcher.component";

const loginScreenText = "Welcome, Savvy";
// The broker profile opens from an unlabelled header icon.
const brokerProfileIcon = [116 / 1080, 158 / 2400] as const;

// Every scenario signs in through the login form and signs out through the app afterwards.
export class RentSavvyAppSessionComponent extends RentSavvyAppScreen {
  private readonly launcher: RentSavvyAppLauncherComponent;

  constructor(driver: Browser) {
    super(driver);
    this.launcher = new RentSavvyAppLauncherComponent(driver);
  }

  async signIn(app: RentSavvyApp): Promise<void> {
    if (environment.keepAppsSignedIn) {
      await this.ensureSignedIn(app);
      return;
    }
    await this.launcher.launch(app);
    const landing = await this.waitForAnyText([loginScreenText, appHomeReadyText[app]], 60_000);
    if (landing !== loginScreenText) {
      await this.logOutFromHome(app);
    }
    await new RentSavvyAppLoginPage(this.driver).signInWithConfiguredAccount(app);
    await this.waitForAnyText([appHomeReadyText[app]], 60_000);
  }

  // Switches to the app as it was left; restarts it only if it is not on its home or login
  // screen, and signs in only if it is signed out.
  private async ensureSignedIn(app: RentSavvyApp): Promise<void> {
    await this.launcher.switchTo(app);
    let landing = await this.waitForAnyText([loginScreenText, appHomeReadyText[app]], 8_000).catch(() => undefined);
    if (!landing) {
      await this.launcher.launch(app);
      landing = await this.waitForAnyText([loginScreenText, appHomeReadyText[app]], 60_000);
    }
    if (landing === loginScreenText) {
      await new RentSavvyAppLoginPage(this.driver).signInWithConfiguredAccount(app);
      await this.waitForAnyText([appHomeReadyText[app]], 60_000);
    }
  }

  async logOut(app: RentSavvyApp): Promise<void> {
    await this.launcher.launch(app);
    const landing = await this.waitForAnyText([loginScreenText, appHomeReadyText[app]], 60_000);
    if (landing !== loginScreenText) {
      await this.logOutFromHome(app);
    }
  }

  private async logOutFromHome(app: RentSavvyApp): Promise<void> {
    if (app === "broker") {
      await this.tapAtScreenRatio(...brokerProfileIcon);
    } else {
      await this.tapDescription("Profile");
    }
    await this.waitForText("Personal Details");
    // Lift the row clear of the bottom navigation. The confirmation can take several seconds to
    // appear, so wait for it before tapping the row again (a second tap too soon is lost).
    await this.scrollLabelToUpperHalf("Logout");
    const confirmationOrLogin = async () =>
      (await this.isTextDisplayed("Confirm Logout")) || (await this.isTextDisplayed(loginScreenText));
    await this.driver.waitUntil(
      async () => {
        if (await confirmationOrLogin()) {
          return true;
        }
        await this.tapDescriptionStartingWith("Logout", 5_000).catch(() => undefined);
        return this.driver
          .waitUntil(confirmationOrLogin, { timeout: 8_000, interval: 500 })
          .then(() => true)
          .catch(() => false);
      },
      { timeout: 45_000, interval: 500, timeoutMsg: `The ${app} app did not ask to confirm the logout.` }
    );
    if (await this.isTextDisplayed("Confirm Logout")) {
      // The broker build of 2 Dec 2026 labels the confirm button "Log out" (was "Logout").
      const confirm = (await this.byDescription("Log out").isExisting()) ? "Log out" : "Logout";
      await this.tapDescription(confirm);
    }
    await this.waitForAnyText([loginScreenText], 30_000);
  }
}
