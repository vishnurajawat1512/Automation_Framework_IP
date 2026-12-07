import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { environment } from "../../config/environment";
import { RentSavvyAppLauncherComponent } from "../../app/components/rent-savvy-app-launcher.component";
import { BrokerAppRentPlanPage, formatAed } from "../../app/pages/broker-app-rent-plan.page";
import { BrokerAppTenancyAgreementPage } from "../../app/pages/broker-app-tenancy-agreement.page";
import { TenantAppRentPlanApplicationPage } from "../../app/pages/tenant-app-rent-plan-application.page";
import { FrameworkWorld } from "../../support/world";
import { checkTenantUiBaseline } from "../../utils/ui-baseline";
import {
  hasReachedStage,
  oldestApplicationAwaitingContinuation,
  recordApplicationStage,
  saveSubmittedApplication,
  type ApplicationStage
} from "../../utils/rent-savvy-app-state";

// Tenant build 1.0.0 (9) renamed the offer screen ("Offer Details" before).
const offerTitle = "Rent plan offer";
const firstPaymentHigherLink = "Why is my first payment higher?";
// "…and Ruya Bank's key facts statement." until the tenant build of 2 Dec 2026.
const offerKeyFactsConsent = "I agree to the rent plan terms and ruya's key facts statement.";

function rentPlanPage(world: FrameworkWorld): BrokerAppRentPlanPage {
  return new BrokerAppRentPlanPage(world.requireAppDriver());
}

function applicationPage(world: FrameworkWorld): TenantAppRentPlanApplicationPage {
  return new TenantAppRentPlanApplicationPage(world.requireAppDriver());
}

// The sandbox processes submissions asynchronously; allow for its approval timeout.
const approvalStepTimeout = environment.rentSavvyE2e.approvalTimeoutMs + 120_000;

async function recordStage(world: FrameworkWorld, stage: ApplicationStage): Promise<void> {
  const application = world.continuedApplication;
  if (application) {
    await recordApplicationStage(application.property.unitNumber, stage);
    application.stage = stage;
  }
}

async function relaunchTenantApp(world: FrameworkWorld): Promise<void> {
  await new RentSavvyAppLauncherComponent(world.requireAppDriver()).launch("tenant");
  await applicationPage(world).waitForAnyText(["My Home"], 60_000);
}

async function assertShows(page: { missingTexts: (texts: string[], options?: { scroll?: boolean }) => Promise<string[]> }, texts: string[], scroll = false) {
  const missing = await page.missingTexts(texts, { scroll });
  assert.deepEqual(missing, [], `Missing on screen: ${missing.join(" | ")}`);
}

// Broker app

When("I start a new Rent Plan in the broker app", async function (this: FrameworkWorld) {
  await rentPlanPage(this).openNewRentPlan();
});

Then(
  "the broker app should show the Rent Plan client details form",
  async function (this: FrameworkWorld) {
    const page = rentPlanPage(this);
    await assertShows(page, ["New Rent Plan", "Client details", "Earn at least", "Enter details", "What happens next?"]);
    for (const control of ["Choose from contacts", "Email", "Full Name", "Next"]) {
      assert.ok(await page.byDescription(control).isExisting(), `Missing control "${control}".`);
    }
    // The phone field's label carries the country code, e.g. "+971, Phone Number".
    assert.ok(await page.byDescriptionContaining("Phone Number").isExisting(), 'Missing control "Phone Number".');
  }
);

When("I enter the configured tenant as the Rent Plan client", async function (this: FrameworkWorld) {
  await rentPlanPage(this).enterRegisteredTenant(environment.tenantEmail!);
});

Then(
  "the client details should be filled in for the configured tenant",
  async function (this: FrameworkWorld) {
    assert.ok(await rentPlanPage(this).clientDetailsAreFilled(environment.tenantEmail!));
  }
);

