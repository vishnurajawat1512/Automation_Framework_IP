import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import {
  RentSavvyAppLauncherComponent,
  type RentSavvyApp
} from "../../app/components/rent-savvy-app-launcher.component";
import { RentSavvyAppHomePage } from "../../app/pages/rent-savvy-app-home.page";
import { RentSavvyAppLoginPage } from "../../app/pages/rent-savvy-app-login.page";
import { FrameworkWorld } from "../../support/world";

Given(
  "the Rent Savvy {string} app is launched signed out",
  async function (this: FrameworkWorld, app: RentSavvyApp) {
    this.suppressSensitiveScreenshot = true;
    await new RentSavvyAppLauncherComponent(this.requireAppDriver()).launchSignedOut(app);
  }
);

When(
  "I sign in to the {string} app with the configured account",
  async function (this: FrameworkWorld, app: RentSavvyApp) {
    this.signedInApps.add(app);
    await new RentSavvyAppLoginPage(this.requireAppDriver()).signInWithConfiguredAccount(app);
  }
);

Then(
  "the {string} app home screen should be displayed",
  async function (this: FrameworkWorld, app: RentSavvyApp) {
    assert.ok(
      await new RentSavvyAppHomePage(this.requireAppDriver()).waitUntilDisplayed(app),
      `Expected the ${app} app home screen after signing in.`
    );
  }
);
