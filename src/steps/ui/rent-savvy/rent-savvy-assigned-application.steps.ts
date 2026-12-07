import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { environment } from "../../../config/environment";
import { FrameworkWorld } from "../../../support/world";
import { BrokerAddPropertyPage } from "../../../ui/pages/broker-add-property.page";
import { BrokerApplicationCreatePage } from "../../../ui/pages/broker-application-create.page";
import { TenantDashboardPage } from "../../../ui/pages/tenant-dashboard.page";
import { TenantLoginPage } from "../../../ui/pages/tenant-login.page";
import { TenantRentPlanApplicationPage } from "../../../ui/pages/tenant-rent-plan-application.page";
import { validatePdfFixture } from "../../../utils/validate-pdf-fixture";

async function requireSandboxConfiguration(): Promise<void> {
  const settings = environment.rentSavvyE2e;
  const required: Array<[string, string | boolean | undefined]> = [
    ["RENT_SAVVY_SANDBOX=true", environment.rentSavvySandbox],
    ["E2E_ALLOW_SANDBOX_SUBMISSIONS=true", settings.allowSubmissions],
    ["E2E_ACCEPT_SANDBOX_DECLARATIONS=true", settings.acceptDeclarations],
    ["E2E_ACCEPT_SANDBOX_TERMS=true", settings.acceptTerms],
    ["E2E_PROPERTY_ADDRESS", settings.propertyAddress],
    ["E2E_PROPERTY_STREET_NAME", settings.propertyStreetName],
    ["E2E_PROPERTY_LANDMARK", settings.propertyLandmark],
    ["BROKER_PROPERTY_IMAGE_PATH", settings.propertyImagePath],
    ["E2E_BANK_NAME", settings.bankName],
    ["E2E_BANK_IBAN", settings.bankIban],
    ["E2E_BANK_ACCOUNT_TYPE", settings.bankAccountType],
    ["E2E_REFERENCE_NAME", settings.referenceName],
    ["E2E_REFERENCE_PHONE", settings.referencePhone],
    ["E2E_REFERENCE_RELATION", settings.referenceRelation],
    ["E2E_TAX_RESIDENT_OUTSIDE_UAE", settings.taxResidentOutsideUae],
    ["E2E_HAS_TIN", settings.hasTin],
    ["E2E_NO_TIN_REASON", settings.noTinReason],
    ["E2E_HAS_MULTIPLE_CITIZENSHIPS", settings.hasMultipleCitizenships],
    ["TENANT_EMAIL", environment.tenantEmail],
    ["TENANT_PASSWORD", environment.tenantPassword],
    ["BROKER_EMAIL", environment.brokerEmail],
    ["BROKER_PASSWORD", environment.brokerPassword]
  ];
  const missing = required
    .filter(([, value]) => value === false || !value)
    .map(([name]) => name);
  const referencePhoneDigits = settings.referencePhone?.replaceAll(/\D/g, "") ?? "";
  if (settings.referencePhone && referencePhoneDigits.length !== 9) {
    missing.push("E2E_REFERENCE_PHONE must be a 9-digit local mobile number for the tenant form");
  }

  if (new URL(environment.brokerBaseUrl).hostname !== "rent-savy.octopi-labs.com") {
    missing.push("BROKER_BASE_URL must use rent-savy.octopi-labs.com");
  }
  if (new URL(environment.tenantBaseUrl).hostname !== "rent-savvy-tenant.octopi-labs.com") {
    missing.push("TENANT_BASE_URL must use rent-savvy-tenant.octopi-labs.com");
  }
  if (settings.taxResidentOutsideUae !== "No" || settings.hasTin !== "No") {
    missing.push("sandbox tax fixtures must explicitly use No for outside-UAE tax residency and TIN");
  }
  if (settings.hasMultipleCitizenships !== "No") {
    missing.push("sandbox citizenship fixture must explicitly use No");
  }
  if (settings.bankAccountType !== "Saving account") {
    missing.push("E2E_BANK_ACCOUNT_TYPE must be Saving account for this scenario");
  }
  if (missing.length) {
    throw new Error(`Rent Savvy E2E is sandbox-only and is not configured: ${missing.join("; ")}.`);
  }

  await access(settings.propertyImagePath!);
  await validatePdfFixture(settings.offerLetterPdfPath, "E2E_OFFER_LETTER_PDF_PATH");
  await validatePdfFixture(
    settings.salaryCertificatePdfPath,
    "E2E_SALARY_CERTIFICATE_PDF_PATH"
  );
}

