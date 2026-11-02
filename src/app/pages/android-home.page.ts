import type { Browser } from "webdriverio";
import { AndroidMenuComponent } from "../components/android-menu.component";

export class AndroidHomePage {
  readonly menu: AndroidMenuComponent;

  constructor(private readonly driver: Browser) {
    this.menu = new AndroidMenuComponent(driver);
  }

  async openMenuItem(item: string): Promise<void> {
    await this.menu.open(item);
  }
}