When("I continue to the Rent Plan property details", async function (this: FrameworkWorld) {
  const page = rentPlanPage(this);
  await page.continueToPropertyDetails();
  await assertShows(page, ["My Properties", "Paste Link", "Browse Property List", "Did not find the property?", "Add property"]);
});

When(
  "I add a new {string} property named {string} with {int} bedrooms in {string}, {string} at {int} AED in the broker app",
  async function (
    this: FrameworkWorld,
    propertyType: string,
    buildingName: string,
    bedrooms: number,
    area: string,
    emirate: string,
    annualRent: number
  ) {
    const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
    this.brokerAppProperty = {
      buildingName: `${buildingName} ${timestamp}`,
      unitNumber: `QA${Date.now().toString().slice(-7)}`,
      propertyType,
      bedrooms,
      emirate,
      area,
      annualRent
    };
    await rentPlanPage(this).addPropertyManually(this.brokerAppProperty);
  }
);

Then("the broker app property form should show the entered details", async function (this: FrameworkWorld) {
  const mismatches = await rentPlanPage(this).propertyFormMatches(this.requireBrokerAppProperty());
  assert.deepEqual(mismatches, [], `Property form mismatches: ${mismatches.join("; ")}`);
});

When("I save the property in the broker app", async function (this: FrameworkWorld) {
  await rentPlanPage(this).saveProperty();
});

Then("the broker app should offer to add a property photo", async function (this: FrameworkWorld) {
  const page = rentPlanPage(this);
  await assertShows(page, ["Add a property photo?", "Don't show this again", "Add Image", "Continue Without Image"]);
});

When("I continue without a property photo in the broker app", async function (this: FrameworkWorld) {
  await rentPlanPage(this).continueWithoutImage();
});

Then("the new property should be selected for the Rent Plan", async function (this: FrameworkWorld) {
  const property = this.requireBrokerAppProperty();
  await assertShows(rentPlanPage(this), [
    property.buildingName,
    `${property.area}, ${property.emirate}`,
    property.propertyType,
    String(property.bedrooms),
    property.unitNumber,
    formatAed(property.annualRent),
    "Change",
    "Remove"
  ]);
});

When("I continue to the Rent Plan payment details", async function (this: FrameworkWorld) {
  await rentPlanPage(this).continueToPaymentDetails();
});

Then(
  "the Rent Plan summary should show the configured tenant and property",
  async function (this: FrameworkWorld) {
    const property = this.requireBrokerAppProperty();
    await assertShows(rentPlanPage(this), [
      "Payment details",
      "Plan Summary",
      "Preview of tenant and rent plan",
      "Tenant",
      "Phone",
      "Property",
      property.buildingName,
      "Annual Rent",
      formatAed(property.annualRent, 2),
      "Single payment discount",
      // Broker build of 2 Dec 2026: preset discounts are 3%, 5% (Recommended) and 7%.
      "3%",
      "5%",
      "7%",
      "Recommended",
      "Custom"
    ]);
  }
);

When(
  "I agree a custom rent with a {int} percent discount",
  async function (this: FrameworkWorld, discountPercent: number) {
    const property = this.requireBrokerAppProperty();
    this.appAgreedRent = await rentPlanPage(this).selectCustomDiscount(property.annualRent, discountPercent);
  }
);

Then("the estimated monthly payment should be shown", async function (this: FrameworkWorld) {
  const [low, separator, high] = await rentPlanPage(this).valuesAfter("Estimated monthly payment", 3);
  const [lowAmount, highAmount] = [low, high].map((value) => Number(value?.replace(/[^\d.]/g, "")));
  assert.equal(separator, "-", "The estimated monthly payment is not shown as a range.");
  assert.ok(lowAmount > 0 && highAmount > lowAmount, `Invalid monthly range ${low} - ${high}.`);
});

When("I send the Rent Plan to the tenant from the broker app", async function (this: FrameworkWorld) {
  await rentPlanPage(this).sendToTenant();
});

