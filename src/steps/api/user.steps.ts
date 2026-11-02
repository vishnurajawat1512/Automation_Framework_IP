import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { buildPayload } from "../../utils/payload-builder";
import { FrameworkWorld } from "../../support/world";

Given(
  "the API payload {string} is loaded",
  async function (this: FrameworkWorld, payloadName: string) {
    this.apiPayload = await buildPayload("users.json", payloadName);
  }
);

When(
  "I send a POST request to {string}",
  async function (this: FrameworkWorld, endpoint: string) {
    if (!this.apiPayload) {
      throw new Error("Load an API payload before sending the request.");
    }
    this.apiResponse = await this.requireApiClient().post(endpoint, this.apiPayload);
  }
);

Then(
  "the API response status should be {int}",
  function (this: FrameworkWorld, expectedStatus: number) {
    assert.equal(this.apiResponse?.status, expectedStatus);
  }
);

Then(
  "the API response body should include property {string}",
  function (this: FrameworkWorld, property: string) {
    const body = this.apiResponse?.data;
    assert.ok(body && typeof body === "object", "Expected an object response body.");
    assert.ok(property in body, `Expected API response body to include "${property}".`);
  }
);
