import { After, Before, Status, setDefaultTimeout, setWorldConstructor } from "@cucumber/cucumber";
import { chromium } from "playwright";
import { remote } from "webdriverio";
import { environment } from "../config/environment";
import { RentSavvyAppSessionComponent } from "../app/components/rent-savvy-app-session.component";
import { createApiClient } from "../utils/api-client";
import { FrameworkWorld } from "./world";

setWorldConstructor(FrameworkWorld);
// Sign-in and SPA navigation against the remote sandboxes regularly exceed Cucumber's 5s default.
setDefaultTimeout(60_000);

const knownFcmAlert =
  "FCM subscription was stuck. We have cleared it. Please refresh the page to try again.";

Before({ tags: "@ui" }, async function (this: FrameworkWorld) {
  this.browser = await chromium.launch({ headless: environment.headless });
  this.page = await this.browser.newPage();
  this.page.on("dialog", async (dialog) => {
    if (dialog.type() === "alert" && dialog.message() === knownFcmAlert) {
      await dialog.accept();
      return;
    }

    this.unexpectedBrowserDialogType = dialog.type();
    await dialog.dismiss();
  });
});

Before({ tags: "@rent-savvy-e2e" }, function (this: FrameworkWorld) {
  this.suppressSensitiveScreenshot = true;
});

Before({ tags: "@api" }, function (this: FrameworkWorld) {
  this.apiClient = createApiClient();
});

Before({ tags: "@android", timeout: 180_000 }, async function (this: FrameworkWorld, { pickle }) {
  const serverUrl = new URL(environment.appiumServerUrl);
  const capabilities: Record<string, string | number | boolean> = {
    platformName: "Android",
    "appium:automationName": "UiAutomator2",
    "appium:deviceName": environment.androidDeviceName,
    // The E2E polls the sandbox for minutes at a time, and a restarted UiAutomator2 server can be slow.
    "appium:newCommandTimeout": 600,
    "appium:uiautomator2ServerLaunchTimeout": 90_000
  };

  // Rent Savvy scenarios switch between the installed broker and tenant apps themselves,
  // so the session starts without an app and must never reset the installed builds.
  if (pickle.tags.some((tag) => tag.name === "@rent-savvy-app")) {
    capabilities["appium:noReset"] = true;
  } else {
    capabilities["appium:appPackage"] = environment.androidAppPackage;
    capabilities["appium:appActivity"] = environment.androidAppActivity;
  }

  if (environment.androidAppPath) {
    capabilities["appium:app"] = environment.androidAppPath;
  }
  if (environment.androidPlatformVersion) {
    capabilities["appium:platformVersion"] = environment.androidPlatformVersion;
  }

  this.appDriver = await remote({
    logLevel: "warn",
    protocol: serverUrl.protocol.replace(":", ""),
    hostname: serverUrl.hostname,
    port: Number(serverUrl.port || (serverUrl.protocol === "https:" ? 443 : 80)),
    path: serverUrl.pathname.replace(/\/$/, "") || "/",
    capabilities
  });
});

After(async function (this: FrameworkWorld, scenario) {
  try {
    if (scenario.result?.status === Status.FAILED) {
      if (this.page && !this.suppressSensitiveScreenshot) {
        await this.attach(await this.page.screenshot({ fullPage: true }), "image/png");
      }
      if (this.appDriver) {
        await this.attach(
          Buffer.from(await this.appDriver.takeScreenshot(), "base64"),
          "image/png"
        );
      }
    }
  } finally {
    if (this.crmObserver) {
      await this.crmObserver.browser.close();
    }
    if (this.browser) {
      await this.browser.close();
    }
    if (this.appDriver) {
      await this.appDriver.deleteSession();
    }
  }

  if (this.unexpectedBrowserDialogType) {
    throw new Error(
      `Unexpected browser ${this.unexpectedBrowserDialogType} dialog encountered during the UI scenario.`
    );
  }
});

// Defined after the general After hook so it runs first, while the Appium session is still open.
After({ tags: "@rent-savvy-app", timeout: 180_000 }, async function (this: FrameworkWorld) {
  if (!this.appDriver || environment.keepAppsSignedIn) {
    return;
  }
  const session = new RentSavvyAppSessionComponent(this.appDriver);
  for (const app of this.signedInApps) {
    try {
      await session.logOut(app);
    } catch (error) {
      // Clearing app data still leaves the app signed out if the in-app logout fails.
      this.log(`In-app logout of the ${app} app failed (${String(error)}); clearing its data instead.`);
      await this.appDriver.execute("mobile: clearApp", {
        appId: environment.rentSavvyApps[app].appPackage
      });
    }
  }
});