Then(
  "the broker app should confirm the Rent Plan was sent to the tenant",
  async function (this: FrameworkWorld) {
    const page = rentPlanPage(this);
    const property = this.requireBrokerAppProperty();
    await assertShows(page, ["Share", "Copy", "Application", "You can earn", "Back To Dashboard"]);
    assert.ok(await page.textContaining("a secure link to apply"), "The sent confirmation is missing.");
    const message = await page.textContaining("here's your secure application link");
    assert.ok(message?.includes(property.buildingName), "The share message does not name the property.");
    assert.ok(message?.includes(new URL(environment.tenantBaseUrl).hostname), "The share link is not a sandbox link.");
  }
);

// Tenant app

// Finding a new plan can mean relaunching the tenant app and searching the plan list.
When("I open the newly assigned Rent Plan in the tenant app", { timeout: 180_000 }, async function (this: FrameworkWorld) {
  const property = this.requireBrokerAppProperty();
  await applicationPage(this).openAssignedRentPlan(property.unitNumber, property.buildingName, (screen) =>
    checkTenantUiBaseline(this, screen, { scroll: screen !== "Skip connecting bank popup" })
  );
});

When("I continue the Rent Plan application in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).continueApplication();
});

Then(
  "the tenant app should show the property details for the agreed rent",
  async function (this: FrameworkWorld) {
    const page = applicationPage(this);
    const property = this.requireBrokerAppProperty();
    await assertShows(page, [
      "Rent Plan Application",
      "Property Details",
      property.buildingName,
      property.unitNumber,
      formatAed(this.appAgreedRent!),
      "Requested tenure",
      "Rent payment date",
      // Renamed from "Requested rent plan amount" in the tenant build of 2 Dec 2026.
      "Requested finance amount"
    ]);
    this.appRequestedPlanAmount = await page.requestedRentPlanAmount();
    assert.ok(
      this.appRequestedPlanAmount > 0 && this.appRequestedPlanAmount < this.appAgreedRent!,
      `Unexpected requested Rent Plan amount ${this.appRequestedPlanAmount}.`
    );
  }
);

When("I continue to the bank details in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).continueToBankDetails();
});

When("I enter the configured bank and reference details in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).enterBankAndReferenceDetails();
});

Then("the tenant app bank details should match the configured fixtures", async function (this: FrameworkWorld) {
  const mismatches = await applicationPage(this).bankDetailsMismatches();
  assert.deepEqual(mismatches, [], `Bank details mismatches: ${mismatches.join("; ")}`);
});

When("I verify the bank account in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).verifyBankAccount();
});

Then("the tenant app should show the bank account as verified", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).bankAccountIsVerified(), "The bank account is not verified and confirmed.");
});

When("I continue to the employment details in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).continueToEmploymentDetails();
});

// A tenant without saved details fills six searchable dropdowns, the date wheel and five fields.
When("I complete the employment details in the tenant app", { timeout: 300_000 }, async function (this: FrameworkWorld) {
  await applicationPage(this).completeEmploymentDetails();
});

When("I continue to the monthly expenses in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).continueToExpenses();
});

When("I accept the expenses declaration and submit in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).acceptExpensesDeclarationAndSubmit();
});

When("I dismiss the expenses confirmation in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).dismissExpensesConfirmation();
});

When("I complete the configured tax declaration in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).completeTaxDeclaration();
});

Then("the tenant app tax declaration should match the configured fixtures", async function (this: FrameworkWorld) {
  const mismatches = await applicationPage(this).taxDeclarationMismatches();
  assert.deepEqual(mismatches, [], `Tax declaration mismatches: ${mismatches.join("; ")}`);
});

When("I continue to the document upload in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).continueToDocumentUpload();
});

When("I upload the sandbox salary certificate in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).uploadSalaryCertificate(environment.rentSavvyE2e.salaryCertificatePdfPath);
});

