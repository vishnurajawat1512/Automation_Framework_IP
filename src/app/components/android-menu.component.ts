import type { Browser } from "webdriverio";

export class AndroidMenuComponent {
  constructor(private readonly driver: Browser) {}

  async open(item: string): Promise<void> {
    await this.driver.$(`android=new UiSelector().text("${item}")`).click();
  }
}