function applicationPage(world: FrameworkWorld): TenantRentPlanApplicationPage {
  return new TenantRentPlanApplicationPage(world.requirePage());
}

Given(
  "the Rent Savvy broker-to-tenant sandbox is explicitly configured",
  async function (this: FrameworkWorld) {
    this.suppressSensitiveScreenshot = true;
    await requireSandboxConfiguration();
  }
);

When("I open the broker add-property form", async function (this: FrameworkWorld) {
  await new BrokerAddPropertyPage(this.requirePage()).openForm();
});

Then("the add-property form should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await new BrokerAddPropertyPage(this.requirePage()).isDisplayed());
});

When(
  "I enter the property details for {string} with type {string}, rent {string} AED and {string} bedrooms",
  async function (
    this: FrameworkWorld,
    propertyName: string,
    propertyType: string,
    annualRentText: string,
    bedroomsText: string
  ) {
    const annualRent = Number(annualRentText);
    const bedrooms = Number(bedroomsText);
    assert.ok(Number.isFinite(annualRent) && annualRent > 0);
    assert.ok(Number.isInteger(bedrooms) && bedrooms > 0);
    this.createdBrokerProperty = await new BrokerAddPropertyPage(
      this.requirePage()
    ).enterPropertyDetails(propertyType, annualRent, bedrooms, propertyName);
  }
);

Then("the property form should show the configured property details", async function (
  this: FrameworkWorld
) {
  assert.ok(
    await new BrokerAddPropertyPage(this.requirePage()).propertyDetailsMatch(
      this.requireCreatedBrokerProperty()
    )
  );
});

When("I save the property", async function (this: FrameworkWorld) {
  await new BrokerAddPropertyPage(this.requirePage()).saveProperty();
});

Then("the property image confirmation should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await new BrokerAddPropertyPage(this.requirePage()).propertyImageConfirmationIsDisplayed());
});

When("I continue without the property image", async function (this: FrameworkWorld) {
  await new BrokerAddPropertyPage(this.requirePage()).continueWithoutImage();
});

Then("the property saved confirmation should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await new BrokerAddPropertyPage(this.requirePage()).propertySavedConfirmationIsDisplayed());
});

When("I dismiss the property saved confirmation", async function (this: FrameworkWorld) {
  await new BrokerAddPropertyPage(this.requirePage()).dismissPropertySavedConfirmation();
});

Then("the new property should be listed for the broker", async function (this: FrameworkWorld) {
  const property = this.requireCreatedBrokerProperty();
  assert.ok(
    await new BrokerAddPropertyPage(this.requirePage()).propertyIsListed(
      property.name,
      property.unitNumber
    )
  );
});

When(
  "I open the broker Rent Plan creation form",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await new BrokerApplicationCreatePage(this.requirePage()).openForm();
  }
);

Then("the Rent Plan tenant-selection form should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await new BrokerApplicationCreatePage(this.requirePage()).tenantSelectionIsDisplayed());
});

When("I select the configured tenant and continue", async function (this: FrameworkWorld) {
  await new BrokerApplicationCreatePage(this.requirePage()).selectTenantAndContinue(
    environment.tenantEmail!
  );
});

Then("the Rent Plan property-selection form should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await new BrokerApplicationCreatePage(this.requirePage()).propertySelectionIsDisplayed());
});

When("I select the newly created property and continue", async function (this: FrameworkWorld) {
  await new BrokerApplicationCreatePage(this.requirePage()).selectPropertyAndContinue(
    this.requireCreatedBrokerProperty()
  );
});

Then("the Rent Plan terms form should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await new BrokerApplicationCreatePage(this.requirePage()).rentPlanTermsAreDisplayed());
});