Then("the uploaded salary certificate should be listed in the tenant app", async function (this: FrameworkWorld) {
  const fileName = environment.rentSavvyE2e.salaryCertificatePdfPath.split("/").pop()!;
  await assertShows(applicationPage(this), ["Salary Certificate *", fileName]);
});

When("I continue to the upload confirmation in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).continueToUploadConfirmation();
});

When("I confirm the uploaded documents in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).confirmUpload();
});

When("I accept the application consents in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).acceptConsents();
});

When("I submit the application in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).submitApplication();
});

When("I track the application in the tenant app", async function (this: FrameworkWorld) {
  await applicationPage(this).trackApplication();
});

Then("the tenant app tracker should show the submitted application", async function (this: FrameworkWorld) {
  const property = this.requireBrokerAppProperty();
  await assertShows(
    applicationPage(this),
    [
      "My Applications",
      property.buildingName,
      property.unitNumber,
      "Application initiated",
      "Application submitted",
      "Terms and conditions",
      "Rent plan offer",
      "Payment information",
      "Agreed annual rent",
      formatAed(this.appAgreedRent!, 2),
      "Broker",
      environment.brokerEmail!
    ],
    true
  );
});

Then("the assigned Rent Plan is logged", async function (this: FrameworkWorld) {
  const property = this.requireBrokerAppProperty();
  const summary = `Assigned ${property.buildingName} (unit ${property.unitNumber}) to ${environment.tenantEmail}.`;
  this.log(summary);
  console.log(summary);
});

Then("the submitted application is saved for the post-submission journey", async function (this: FrameworkWorld) {
  await saveSubmittedApplication({
    property: this.requireBrokerAppProperty(),
    agreedRent: this.appAgreedRent!,
    requestedPlanAmount: this.appRequestedPlanAmount!
  });
});

// Post-submission journey, resumed from the saved applications.

Given(
  "the oldest submitted Rent Plan application is waiting to be continued",
  async function (this: FrameworkWorld) {
    const application = await oldestApplicationAwaitingContinuation(environment.rentSavvyE2e.continueUnitNumber);
    this.continuedApplication = application;
    this.brokerAppProperty = application.property;
    this.appAgreedRent = application.agreedRent;
    this.appRequestedPlanAmount = application.requestedPlanAmount;
  }
);

When(
  "I upload the tenancy agreement for the submitted application in the broker app",
  { timeout: 300_000 },
  async function (this: FrameworkWorld) {
    if (this.continuedApplication && hasReachedStage(this.continuedApplication, "agreement-uploaded")) {
      return;
    }
    const { landlord, tenancyAgreementPdfPath, agreementStartDays } = environment.rentSavvyE2e;
    if (!landlord.email || !landlord.phone) {
      throw new Error("Set E2E_LANDLORD_PHONE (and TENANT_EMAIL or E2E_LANDLORD_EMAIL) for the tenancy agreement.");
    }
    const page = new BrokerAppTenancyAgreementPage(this.requireAppDriver());
    await page.openInitiatedApplication(this.requireBrokerAppProperty().buildingName);
    if (!(await page.canUploadAgreement())) {
      this.log("The application already has a tenancy agreement; skipping the upload.");
      await recordStage(this, "agreement-uploaded");
      return;
    }
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + agreementStartDays);
    await page.openUploadAgreement();
    await page.attachAgreement(tenancyAgreementPdfPath);
    // The app only allows start dates from today + 7 days (the provider needs time to process).
    const wheel = await page.setRentPlanStartDate(startDate);
    assert.equal(
      wheel.openedOn.toDateString(),
      startDate.toDateString(),
      `The start date wheel should open on the earliest allowed date, today + ${agreementStartDays} days.`
    );
    assert.equal(
      wheel.afterScrollingBack.toDateString(),
      startDate.toDateString(),
      `Dates before ${startDate.toDateString()} should not be selectable.`
    );
    await page.confirmTenantAndSave();
    await page.enterLandlordDetails({ ...landlord, email: landlord.email, phone: landlord.phone });
    await page.uploadAgreement();
    this.log(`Tenancy agreement uploaded with rent plan start date ${startDate.toDateString()}.`);
    await recordStage(this, "agreement-uploaded");
  }
);

