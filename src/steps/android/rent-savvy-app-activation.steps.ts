import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { chromium } from "playwright";
import { environment } from "../../config/environment";
import { BrokerAppTenancyAgreementPage } from "../../app/pages/broker-app-tenancy-agreement.page";
import {
  activationConsents,
  awaitingCountersignPrompt,
  TenantAppRentPlanActivationPage
} from "../../app/pages/tenant-app-rent-plan-activation.page";
import { UaePassAppPage } from "../../app/pages/uae-pass-app.page";
import { LandlordCountersignPage } from "../../ui/pages/landlord-countersign.page";
import { FrameworkWorld } from "../../support/world";
import {
  hasReachedStage,
  oldestApplicationAwaitingActivation,
  recordApplicationStage,
  type ApplicationStage
} from "../../utils/rent-savvy-app-state";
import { validatePdfFixture } from "../../utils/validate-pdf-fixture";

// Signing and activation, after the onboarding fee: the tenant signs the tenancy agreement with
// UAE PASS, the broker sends the landlord the countersigning link, the landlord signs on the web
// with UAE PASS, and the tenant accepts the remaining documents and pays the first month.

function activationPage(world: FrameworkWorld): TenantAppRentPlanActivationPage {
  return new TenantAppRentPlanActivationPage(world.requireAppDriver());
}

function landlordPage(world: FrameworkWorld): LandlordCountersignPage {
  return new LandlordCountersignPage(world.requirePage());
}

function uaePassSecrets(): { pin: string; signingPassword: string } {
  const { pin, signingPassword } = environment.rentSavvyE2e.uaePass;
  return { pin: pin!, signingPassword: signingPassword! };
}

// Stages already reached (from an earlier, interrupted run) pass without repeating them; returning
// "skipped" would skip the rest of the scenario.
function reached(world: FrameworkWorld, stage: ApplicationStage): boolean {
  return Boolean(world.continuedApplication && hasReachedStage(world.continuedApplication, stage));
}

async function recordStage(world: FrameworkWorld, stage: ApplicationStage): Promise<void> {
  const application = world.continuedApplication;
  if (application) {
    await recordApplicationStage(application.property.unitNumber, stage);
    application.stage = stage;
  }
}

function requireUnitNumber(world: FrameworkWorld): string {
  return world.requireBrokerAppProperty().unitNumber;
}

const landlordCorrectionOtp = "555555";

Given("corrected landlord details are configured for the sandbox", function () {
  const { name, iban } = environment.rentSavvyE2e.correctedLandlord;
  const normalizedIban = iban?.replaceAll(/\s/g, "").toUpperCase();
  assert.ok(name?.trim(), "Set E2E_CORRECTED_LANDLORD_NAME to the approved sandbox test name.");
  assert.match(
    normalizedIban ?? "",
    /^AE\d{21}$/,
    "Set E2E_CORRECTED_LANDLORD_IBAN to a complete UAE sandbox IBAN."
  );
});

