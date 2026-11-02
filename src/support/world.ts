import { World, type IWorldOptions } from "@cucumber/cucumber";
import type { Browser as PlaywrightBrowser, Page } from "playwright";
import type { Browser as AppiumBrowser } from "webdriverio";
import type { AxiosInstance, AxiosResponse } from "axios";

export class FrameworkWorld extends World {
  browser?: PlaywrightBrowser;
  page?: Page;
  appDriver?: AppiumBrowser;
  apiClient?: AxiosInstance;
  apiPayload?: Record<string, unknown>;
  apiResponse?: AxiosResponse<unknown>;

  constructor(options: IWorldOptions) {
    super(options);
  }

  requirePage(): Page {
    if (!this.page) {
      throw new Error("The browser page is not initialized. Check that the scenario has the @ui tag.");
    }
    return this.page;
  }

  requireAppDriver(): AppiumBrowser {
    if (!this.appDriver) {
      throw new Error("The Appium driver is not initialized. Check that the scenario has the @android tag.");
    }
    return this.appDriver;
  }

  requireApiClient(): AxiosInstance {
    if (!this.apiClient) {
      throw new Error("The API client is not initialized. Check that the scenario has the @api tag.");
    }
    return this.apiClient;
  }
}
