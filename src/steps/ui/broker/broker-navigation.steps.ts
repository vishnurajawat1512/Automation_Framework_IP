import assert from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";
import { BrokerNavigationComponent, type BrokerRoute } from "../../../ui/components/broker-navigation.component";
import { BrokerAddPropertyPage } from "../../../ui/pages/broker-add-property.page";
import { BrokerApplicationCreatePage } from "../../../ui/pages/broker-application-create.page";
import { BrokerDashboardPage } from "../../../ui/pages/broker-dashboard.page";
import { BrokerDraftsPage } from "../../../ui/pages/broker-drafts.page";
import { BrokerEarningsPage } from "../../../ui/pages/broker-earnings.page";
import { BrokerPipelinePage } from "../../../ui/pages/broker-pipeline.page";
import { BrokerProfilePage } from "../../../ui/pages/broker-profile.page";
import { BrokerPropertiesPage } from "../../../ui/pages/broker-properties.page";
import { FrameworkWorld } from "../../../support/world";
import { eventually } from "../../../utils/wait";

When(
  "I navigate to broker route {string}",
  async function (this: FrameworkWorld, route: BrokerRoute) {
    await new BrokerNavigationComponent(this.requirePage()).open(route);
  }
);

Then(
  "the broker route {string} should be displayed",
  async function (this: FrameworkWorld, route: BrokerRoute) {
    const page = this.requirePage();
    assert.equal(new URL(page.url()).pathname, route.split("?")[0]);

    const routePages: Record<BrokerRoute, () => Promise<boolean>> = {
      "/ab-dashboard": () => new BrokerDashboardPage(page).isDisplayed(),
      "/ab-rnpl?pageNo=0&pageSize=10": () => new BrokerPipelinePage(page).isDisplayed(),
      "/ab-rnpl/drafts": () => new BrokerDraftsPage(page).isDisplayed(),
      "/ab-rnpl/create": () => new BrokerApplicationCreatePage(page).isDisplayed(),
      "/ab-properties?pageNo=0&pageSize=12": () => new BrokerPropertiesPage(page).isDisplayed(),
      "/ab-properties/add": () => new BrokerAddPropertyPage(page).isDisplayed(),
      "/ab-earnings": () => new BrokerEarningsPage(page).isDisplayed(),
      "/profile": () => new BrokerProfilePage(page).isDisplayed()
    };

    assert.ok(await eventually(routePages[route]), `Expected broker page for route "${route}".`);
  }
);