Given("UAE PASS signing is configured", function () {
  const { uaePass, landlord } = environment.rentSavvyE2e;
  const missing = [
    ["UAE_PASS_PIN", uaePass.pin],
    ["UAE_PASS_SIGNING_PASSWORD", uaePass.signingPassword],
    ["UAE_PASS_LOGIN (or E2E_LANDLORD_EMAIL)", uaePass.login],
    ["E2E_LANDLORD_EMAIL_OTP", landlord.emailOtp],
    ["E2E_LANDLORD_IBAN", landlord.iban]
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
  assert.deepEqual(missing, [], `Set ${missing.join(", ")} for the signing scenario.`);
});

Given(
  "the oldest Rent Plan application with a paid onboarding fee is waiting to be signed",
  async function (this: FrameworkWorld) {
    const application = await oldestApplicationAwaitingActivation(environment.rentSavvyE2e.continueUnitNumber);
    this.continuedApplication = application;
    this.brokerAppProperty = application.property;
    this.appAgreedRent = application.agreedRent;
    this.log(`Signing and activating ${application.property.buildingName} (${application.property.unitNumber}), stage ${application.stage}.`);
  }
);

When(
  "I sign the tenancy agreement with UAE PASS in the tenant app",
  { timeout: 360_000 },
  async function (this: FrameworkWorld) {
    if (reached(this, "tenant-signed")) {
      this.log("Already done in an earlier run (tenant-signed).");
      return;
    }
    const { pin, signingPassword } = uaePassSecrets();
    const message = await activationPage(this).signTenancyAgreement(pin, signingPassword);
    assert.match(message, /You will be notified once the landlord countersigns the agreement/);
    await recordStage(this, "tenant-signed");
  }
);

Then("the tenant app should be waiting for the landlord to countersign", { timeout: 180_000 }, async function (this: FrameworkWorld) {
  if (reached(this, "landlord-signed")) {
    this.log("Already done in an earlier run (landlord-signed).");
    return;
  }
  await activationPage(this).waitForHomePrompt(awaitingCountersignPrompt);
});

When(
  "I notify the landlord to countersign from the broker app",
  { timeout: 300_000 },
  async function (this: FrameworkWorld) {
    if (reached(this, "landlord-signed")) {
      this.log("Already done in an earlier run (landlord-signed).");
      return;
    }
    const page = new BrokerAppTenancyAgreementPage(this.requireAppDriver());
    // Application Details can show the state from before the tenant signed; reopen until Notify shows.
    for (let attempt = 0; attempt < 3 && !this.landlordCountersignLink; attempt++) {
      await page.openInitiatedApplication(this.requireBrokerAppProperty().buildingName);
      if (await page.canNotifyLandlord()) {
        this.landlordCountersignLink = await page.notifyLandlord();
      } else {
        await this.requireAppDriver().back();
      }
    }
    assert.ok(this.landlordCountersignLink, "Application Details never offered Notify after the tenant signed.");
  }
);

Then("the broker app should show the landlord countersigning link", async function (this: FrameworkWorld) {
  if (reached(this, "landlord-signed")) {
    this.log("Already done in an earlier run (landlord-signed).");
    return;
  }
  const page = new BrokerAppTenancyAgreementPage(this.requireAppDriver());
  const property = this.requireBrokerAppProperty();
  assert.ok(await page.isTextDisplayed("Email sent to landlord."), "The broker app did not confirm the landlord email.");
  const message = await page.textContaining("has accepted the Rent Plan for");
  assert.ok(message?.includes(property.buildingName), "The landlord message does not name the property.");
  assert.ok(await page.isTextDisplayed("Signing takes 2 minutes via UAE PASS."), "The landlord message does not mention UAE PASS.");
  assert.equal(new URL(this.landlordCountersignLink!).hostname, new URL(environment.tenantBaseUrl).hostname);
  this.log(`Countersigning link: ${this.landlordCountersignLink}`);
});

When(
  "the landlord verifies their email on the countersigning page",
  { timeout: 180_000 },
  async function (this: FrameworkWorld) {
    if (reached(this, "landlord-signed")) {
      this.log("Already done in an earlier run (landlord-signed).");
      return;
    }
    // Android scenarios have no browser of their own; the After hook closes this one.
    this.browser = await chromium.launch({ headless: environment.headless });
    this.page = await this.browser.newPage({ viewport: { width: 1280, height: 900 } });
    const page = landlordPage(this);
    await page.open(this.landlordCountersignLink!);
    assert.match(await page.agreedRent(), /^X+/, "Deal details should be masked before the landlord verifies.");
    const sentTo = await page.verifyEmail(environment.rentSavvyE2e.landlord.emailOtp!);
    assert.ok(sentTo.includes(environment.rentSavvyE2e.landlord.email!), `The code went to the wrong address: ${sentTo}`);
    assert.equal(await page.agreedRent(), (this.appAgreedRent ?? 0).toLocaleString("en-US"));
  }
);

When(
  "the landlord signs the tenancy agreement with UAE PASS",
  { timeout: 420_000 },
  async function (this: FrameworkWorld) {
    if (reached(this, "landlord-signed")) {
      this.log("Already done in an earlier run (landlord-signed).");
      return;
    }
    const { landlord, uaePass } = environment.rentSavvyE2e;
    const { pin, signingPassword } = uaePassSecrets();
    const page = landlordPage(this);
    await page.openAgreementDocuments(landlord.iban!);
    const code = await page.startUaePassLogin(uaePass.login!);
    this.log(`UAE PASS web login code: ${code}`);
    await new UaePassAppPage(this.requireAppDriver()).approveLoginRequest(pin, code);
    const message = await page.signWithUaePass(signingPassword);
    this.log(message);
    await recordStage(this, "landlord-signed");
  }
);

Then("the countersigning page should confirm the agreement is signed", async function (this: FrameworkWorld) {
  if (!this.page) {
    this.log("Already done in an earlier run (landlord-signed).");
    return;
  }
  const text = await this.requirePage().locator("body").innerText();
  assert.match(text, /Thank you for completing the eSign process\. Your documents have been successfully signed\./);
});

When("I accept the Direct Debit Authority in the tenant app", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  this.log(await activationPage(this).acceptConsentStep(activationConsents.directDebit));
});