When("I select the custom Rent Plan discount {string} percent", async function (
  this: FrameworkWorld,
  discountText: string
) {
  const discountPercent = Number(discountText);
  assert.ok(Number.isFinite(discountPercent) && discountPercent > 0 && discountPercent < 100);
  this.rentPlanDiscountPercent = discountPercent;
  await new BrokerApplicationCreatePage(this.requirePage()).selectCustomDiscount();
});

Then("the custom agreed-rent field should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await new BrokerApplicationCreatePage(this.requirePage()).customRentFieldIsDisplayed());
});

When("I enter the agreed Rent Plan rent", async function (this: FrameworkWorld) {
  const discountPercent = this.rentPlanDiscountPercent;
  assert.ok(discountPercent !== undefined);
  await new BrokerApplicationCreatePage(this.requirePage()).enterAgreedRent(
    this.requireCreatedBrokerProperty(),
    discountPercent
  );
});

Then("the Rent Plan summary should match the configured discount", async function (
  this: FrameworkWorld
) {
  const discountPercent = this.rentPlanDiscountPercent;
  assert.ok(discountPercent !== undefined);
  await new BrokerApplicationCreatePage(this.requirePage()).assertRentPlanSummary(
    this.requireCreatedBrokerProperty(),
    discountPercent
  );
});

When("I send the Rent Plan to the tenant", async function (this: FrameworkWorld) {
  const discountPercent = this.rentPlanDiscountPercent;
  assert.ok(discountPercent !== undefined);
  await new BrokerApplicationCreatePage(this.requirePage()).sendRentPlan(
    environment.tenantEmail!,
    this.requireCreatedBrokerProperty(),
    discountPercent
  );
});

Then("the broker should confirm the Rent Plan was sent", async function (
  this: FrameworkWorld
) {
  const property = this.requireCreatedBrokerProperty();
  const text = await this.requirePage().locator("main").innerText();
  assert.ok(await this.requirePage().getByRole("heading", { name: /Rent Plan sent to/ }).isVisible());
  assert.ok(text.includes(environment.tenantEmail!));
  assert.ok(text.includes("Agreed annual rent"));
  const discountPercent = this.rentPlanDiscountPercent;
  assert.ok(discountPercent !== undefined);
  assert.ok(
    text.includes((property.annualRent * (1 - discountPercent / 100)).toLocaleString("en-US"))
  );
});

When(
  "I sign in as the configured tenant",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    const loginPage = new TenantLoginPage(this.requirePage());
    await loginPage.open();
    await loginPage.signInWithConfiguredTenant();
  }
);

When(
  "I select the newly assigned Rent Plan",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    const property = this.requireCreatedBrokerProperty();
    await new TenantDashboardPage(this.requirePage()).selectAssignedRentPlan(
      property.unitNumber,
      property.name
    );
  }
);

Then("the assigned Rent Plan details should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await new TenantDashboardPage(this.requirePage()).assignedRentPlanIsDisplayed());
});

When(
  "I continue the tenant application",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await new TenantDashboardPage(this.requirePage()).continueAssignedRentPlan();
  }
);

Then("the tenant application details page should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await applicationPage(this).applicationDetailsAreDisplayed());
});

When(
  "I continue from the tenant application details",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).continueApplicationDetails();
  }
);

Then("the bank details page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).bankDetailsFormIsDisplayed());
});

When(
  "I enter the configured bank and reference details",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).enterBankDetails();
  }
);

Then("the bank details should match the configured sandbox fixtures", async function (
  this: FrameworkWorld
) {
  await applicationPage(this).assertBankDetailsMatchConfiguredFixtures();
});

When(
  "I verify the configured bank account",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).verifyBankAccount();
  }
);

Then("the bank details should be verified", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).bankAccountIsVerified());
});

When(
  "I continue from the verified bank details",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).continueBankDetails();
  }
);

Then("the employment details page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).employmentDetailsAreDisplayed());
});

When(
  "I continue from the employment details",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).continueEmploymentDetails();
  }
);

