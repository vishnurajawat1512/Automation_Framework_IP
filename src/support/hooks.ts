import { After, Before, Status, setWorldConstructor } from "@cucumber/cucumber";
import { chromium } from "playwright";
import { remote } from "webdriverio";
import { environment } from "../config/environment";
import { createApiClient } from "../utils/api-client";
import { FrameworkWorld } from "./world";

setWorldConstructor(FrameworkWorld);

Before({ tags: "@ui" }, async function (this: FrameworkWorld) {
  this.browser = await chromium.launch({ headless: environment.headless });
  this.page = await this.browser.newPage();
});

Before({ tags: "@api" }, function (this: FrameworkWorld) {
  this.apiClient = createApiClient();
});

Before({ tags: "@android" }, async function (this: FrameworkWorld) {
  const serverUrl = new URL(environment.appiumServerUrl);
  const capabilities: Record<string, string | number | boolean> = {
    platformName: "Android",
    "appium:automationName": "UiAutomator2",
    "appium:deviceName": environment.androidDeviceName,
    "appium:appPackage": environment.androidAppPackage,
    "appium:appActivity": environment.androidAppActivity,
    "appium:newCommandTimeout": 120
  };

  if (environment.androidAppPath) {
    capabilities["appium:app"] = environment.androidAppPath;
  }
  if (environment.androidPlatformVersion) {
    capabilities["appium:platformVersion"] = environment.androidPlatformVersion;
  }

  this.appDriver = await remote({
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
      if (this.page) {
        await this.attach(await this.page.screenshot({ fullPage: true }), "image/png");
      }
      if (this.appDriver) {
        await this.attach(Buffer.from(await this.appDriver.takeScreenshot(), "base64"), "image/png");
      }
    }
  } finally {
    if (this.browser) {
      await this.browser.close();
    }
    if (this.appDriver) {
      await this.appDriver.deleteSession();
    }
  }
});
