import assert from "node:assert/strict";
import { Given, Then, When, type DataTable } from "@cucumber/cucumber";
import { environment } from "../../config/environment";
import type { RentSavvyApp } from "../../app/components/rent-savvy-app-launcher.component";
import { RentSavvyAppSessionComponent } from "../../app/components/rent-savvy-app-session.component";
import { BrokerAppCalculatorPage } from "../../app/pages/broker-app-calculator.page";
import { appScreens } from "../../app/pages/rent-savvy-app-navigation";
import { RentSavvyAppScreen } from "../../app/pages/rent-savvy-app-screen";
import { FrameworkWorld } from "../../support/world";

function appScreen(world: FrameworkWorld): RentSavvyAppScreen {
  return new RentSavvyAppScreen(world.requireAppDriver());
}

function calculator(world: FrameworkWorld): BrokerAppCalculatorPage {
  return new BrokerAppCalculatorPage(world.requireAppDriver());
}

function tableTexts(table: DataTable): string[] {
  return table.raw().flat().map((text) => text.trim()).filter(Boolean);
}

// Screens render after navigation settles, so poll the visible labels before failing. Scrolled
// checks wait for the first label and then sweep the whole screen once.
async function assertScreenShows(world: FrameworkWorld, expected: string[], scroll: boolean) {
  const screen = appScreen(world);
  const awaited = scroll ? expected.slice(0, 1) : expected;
  await world
    .requireAppDriver()
    .waitUntil(async () => (await screen.missingTexts(awaited)).length === 0, {
      timeout: 20_000,
      interval: 1_000
    })
    .catch(() => undefined);
  const missing = await screen.missingTexts(expected, { scroll });
  assert.deepEqual(missing, [], `Missing on screen: ${missing.join(" | ")}`);
}

Given(
  "I am signed in to the Rent Savvy {string} app",
  // Signing in may first log out a session left behind, and the logout confirmation is slow.
  { timeout: 180_000 },
  async function (this: FrameworkWorld, app: RentSavvyApp) {
    this.suppressSensitiveScreenshot = true;
    // Always sign in through the login form; the After hook signs the app out again.
    this.signedInApps.add(app);
    await new RentSavvyAppSessionComponent(this.requireAppDriver()).signIn(app);
  }
);

When(
  "I open the {string} app {string} screen",
  async function (this: FrameworkWorld, app: RentSavvyApp, screenName: string) {
    const route = appScreens[app][screenName];
    assert.ok(route, `Unknown ${app} app screen "${screenName}".`);
    const screen = appScreen(this);
    await route.open(screen);
    await screen.waitForText(route.readyText);
  }
);

When("I tap {string} in the app", async function (this: FrameworkWorld, label: string) {
  const screen = appScreen(this);
  if (await screen.byDescription(label).isExisting()) {
    await screen.tapDescription(label);
  } else {
    await screen.tapDescriptionStartingWith(label);
  }
  await this.requireAppDriver().pause(1_000);
});

When(
  "I open the first app list item containing {string}",
  async function (this: FrameworkWorld, fragment: string) {
    await appScreen(this).tapDescriptionContaining(fragment);
  }
);

When(
  "I open the first app list item for the configured {string} account",
  async function (this: FrameworkWorld, app: RentSavvyApp) {
    const email = app === "broker" ? environment.brokerEmail : environment.tenantEmail;
    assert.ok(email, `Configure the ${app} email in .env.`);
    await appScreen(this).tapDescriptionContaining(email);
  }
);

When("I go back in the app", async function (this: FrameworkWorld) {
  await this.requireAppDriver().back();
});

Then("the app screen should show:", async function (this: FrameworkWorld, table: DataTable) {
  await assertScreenShows(this, tableTexts(table), false);
});

Then(
  "the app screen should show after scrolling:",
  async function (this: FrameworkWorld, table: DataTable) {
    await assertScreenShows(this, tableTexts(table), true);
  }
);

Then("the app screen should show {string}", async function (this: FrameworkWorld, text: string) {
  await appScreen(this).waitForText(text);
});

Then(
  "the app screen should show a label starting with {string}",
  async function (this: FrameworkWorld, prefix: string) {
    await appScreen(this).waitForAnyText([prefix]);
  }
);

