import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { LoginPage } from "../../ui/pages/login.page";
import { FrameworkWorld } from "../../support/world";

Given("I open the sign-in page", async function (this: FrameworkWorld) {
  await new LoginPage(this.requirePage()).open();
});

When(
  "I sign in with username {string} and password {string}",
  async function (this: FrameworkWorld, username: string, password: string) {
    await new LoginPage(this.requirePage()).signIn(username, password);
  }
);

Then(
  "the sign-in result should contain {string}",
  async function (this: FrameworkWorld, expectedMessage: string) {
    const actualMessage = await new LoginPage(this.requirePage()).flashMessage.text();
    assert.ok(
      actualMessage.includes(expectedMessage),
      `Expected sign-in message to contain "${expectedMessage}", received "${actualMessage}".`
    );
  }
);
