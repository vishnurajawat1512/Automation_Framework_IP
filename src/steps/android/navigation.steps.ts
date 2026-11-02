import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { AndroidHomePage } from "../../app/pages/android-home.page";
import { AndroidSectionPage } from "../../app/pages/android-section.page";
import { FrameworkWorld } from "../../support/world";

Given("the Android app is running", function (this: FrameworkWorld) {
  this.requireAppDriver();
});

When(
  "I open the Android menu item {string}",
  async function (this: FrameworkWorld, menuItem: string) {
    await new AndroidHomePage(this.requireAppDriver()).openMenuItem(menuItem);
  }
);

Then(
  "the Android screen should display {string}",
  async function (this: FrameworkWorld, expectedTitle: string) {
    const isVisible = await new AndroidSectionPage(this.requireAppDriver()).containsVisibleText(
      expectedTitle
    );
    assert.ok(isVisible, `Expected Android screen to display "${expectedTitle}".`);
  }
);