Then(
  "the app screen should not show {string}",
  async function (this: FrameworkWorld, text: string) {
    assert.equal(await appScreen(this).isTextDisplayed(text), false, `"${text}" is still shown.`);
  }
);

Then(
  "no app text on the screen should contain {string} after scrolling",
  async function (this: FrameworkWorld, fragment: string) {
    const matches = (await appScreen(this).allTextsOnScreen()).filter((text) =>
      text.toLowerCase().includes(fragment.toLowerCase())
    );
    assert.deepEqual(matches, [], `Old text still shown: ${matches.join(" | ")}`);
  }
);

Then(
  "the app screen should show the configured {string} account email",
  async function (this: FrameworkWorld, app: RentSavvyApp) {
    const email = app === "broker" ? environment.brokerEmail : environment.tenantEmail;
    assert.ok(email, `Configure the ${app} email in .env.`);
    await appScreen(this).waitForText(email);
  }
);

Then(
  "the app controls should be available:",
  async function (this: FrameworkWorld, table: DataTable) {
    const screen = appScreen(this);
    const missing: string[] = [];
    for (const label of tableTexts(table)) {
      if (!(await screen.byDescriptionStartingWith(label).isExisting())) {
        missing.push(label);
      }
    }
    assert.deepEqual(missing, [], `Missing tappable controls: ${missing.join(" | ")}`);
  }
);

Then(
  "tapping {string} should open it outside the {string} app",
  async function (this: FrameworkWorld, label: string, app: RentSavvyApp) {
    const driver = this.requireAppDriver();
    const screen = appScreen(this);
    await screen.scrollToDescriptionContaining(label);
    await screen.tapDescriptionStartingWith(`${label},`);
    const appPackage = environment.rentSavvyApps[app].appPackage;
    await driver.waitUntil(async () => (await driver.getCurrentPackage()) !== appPackage, {
      timeout: 20_000,
      timeoutMsg: `"${label}" did not open outside the ${app} app.`
    });
    // Chrome may sit on its first-run screen; wait until the app is back in front before looking.
    await driver.activateApp(appPackage);
    await driver.waitUntil(async () => (await driver.getCurrentPackage()) === appPackage, {
      timeout: 20_000,
      timeoutMsg: `The ${app} app did not come back after opening "${label}".`
    });
    await screen.scrollToDescriptionContaining(label);
    await screen.waitForText(label);
  }
);

When(
  "I enter an annual listing price of {int} AED in the calculator",
  async function (this: FrameworkWorld, price: number) {
    await calculator(this).enterAnnualListingPrice(price);
  }
);

When(
  "I choose the {string} single payment discount",
  async function (this: FrameworkWorld, option: string) {
    await calculator(this).chooseDiscount(option);
  }
);

When("I switch off the single payment discount", async function (this: FrameworkWorld) {
  const page = calculator(this);
  if (await page.singlePaymentDiscountIsOn()) {
    await page.toggleSinglePaymentDiscount();
  }
  assert.equal(await page.singlePaymentDiscountIsOn(), false, "The discount toggle is still on.");
});

Then(
  "the landlord should receive {int} AED",
  async function (this: FrameworkWorld, expected: number) {
    assert.equal(await calculator(this).landlordReceives(), expected);
  }
);

Then(
  "the estimated monthly payment should be a valid range recorded as {string}",
  async function (this: FrameworkWorld, name: string) {
    const range = await calculator(this).estimatedMonthlyPayment();
    assert.ok(range.low > 0 && range.high > range.low, `Invalid monthly range ${JSON.stringify(range)}.`);
    this.appCalculatorEstimates[name] = range;
  }
);

Then(
  "the {string} monthly payment should be lower than the {string} monthly payment",
  async function (this: FrameworkWorld, lower: string, higher: string) {
    const [low, high] = [this.appCalculatorEstimates[lower], this.appCalculatorEstimates[higher]];
    assert.ok(low && high, `Record both "${lower}" and "${higher}" estimates first.`);
    assert.ok(
      low.low < high.low && low.high < high.high,
      `Expected ${JSON.stringify(low)} to be below ${JSON.stringify(high)}.`
    );
  }
);
