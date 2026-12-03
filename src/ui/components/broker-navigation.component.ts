import type { Page } from "playwright";
import { environment } from "../../config/environment";

export type BrokerRoute =
  | "/ab-dashboard"
  | "/ab-rnpl?pageNo=0&pageSize=10"
  | "/ab-rnpl/drafts"
  | "/ab-rnpl/create"
  | "/ab-properties?pageNo=0&pageSize=12"
  | "/ab-properties/add"
  | "/ab-earnings"
  | "/profile";

export class BrokerNavigationComponent {
  constructor(private readonly page: Page) {}

  async open(route: BrokerRoute): Promise<void> {
    await this.page.goto(new URL(route, environment.brokerBaseUrl).toString());
    const pathname = route.split("?")[0];
    await this.page.waitForURL((url) => url.pathname === pathname);
  }
}