When("I select the submitted Rent Plan in the tenant app", { timeout: 180_000 }, async function (this: FrameworkWorld) {
  const property = this.requireBrokerAppProperty();
  await applicationPage(this).selectRentPlan(property.unitNumber, property.buildingName);
});

When(
  "I accept the Rent Plan terms once the sandbox has assessed the application",
  { timeout: approvalStepTimeout },
  async function (this: FrameworkWorld) {
    if (this.continuedApplication && hasReachedStage(this.continuedApplication, "terms-accepted")) {
      return;
    }
    const page = applicationPage(this);
    await page.openTermsReview(() => relaunchTenantApp(this));
    await checkTenantUiBaseline(this, "Terms and conditions");
    await assertShows(page, [
      "Terms and Conditions",
      "I agree to the terms and conditions.",
      "Decline",
      "Accept"
    ]);
    await page.acceptTerms();
    await page.dismissTermsConfirmation();
    await recordStage(this, "terms-accepted");
  }
);

When("I open the approved Rent Plan offer in the tenant app", { timeout: approvalStepTimeout }, async function (this: FrameworkWorld) {
  await applicationPage(this).openOfferWhenApproved(() => relaunchTenantApp(this));
});

Then(
  "the tenant app offer should show the onboarding payment details",
  async function (this: FrameworkWorld) {
    const page = applicationPage(this);
    const property = this.requireBrokerAppProperty();
    await page.expandRentPlanBreakdown();
    await assertShows(
      page,
      [
        offerTitle,
        "Monthly rent payment",
        "First payment",
        "Rent plan tenure",
        "Rent plan breakdown",
        property.buildingName,
        "Your rent plan",
        "Powered by",
        "Plan amount",
        "Plan tenure",
        "Rent plan repayable",
        "Our facilitation fee",
        "Rent paid upfront",
        "One-time onboarding fee",
        "Charged when you accept. Not included in the total above.",
        "Decline",
        "Accept"
      ],
      true
    );
    const amounts = await page.offerAmounts([
      "Plan amount",
      "Profit (",
      "Rent plan repayable",
      "Our facilitation fee",
      "Rent paid upfront",
      "Total over 12 payments",
      "One-time onboarding fee"
    ]);
    this.log(`Offer amounts: ${JSON.stringify(amounts)} (requested plan amount ${this.appRequestedPlanAmount})`);
    const cents = (value: number) => Math.round(value * 100);
    // The plan finances the agreed rent minus what is paid upfront.
    assert.equal(
      cents(amounts["Plan amount"] + amounts["Rent paid upfront"]),
      cents(this.appAgreedRent!),
      `Plan amount + rent paid upfront should equal the agreed rent ${this.appAgreedRent}: ${JSON.stringify(amounts)}`
    );
    assert.equal(
      cents(amounts["Plan amount"] + amounts["Profit ("]),
      cents(amounts["Rent plan repayable"]),
      `Plan amount + profit should equal the rent plan repayable: ${JSON.stringify(amounts)}`
    );
    assert.equal(
      cents(amounts["Rent plan repayable"] + amounts["Our facilitation fee"] + amounts["Rent paid upfront"]),
      cents(amounts["Total over 12 payments"]),
      `Repayable + facilitation fee + upfront should equal the total over 12 payments: ${JSON.stringify(amounts)}`
    );
    assert.equal(amounts["One-time onboarding fee"], 300, "The one-time onboarding fee should be AED 300.");
  }
);

// Offer maths. The plan amount is financed over the plan tenure as an annuity at the stated profit
// rate (reducing balance, monthly); the facilitation fee is split over the first and monthly
// payments. Amounts are rounded per payment, so totals may differ by a cent per payment.
const cents = (value: number) => Math.round(value * 100);
const formatDate = (date: Date) => date.toISOString().slice(0, 10);
const addMonths = (date: Date, months: number) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));