When("I accept the security cheque in the tenant app", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  this.log(await activationPage(this).acceptConsentStep(activationConsents.securityCheque));
});

// New tenant build: the approval documents are grouped under "I agree to all" (Approval documents,
// Offer to sell notice, Service contract) with an optional "receive as cash" choice left unticked.
When("I sign the approval documents in the tenant app", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  const page = activationPage(this);
  await page.waitForHomePrompt(activationConsents.approvalDocuments.prompt);
  await page.tapDescription(activationConsents.approvalDocuments.action);
  await page.waitForText(activationConsents.approvalDocuments.title);
  const missing = await page.missingTexts([
    "Sign your approval documents",
    "I agree to all",
    "I accept the Approval documents",
    "I accept the Offer to sell notice",
    "I accept the Service contract",
    "Receive my rent plan as cash instead of physical commodities",
    "Our banking partner applies your saved signature to these documents on your behalf."
  ]);
  assert.deepEqual(missing, [], `Missing on the approval documents: ${missing.join(" | ")}`);
  await page.ensureOptionChecked(activationConsents.approvalDocuments.consent);
  await page.tapDescription(activationConsents.approvalDocuments.accept);
  await page.waitForText(activationConsents.approvalDocuments.confirmation, 60_000);
  await page.tapDescription("Okay");
});

Then("the tenant app should show the landlord details for the agreement", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  const { landlord } = environment.rentSavvyE2e;
  const details = await activationPage(this).openLandlordDetails();
  assert.equal(details.name, `${landlord.firstName} ${landlord.lastName}`);
  // The IBAN is masked except its country code and last four digits.
  assert.ok(
    details.iban.startsWith(landlord.iban!.slice(0, 2)) && details.iban.endsWith(landlord.iban!.slice(-4)),
    `Landlord IBAN ${details.iban} does not match the IBAN the landlord entered.`
  );
});

When(
  "the tenant flags the landlord details as incorrect in the tenant app",
  { timeout: 120_000 },
  async function (this: FrameworkWorld) {
    await activationPage(this).flagLandlordDetailsIncorrect();
  }
);

When(
  "I ask the broker to request an update to the flagged landlord details",
  { timeout: 180_000 },
  async function (this: FrameworkWorld) {
    const link = await new BrokerAppTenancyAgreementPage(this.requireAppDriver())
      .requestLandlordDetailsUpdate(this.requireBrokerAppProperty().buildingName);
    const verificationUrl = new URL(link);
    assert.equal(
      verificationUrl.hostname,
      new URL(environment.tenantBaseUrl).hostname,
      "The landlord verification link must use the configured tenant sandbox host."
    );
    assert.equal(verificationUrl.pathname, "/landlord-verification");
    this.landlordVerificationLink = link;
  }
);

When(
  "I upload the updated tenancy agreement and notify the tenant from the broker app",
  { timeout: 180_000 },
  async function (this: FrameworkWorld) {
    const agreementPath = environment.rentSavvyE2e.tenancyAgreementPdfPath;
    await access(agreementPath);
    await validatePdfFixture(agreementPath, "E2E_TENANCY_AGREEMENT_PDF_PATH");
    await new BrokerAppTenancyAgreementPage(this.requireAppDriver())
      .uploadUpdatedLandlordAgreement(this.requireBrokerAppProperty().buildingName, agreementPath);
  }
);

