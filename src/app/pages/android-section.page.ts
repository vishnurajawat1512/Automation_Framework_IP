import type { Browser } from "webdriverio";

export class AndroidSectionPage {
  constructor(private readonly driver: Browser) {}

  async containsVisibleText(text: string): Promise<boolean> {
    return this.driver.$(`android=new UiSelector().text("${text}")`).isDisplayed();
  }
}