function annuityPayment(principal: number, annualRatePercent: number, months: number): number {
  const rate = annualRatePercent / 100 / 12;
  return (principal * rate) / (1 - (1 + rate) ** -months);
}

Then("the Rent Plan offer calculations should be correct", { timeout: 180_000 }, async function (this: FrameworkWorld) {
  const offer = await applicationPage(this).offerFigures();
  this.rentPlanOffer = offer;
  const n = offer.planTenureMonths;
  const instalment = annuityPayment(offer.planAmount, offer.profitRatePercent, n);
  const annuityProfit = instalment * n - offer.planAmount;
  const feeInFirst = offer.firstPayment - offer.rentPaidUpfront;
  const feeInMonthly = offer.monthlyPayment - Math.round(instalment * 100) / 100;
  const checks: Array<[string, number, number, number]> = [
    // [what, shown, expected, tolerance in AED]
    ["Plan amount + rent paid upfront = agreed rent", offer.planAmount + offer.rentPaidUpfront, this.appAgreedRent!, 0],
    ["Plan amount + profit = rent plan repayable", offer.planAmount + offer.profit, offer.repayable, 0],
    [
      "Repayable + facilitation fee + rent paid upfront = total over 12 payments",
      offer.repayable + offer.facilitationFee + offer.rentPaidUpfront,
      offer.totalOver12Payments,
      0
    ],
    [`Profit = annuity profit at ${offer.profitRatePercent}% over ${n} months`, offer.profit, annuityProfit, 0.01 * n],
    [
      "First payment + monthly payments = total over 12 payments",
      offer.firstPayment + offer.monthlyCount * offer.monthlyPayment,
      offer.totalOver12Payments,
      0.01 * (n + 1)
    ],
    [
      "Fee in the first payment + fee in the monthly payments = facilitation fee",
      feeInFirst + n * feeInMonthly,
      offer.facilitationFee,
      0.01 * (n + 1)
    ],
    ["Header monthly payment = monthly payment", offer.headerMonthly, offer.monthlyPayment, 0],
    ["Monthly payments count = plan tenure", offer.monthlyCount, n, 0],
    ["Payments in total = 12", offer.monthlyCount + 1, 12, 0],
    ["One-time onboarding fee = AED 300", offer.onboardingFee, 300, 0]
  ];
  const lines = checks.map(([what, shown, expected, tolerance]) => {
    const ok = Math.abs(cents(shown) - cents(expected)) <= Math.round(tolerance * 100);
    return { ok, line: `${ok ? "OK " : "BAD"} ${what}: ${shown.toFixed(2)} vs ${expected.toFixed(2)}` };
  });
  const dateChecks: Array<[string, Date, Date]> = [
    ["Rent plan tenure starts on the move-in date", offer.tenureStart, offer.moveInDate],
    ["Rent plan tenure lasts 12 months", offer.tenureEnd, addMonths(offer.tenureStart, 12)]
  ];
  for (const [what, shown, expected] of dateChecks) {
    const ok = formatDate(shown) === formatDate(expected);
    lines.push({ ok, line: `${ok ? "OK " : "BAD"} ${what}: ${formatDate(shown)} vs ${formatDate(expected)}` });
  }
  const startOk = offer.monthlyStartDate.getUTCDate() === 5 && offer.monthlyStartDate > offer.moveInDate;
  lines.push({
    ok: startOk,
    line: `${startOk ? "OK " : "BAD"} Monthly payments start on a 5th after move-in: ${formatDate(offer.monthlyStartDate)}`
  });
  this.log(
    `Offer figures: ${JSON.stringify(offer)}\nBank instalment ${instalment.toFixed(2)}, fee in first ${feeInFirst.toFixed(2)}, ` +
      `fee per monthly payment ${feeInMonthly.toFixed(2)}\n${lines.map((item) => item.line).join("\n")}`
  );
  const wrong = lines.filter((item) => !item.ok).map((item) => item.line);
  assert.deepEqual(wrong, [], `Offer calculations that don't add up:\n${wrong.join("\n")}`);
});