When(
  "the landlord re-verifies the corrected details on the web",
  { timeout: 180_000 },
  async function (this: FrameworkWorld) {
    const { name, iban } = environment.rentSavvyE2e.correctedLandlord;
    assert.ok(this.landlordVerificationLink, "The broker app did not provide a landlord verification link.");
    assert.ok(name && iban, "Configure the approved corrected landlord name and IBAN before the run.");
    this.suppressSensitiveScreenshot = true;
    this.browser = await chromium.launch({ headless: environment.headless });
    this.page = await this.browser.newPage({ viewport: { width: 1280, height: 900 } });
    const page = landlordPage(this);
    await page.openLandlordVerification(this.landlordVerificationLink);
    await page.sendLandlordVerificationCode();
    await page.verifyLandlordCorrectionCode(landlordCorrectionOtp);
    await page.submitCorrectedLandlordDetails(name, iban);
    this.log("The landlord's corrected sandbox details were submitted successfully.");
  }
);

Then(
  "the tenant app should show the corrected landlord details for the agreement",
  async function (this: FrameworkWorld) {
    const { name, iban } = environment.rentSavvyE2e.correctedLandlord;
    assert.ok(name && iban, "Configure the approved corrected landlord name and IBAN before the run.");
    const details = await activationPage(this).openLandlordDetails();
    assert.equal(details.name, name);
    assert.ok(
      details.iban.startsWith(iban.slice(0, 2)) && details.iban.endsWith(iban.slice(-4)),
      "The displayed landlord IBAN does not match the configured sandbox fixture."
    );
  }
);

When("I confirm the landlord details in the tenant app", async function (this: FrameworkWorld) {
  await activationPage(this).confirmLandlordDetails();
});

When("I accept the transfer of funds to the landlord in the tenant app", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  this.log(await activationPage(this).acceptConsentStep(activationConsents.transferOfFunds));
});

Then("the tenant app should show the first month's payment split", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  const payment = await activationPage(this).openFirstMonthPayment();
  this.firstMonthPayment = payment;
  const { total, facilitationFee, rentPlanPayment, cardLabel, bankLabel } = payment;
  this.log(JSON.stringify(payment, null, 2));
  assert.ok(total > 0, "The first month's total is missing.");
  assert.ok(
    Math.abs(facilitationFee + rentPlanPayment - total) < 0.011,
    `Facilitation fee ${facilitationFee} + rent plan payment ${rentPlanPayment} should equal ${total}.`
  );
  assert.match(cardLabel, new RegExp(`\\*{4} ${environment.rentSavvyE2e.paymentCardLastFour}$`));
  assert.ok(bankLabel, "No bank is shown for the rent plan payment.");
});

// Paying is opt-in (E2E_ALLOW_FIRST_PAYMENT=true); otherwise these steps report as skipped.
When("I pay the first month in the tenant app", { timeout: 300_000 }, async function (this: FrameworkWorld) {
  if (!environment.rentSavvyE2e.allowFirstPayment) {
    return "skipped";
  }
  const paid = await activationPage(this).payFirstMonth(environment.rentSavvyE2e.leanAccount);
  assert.equal(paid, this.firstMonthPayment?.rentPlanPayment, "Lean transferred a different amount than the rent plan payment.");
});

Then("the tenant app should show the rent plan as active", { timeout: 240_000 }, async function (this: FrameworkWorld) {
  if (!environment.rentSavvyE2e.allowFirstPayment) {
    return "skipped";
  }
  const page = activationPage(this);
  const unitNumber = requireUnitNumber(this);
  await this.requireAppDriver().waitUntil(
    async () => {
      if (await page.isRentPlanActive(unitNumber)) {
        return true;
      }
      await page.scroll("up");
      await this.requireAppDriver().pause(3_000);
      return page.isRentPlanActive(unitNumber);
    },
    { timeout: 180_000, interval: 2_000, timeoutMsg: `The home screen never showed ${unitNumber} as Active.` }
  );
  await recordStage(this, "activated");
});