Then("the monthly expenses page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).monthlyExpensesAreDisplayed());
});

When(
  "I accept the expenses declaration and submit expenses",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).submitExpensesDeclaration();
  }
);

Then("the expenses confirmation should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).expensesConfirmationIsDisplayed());
});

When(
  "I dismiss the expenses confirmation",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).dismissExpensesConfirmation();
  }
);

Then("the tax declaration page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).taxDeclarationIsDisplayed());
});

When(
  "I complete the configured tax declaration",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).completeTaxDeclaration();
  }
);

Then("the configured tax declarations should be selected", async function (
  this: FrameworkWorld
) {
  assert.ok(await applicationPage(this).taxDeclarationMatchesConfiguredFixtures());
});

When(
  "I submit the tax declaration and continue",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).continueTaxDeclaration();
  }
);

Then("the document upload page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).documentUploadPageIsDisplayed());
});

When(
  "I upload the configured sandbox salary certificate",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).uploadConfiguredSalaryCertificate();
  }
);

Then("the salary certificate should be ready to continue", async function (
  this: FrameworkWorld
) {
  assert.ok(await applicationPage(this).salaryCertificateIsReadyToContinue());
});

When(
  "I continue to review the uploaded salary certificate",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).continueToUploadConfirmation();
  }
);

Then("the uploaded documents confirmation should be displayed", async function (
  this: FrameworkWorld
) {
  assert.ok(await applicationPage(this).uploadedDocumentsConfirmationIsDisplayed());
});

When(
  "I confirm the uploaded documents",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).confirmUploadedDocuments();
  }
);

Then("the application consent page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).applicationConsentPageIsDisplayed());
});

When(
  "I accept the required application declarations",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).acceptApplicationConsent();
  }
);

Then("the application declaration should be accepted", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).applicationConsentIsAccepted());
});

When(
  "I submit the tenant application",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).submitApplication();
  }
);

Then(
  "the application submission confirmation should display {string}",
  async function (this: FrameworkWorld, expectedHeading: string) {
    assert.ok(await applicationPage(this).submissionConfirmationIsDisplayed(expectedHeading));
  }
);

When(
  "I track the submitted application",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).trackSubmittedApplication();
  }
);

Then("the application tracker should show the submitted status", async function (
  this: FrameworkWorld
) {
  assert.ok(await applicationPage(this).applicationTrackerShowsSubmission());
});

When(
  "I open the terms review",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).openTermsReview();
  }
);

Then("the terms review page should be displayed", async function (this: FrameworkWorld) {
  assert.ok(await applicationPage(this).termsReviewIsDisplayed());
});

When(
  "I open the generated application documents for review",
  { timeout: 60_000 },
  async function (this: FrameworkWorld) {
    await applicationPage(this).openGeneratedApplicationDocumentsForReview();
  }
);

Then("the generated application documents should be displayed", async function (
  this: FrameworkWorld
) {
  await applicationPage(this).assertGeneratedApplicationDocumentsAreDisplayed();
});

Given("the sandbox PDF fixtures are valid and clearly synthetic", async function () {
  const settings = environment.rentSavvyE2e;
  const paths = [
    await validatePdfFixture(settings.offerLetterPdfPath, "E2E_OFFER_LETTER_PDF_PATH"),
    await validatePdfFixture(
      settings.salaryCertificatePdfPath,
      "E2E_SALARY_CERTIFICATE_PDF_PATH"
    )
  ];
  for (const fixturePath of paths) {
    const content = await readFile(fixturePath);
    assert.ok(content.includes("SYNTHETIC TEST DATA ONLY"));
    assert.ok(content.includes("NOT A REAL"));
  }
});

Then("both sandbox PDF fixtures should be available", async function () {
  await Promise.all([
    validatePdfFixture(
      environment.rentSavvyE2e.offerLetterPdfPath,
      "E2E_OFFER_LETTER_PDF_PATH"
    ),
    validatePdfFixture(
      environment.rentSavvyE2e.salaryCertificatePdfPath,
      "E2E_SALARY_CERTIFICATE_PDF_PATH"
    )
  ]);
});