Then("the repayment schedule should match the Rent Plan offer", { timeout: 180_000 }, async function (this: FrameworkWorld) {
  const offer = this.rentPlanOffer;
  assert.ok(offer, "Check the offer calculations before the repayment schedule.");
  const schedule = await applicationPage(this).repaymentSchedule();
  const [first, ...monthly] = schedule.rows;
  const sum = schedule.rows.reduce((total, row) => total + row.amount, 0);
  const last = monthly[monthly.length - 1];
  const problems: string[] = [];
  const expect = (ok: boolean, line: string) => {
    if (!ok) problems.push(line);
  };
  expect(schedule.title === `Rent plan in ${offer.monthlyCount + 1} payments`, `Title "${schedule.title}" should count ${offer.monthlyCount + 1} payments.`);
  expect(schedule.rows.length === offer.monthlyCount + 1, `${schedule.rows.length} payments listed, expected ${offer.monthlyCount + 1}.`);
  expect(cents(schedule.total) === cents(offer.totalOver12Payments), `Schedule total ${schedule.total} should equal the offer total ${offer.totalOver12Payments}.`);
  expect(cents(sum) === cents(schedule.total), `Payments add up to ${sum.toFixed(2)}, not the schedule total ${schedule.total}.`);
  expect(first?.label === "Before move in", `The first payment should be "Before move in", not "${first?.label}".`);
  expect(cents(first?.amount ?? 0) === cents(offer.firstPayment), `Before move in ${first?.amount} should equal the first payment ${offer.firstPayment}.`);
  expect(formatDate(first.due) === formatDate(offer.moveInDate), `Before move in is due ${formatDate(first.due)}, not on the move-in date ${formatDate(offer.moveInDate)}.`);
  monthly.forEach((row, index) => {
    const due = addMonths(offer.monthlyStartDate, index);
    expect(formatDate(row.due) === formatDate(due), `Payment ${index + 2} is due ${formatDate(row.due)}, expected ${formatDate(due)}.`);
    // Only the last payment may differ, by the rounding left over from the others.
    const tolerance = row === last ? Math.round(0.01 * (offer.monthlyCount + 1) * 100) : 0;
    expect(
      Math.abs(cents(row.amount) - cents(offer.monthlyPayment)) <= tolerance,
      `Payment ${index + 2} (${row.label}) is ${row.amount}, expected the monthly payment ${offer.monthlyPayment}.`
    );
  });
  expect(!!last && last.due <= offer.tenureEnd, `The last payment ${last ? formatDate(last.due) : "?"} falls after the tenure ends ${formatDate(offer.tenureEnd)}.`);
  this.log(
    `Repayment schedule (${schedule.title}, total ${schedule.total}):\n` +
      schedule.rows.map((row) => `${row.label} ${formatDate(row.due)} ${row.amount.toFixed(2)}`).join("\n") +
      `\nSum ${sum.toFixed(2)}`
  );
  assert.deepEqual(problems, [], `Repayment schedule problems:\n${problems.join("\n")}`);
});

// New tenant build: "Why is my first payment higher?" opens a redesigned bottom sheet, shown only
// when the first payment is above the monthly one; otherwise the First payment info icon explains it.
When("I open the first payment explanation on the Rent Plan offer", async function (this: FrameworkWorld) {
  const page = applicationPage(this);
  const why = page.byDescriptionContaining(firstPaymentHigherLink);
  if (await why.isExisting()) {
    await why.click();
    return;
  }
  await page.openFirstPaymentInfo();
});

Then("the tenant app should explain the first payment", async function (this: FrameworkWorld) {
  const page = applicationPage(this);
  const explanation = await page.waitForAnyText(
    ["To make this plan available, we've increased your first payment.", "Paid before you move in."],
    15_000
  );
  this.log(`First payment explanation (${explanation}):\n${(await page.visibleTexts()).join("\n")}`);
  await this.requireAppDriver().back();
  await page.waitForText(offerTitle);
});

// Since tenant build 1.0.0 (9) Accept opens an "Accept this offer" sheet with a key facts consent;
// Proceed To Pay opens the fee payment screen. Nothing is charged until Pay Onboarding Fee.
When("I accept the Rent Plan offer in the tenant app", async function (this: FrameworkWorld) {
  const page = applicationPage(this);
  await page.acceptOffer();
  await checkTenantUiBaseline(this, "Accept this offer popup", { scroll: false });
  await assertShows(page, [
    "Accept this offer",
    "One-time onboarding fee",
    "300.00",
    "First payment",
    "Rent plan start date",
    offerKeyFactsConsent,
    "Proceed To Pay"
  ]);
  assert.ok(
    await page.textContaining("You’ll pay the one-time onboarding fee of"),
    "The Accept this offer sheet does not explain the onboarding fee."
  );
  await page.ensureOptionChecked(offerKeyFactsConsent);
  await page.proceedToOnboardingFeePayment();
  await recordStage(this, "offer-accepted");
});

Then("the tenant app should show the onboarding fee payment", async function (this: FrameworkWorld) {
  const page = applicationPage(this);
  await assertShows(page, [
    "Onboarding Fee Payment",
    "Payment method",
    "Payment Breakdown",
    "Onboarding Fee",
    "300.00",
    "Total Payable",
    // "Secure card payment Powered by SavvyPay™" until the tenant build of 2 Dec 2026.
    "Secure card payment SavvyPay™",
    "Pay Onboarding Fee"
  ]);
  assert.ok(await page.textContaining("onboarding fee is non-refundable once paid"), "The refund policy is missing.");
});

// The card is only needed when the fee is actually paid; a tenant reset removes saved cards.
When("I select the saved payment card in the tenant app", async function (this: FrameworkWorld) {
  if (!environment.rentSavvyE2e.allowOnboardingPayment) {
    return "skipped";
  }
  const page = applicationPage(this);
  const lastFour = environment.rentSavvyE2e.paymentCardLastFour;
  // The payment method shows the default saved card already selected ("VISA", "**** 1111").
  if (await page.isTextDisplayed(`**** ${lastFour}`)) {
    return;
  }
  assert.ok(await page.savedCard(lastFour).isDisplayed(), `The saved card ending ${lastFour} is not listed.`);
  await page.selectSavedCard(lastFour);
});

When("I pay the onboarding fee in the tenant app", async function (this: FrameworkWorld) {
  if (!environment.rentSavvyE2e.allowOnboardingPayment) {
    return "skipped";
  }
  const page = applicationPage(this);
  await page.payOnboardingFee();
  await recordStage(this, "fee-paid");
  await page.waitForText("Payment Successful !", 60_000);
  assert.ok(await page.textContaining("Your onboarding fee has been received."), "The payment confirmation is missing.");
  await page.tapDescription("Okay");
  // Record where the payment lands so the next part of the journey can be asserted.
  const texts = await page.allTextsOnScreen();
  this.log(`Screen after paying the onboarding fee:\n${texts.join("\n")}`);
  console.log(`Screen after paying the onboarding fee:\n${texts.join(" | ")}`);
});

Then("the tenant app should return to the home screen after the onboarding fee", async function (this: FrameworkWorld) {
  if (!environment.rentSavvyE2e.allowOnboardingPayment) {
    return "skipped";
  }
  const page = applicationPage(this);
  const landing = await page.waitForAnyText(["My Home", offerTitle], 60_000);
  // Recorded rather than thrown so the notification checks after it still run.
  if (landing !== "My Home") {
    this.journeyFindings.push(`After paying the onboarding fee the app opened "${landing}" instead of the home screen.`);
  }
});
