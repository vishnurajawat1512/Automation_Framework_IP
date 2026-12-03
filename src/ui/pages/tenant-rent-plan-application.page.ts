import path from "node:path";
import type { Locator, Page } from "playwright";
import { environment } from "../../config/environment";
import { validatePdfFixture } from "../../utils/validate-pdf-fixture";

function normalizeUaePhoneNumber(phone: string): string {
  let digits = phone.replaceAll(/\D/g, "");
  if (digits.startsWith("971")) {
    digits = digits.slice(3);
  }
  return digits.startsWith("0") ? digits.slice(1) : digits;
}

export class TenantRentPlanApplicationPage {
  constructor(private readonly page: Page) {}

  async trackSubmittedApplication(): Promise<void> {
    await this.page.getByRole("button", { name: "Track Application", exact: true }).click();
    await this.page.waitForURL(/\/te-my-applications\/\d+\/?$/);
    await this.page.getByRole("heading", { name: "Track application", exact: true }).waitFor();
  }

  async applicationTrackerShowsSubmission(): Promise<boolean> {
    const bodyText = await this.page.locator("body").innerText();
    return (
      bodyText.includes("Application submitted") &&
      bodyText.includes("#APP") &&
      bodyText.includes("Terms and conditions")
    );
  }

  async openTermsReview(): Promise<void> {
    const reviewButton = this.page.locator(".application-action-banners button");
    await reviewButton.evaluate((element) => (element as HTMLButtonElement).click());
    await this.page.waitForURL(/\/sign-rnpl-documents\/\d+\/\d+\/?$/);
    await this.page
      .getByRole("heading", { name: "Review and accept the terms and conditions", exact: true })
      .waitFor();
  }

  async termsReviewIsDisplayed(): Promise<boolean> {
    return (
      (await this.page
        .getByRole("heading", {
          name: "Review and accept the terms and conditions",
          exact: true
        })
        .isVisible()) &&
      (await this.page.getByRole("checkbox", { name: "I agree to the terms and conditions." }).isVisible()) &&
      !(await this.page.getByRole("checkbox", { name: "I agree to the terms and conditions." }).isChecked())
    );
  }

  async openGeneratedApplicationDocumentsForReview(): Promise<void> {
    const documentHref = await this.page
      .locator('a[href^="/view-documents/"]')
      .getAttribute("href");
    if (!documentHref) {
      throw new Error("The sandbox terms page did not provide a document-review link.");
    }

    await this.page.goto(new URL(documentHref, environment.tenantBaseUrl).toString());
    await this.page
      .getByRole("heading", { name: "Review Documents", exact: true })
      .waitFor();
  }

  async assertGeneratedApplicationDocumentsAreDisplayed(): Promise<void> {
    const expectedDocuments = [
      "Application Form",
      "Undertaking for Takaful",
      "Customer Undertaking Waiver of Cooling Off Period",
      "Key Facts Statement",
      "Income, Liability and Lifestyle Expenses Declaration",
      "Customer Consent Letter To Obtain and Disclose Information",
      "Customer Consent Form for Release of Statement of Account",
      "Authorization to Destroy the Documents"
    ];
    const headings = this.page.getByRole("heading");
    const headingTexts = (await headings.allTextContents()).map((text) =>
      text.replaceAll(/\s+/g, " ").trim()
    );
    const missingHeadings = expectedDocuments.filter((heading) => !headingTexts.includes(heading));
    if (!headingTexts.includes("Review Documents") || missingHeadings.length) {
      throw new Error(
        `Generated document review headings did not match. ` +
          `Missing: ${missingHeadings.join(", ")}. Found: ${headingTexts.join(" | ")}.`
      );
    }
  }

  async applicationDetailsAreDisplayed(): Promise<boolean> {
    const bodyText = await this.page.locator("main").innerText();
    return (
      new URL(this.page.url()).pathname.startsWith("/update-rnpl-application/") &&
      bodyText.includes("Application") &&
      (await this.page.getByRole("button", { name: "Next", exact: true }).isVisible())
    );
  }

  async continueApplicationDetails(): Promise<void> {
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("textbox", { name: "Enter bank name" }).waitFor();
    await this.page.getByPlaceholder("AEXXXXXXXXXXXXXXXXXXXXXXX").waitFor();
    await this.page.getByRole("textbox", { name: "Enter reference name" }).waitFor();
    await this.page.getByRole("textbox", { name: "Enter reference mobile number" }).waitFor();
  }

  async bankDetailsFormIsDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("textbox", { name: "Enter bank name" }).isVisible()) &&
      (await this.page.getByPlaceholder("AEXXXXXXXXXXXXXXXXXXXXXXX").isVisible()) &&
      (await this.page.getByRole("textbox", { name: "Enter reference name" }).isVisible()) &&
      (await this.page.getByRole("textbox", { name: "Enter reference mobile number" }).isVisible())
    );
  }

  async enterBankDetails(): Promise<void> {
    const data = environment.rentSavvyE2e;
    await this.page.getByRole("textbox", { name: "Enter bank name" }).fill(data.bankName!);
    await this.page
      .getByPlaceholder("AEXXXXXXXXXXXXXXXXXXXXXXX")
      .fill(data.bankIban!);
    await this.page
      .getByRole("combobox")
      .filter({ hasText: /Select account type|Current account|Saving account/ })
      .click();
    await this.page.getByRole("listbox").getByText(data.bankAccountType!, { exact: true }).click();
    await this.page
      .getByRole("checkbox", { name: "I confirm this is my salary crediting account." })
      .check();
    await this.page.getByRole("textbox", { name: "Enter reference name" }).fill(data.referenceName!);
    await this.page
      .getByRole("textbox", { name: "Enter reference mobile number" })
      .fill(data.referencePhone!);
    const relation = this.page.getByRole("combobox", { name: /Sibling|Friend|Parent|Spouse/ });
    await relation.click();
    await this.page.getByRole("listbox").getByText(data.referenceRelation!, { exact: true }).click();
  }

  async assertBankDetailsMatchConfiguredFixtures(): Promise<void> {
    const data = environment.rentSavvyE2e;
    const enteredIban = await this.page
      .getByPlaceholder("AEXXXXXXXXXXXXXXXXXXXXXXX")
      .inputValue();
    const enteredPhone = await this.page
      .getByRole("textbox", { name: "Enter reference mobile number" })
      .inputValue();
    const configuredPhone = data.referencePhone!;
    const dropdownTexts = await this.page.getByRole("combobox").allTextContents();
    const matches = {
      bankName:
        (await this.page.getByRole("textbox", { name: "Enter bank name" }).inputValue()) ===
        data.bankName,
      iban:
        enteredIban.replaceAll(/\s/g, "").toUpperCase() ===
        data.bankIban!.replaceAll(/\s/g, "").toUpperCase(),
      accountType: dropdownTexts.some((text) => text.trim() === data.bankAccountType),
      referenceName:
        (await this.page.getByRole("textbox", { name: "Enter reference name" }).inputValue()) ===
        data.referenceName,
      referencePhone:
        normalizeUaePhoneNumber(enteredPhone) === normalizeUaePhoneNumber(configuredPhone),
      referenceRelation: dropdownTexts.some((text) => text.trim() === data.referenceRelation),
      salaryAccountConfirmed: await this.page
        .getByRole("checkbox", { name: "I confirm this is my salary crediting account." })
        .isChecked()
    };
    const mismatches = Object.entries(matches)
      .filter(([, matchesFixture]) => !matchesFixture)
      .map(([field]) => field);
    if (mismatches.length) {
      throw new Error(
        `Bank form fields do not match the configured sandbox fixtures: ${mismatches.join(",")}.`
      );
    }
  }

  async verifyBankAccount(): Promise<void> {
    await this.page.getByRole("button", { name: "Verify account", exact: true }).click();
    await this.page.getByText("Account verified", { exact: true }).waitFor();
  }

  async bankAccountIsVerified(): Promise<boolean> {
    return (
      (await this.page.getByText("Account verified", { exact: true }).isVisible()) &&
      (await this.page
        .getByRole("checkbox", { name: "I confirm this is my salary crediting account." })
        .isChecked())
    );
  }

  async continueBankDetails(): Promise<void> {
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("heading", { name: "Employment Details", exact: true }).waitFor();
  }

  async employmentDetailsAreDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Employment Details", exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Next", exact: true }).isVisible())
    );
  }

  async continueEmploymentDetails(): Promise<void> {
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("heading", { name: "Monthly Expenses", exact: true }).waitFor();
  }

  async monthlyExpensesAreDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Monthly Expenses", exact: true }).isVisible()) &&
      (await this.page
        .getByRole("checkbox", {
          name: "I read and accept the income, liability and lifestyle expense declaration."
        })
        .isVisible()) &&
      (await this.page.getByRole("checkbox", { name: "I do not have any liabilities" }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Submit", exact: true }).isVisible())
    );
  }

  async submitExpensesDeclaration(): Promise<void> {
    await this.page
      .getByRole("checkbox", {
        name: "I read and accept the income, liability and lifestyle expense declaration."
      })
      .check();
    await this.page.getByRole("checkbox", { name: "I do not have any liabilities" }).check();
    await this.page.getByRole("button", { name: "Submit", exact: true }).click();
    await this.page.getByRole("heading", { name: "You’re Almost Done!" }).waitFor();
  }

  async expensesConfirmationIsDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "You’re Almost Done!" }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Okay", exact: true }).isVisible())
    );
  }

  async dismissExpensesConfirmation(): Promise<void> {
    await this.page.getByRole("button", { name: "Okay", exact: true }).click();
    await this.page.getByRole("combobox", { name: "Select an option" }).waitFor();
  }

  async taxDeclarationIsDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("combobox", { name: "Select an option" }).isVisible()) &&
      (await this.page.getByRole("checkbox", {
        name: "I confirm that the above tax information is correct."
      }).isVisible())
    );
  }

  private async selectTaxDeclarationOption(combobox: Locator, fieldName: string, value: string): Promise<void> {
    const nativeOptions = await combobox.evaluate((element) => {
      if (!(element instanceof HTMLSelectElement)) {
        return null;
      }
      return Array.from(element.options, (option) => ({
        label: option.label.trim(),
        value: option.value
      }));
    });
    if (nativeOptions) {
      const option = nativeOptions.find(
        ({ label }) => label.toLocaleLowerCase() === value.trim().toLocaleLowerCase()
      );
      if (!option) {
        throw new Error(
          `Tax declaration option "${value}" is unavailable for "${fieldName}". ` +
            `Available options: ${nativeOptions.map(({ label }) => label).join(", ")}.`
        );
      }
      await combobox.selectOption(option.value);
      return;
    }

    await combobox.click();
    const listbox = this.page.getByRole("listbox");
    const optionItems = listbox.getByRole("option");
    await optionItems.first().waitFor();
    const labels = (await optionItems.allTextContents()).map((label) => label.trim());
    const selectedLabel = labels.find(
      (label) => label.toLocaleLowerCase() === value.trim().toLocaleLowerCase()
    );
    if (!selectedLabel) {
      throw new Error(
        `Tax declaration option "${value}" is unavailable for "${fieldName}". Available options: ${labels.join(", ")}.`
      );
    }
    await listbox.getByRole("option", { name: selectedLabel, exact: true }).click();
  }

  async completeTaxDeclaration(): Promise<void> {
    const data = environment.rentSavvyE2e;
    await this.selectTaxDeclarationOption(
      this.page.getByRole("combobox", { name: "Select an option" }),
      "tax residency",
      data.taxResidentOutsideUae!
    );
    await this.selectTaxDeclarationOption(
      this.page.getByRole("combobox", { name: "Choose option" }).first(),
      "tax identification number",
      data.hasTin!
    );
    if (data.hasTin === "No") {
      await this.page.getByRole("combobox", { name: "Select reason" }).click();
      const reasonOption = this.page.getByText(data.noTinReason!, { exact: false }).last();
      await reasonOption.waitFor({ state: "visible" });
      await reasonOption.click();
    }
    const citizenshipField = this.page.getByRole("combobox", { name: "Choose option" }).last();
    await this.selectTaxDeclarationOption(
      citizenshipField,
      "citizenship",
      data.hasMultipleCitizenships!
    );
    await this.page
      .getByRole("checkbox", { name: "I confirm that the above tax information is correct." })
      .check();
  }

  async taxDeclarationMatchesConfiguredFixtures(): Promise<boolean> {
    const text = await this.page.locator("main").innerText();
    const data = environment.rentSavvyE2e;
    return (
      text.includes(data.taxResidentOutsideUae ?? "") &&
      text.includes(data.hasTin ?? "") &&
      text.includes(data.hasMultipleCitizenships ?? "") &&
      (await this.page
        .getByRole("checkbox", { name: "I confirm that the above tax information is correct." })
        .isChecked())
    );
  }

  async continueTaxDeclaration(): Promise<void> {
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("button", { name: "Choose File", exact: true }).waitFor();
  }

  async documentUploadPageIsDisplayed(): Promise<boolean> {
    const fileInputs = this.page.locator('input[type="file"]');
    const accepts = await fileInputs.evaluateAll((inputs) =>
      inputs.map((input) => (input.getAttribute("accept") ?? "").toLocaleLowerCase())
    );
    const pdfInputCount = accepts.filter((accept) =>
      accept.split(",").some((type) => type.includes("pdf"))
    ).length;
    return (
      (await this.page.getByText("Salary Certificate", { exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Choose File", exact: true }).isVisible()) &&
      pdfInputCount === 1
    );
  }

  async uploadConfiguredSalaryCertificate(): Promise<void> {
    const salaryCertificate = await validatePdfFixture(
      environment.rentSavvyE2e.salaryCertificatePdfPath,
      "E2E_SALARY_CERTIFICATE_PDF_PATH"
    );
    const allFileInputs = this.page.locator('input[type="file"]');
    const accepts = await allFileInputs.evaluateAll((inputs) =>
      inputs.map((input) => (input.getAttribute("accept") ?? "").toLocaleLowerCase())
    );
    const pdfInputIndexes = accepts.flatMap((accept, index) =>
      accept.split(",").some((type) => type.includes("pdf")) ? [index] : []
    );
    if (pdfInputIndexes.length !== 1) {
      throw new Error(`Expected one Salary Certificate PDF upload field but found ${pdfInputIndexes.length}.`);
    }
    await allFileInputs.nth(pdfInputIndexes[0]).setInputFiles(salaryCertificate);
    await this.page.getByText(path.basename(salaryCertificate), { exact: true }).waitFor();
    await this.page.getByRole("button", { name: "Remove file", exact: true }).waitFor();
  }

  async salaryCertificateIsReadyToContinue(): Promise<boolean> {
    return (
      (await this.page
        .getByText(path.basename(environment.rentSavvyE2e.salaryCertificatePdfPath), {
          exact: true
        })
        .isVisible()) &&
      (await this.page.getByRole("button", { name: "Remove file", exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Next", exact: true }).isVisible())
    );
  }

  async applicationConsentPageIsDisplayed(): Promise<boolean> {
    return (
      (await this.page
        .getByRole("checkbox", { name: "I agree to the terms and conditions." })
        .isVisible()) &&
      (await this.page.getByRole("button", { name: "Submit", exact: true }).isVisible())
    );
  }

  async acceptApplicationConsent(): Promise<void> {
    await this.page.getByRole("checkbox", { name: "I agree to the terms and conditions." }).check();
  }

  async applicationConsentIsAccepted(): Promise<boolean> {
    return this.page
      .getByRole("checkbox", { name: "I agree to the terms and conditions." })
      .isChecked();
  }

  async continueToUploadConfirmation(): Promise<void> {
    await this.page.getByRole("button", { name: "Next", exact: true }).click();
    await this.page.getByRole("heading", { name: "Confirm Upload", exact: true }).waitFor();
  }

  async uploadedDocumentsConfirmationIsDisplayed(): Promise<boolean> {
    return (
      (await this.page.getByRole("heading", { name: "Confirm Upload", exact: true }).isVisible()) &&
      (await this.page.getByRole("button", { name: "Confirm", exact: true }).isVisible())
    );
  }

  async confirmUploadedDocuments(): Promise<void> {
    await this.page.getByRole("button", { name: "Confirm", exact: true }).click();
    await this.page
      .getByRole("checkbox", { name: "I agree to the terms and conditions." })
      .waitFor();
  }

  async submitApplication(): Promise<void> {
    const settings = environment.rentSavvyE2e;
    if (!settings.allowSubmissions || !settings.acceptDeclarations || !settings.acceptTerms) {
      throw new Error(
        "Application submission requires all sandbox submission, declaration, and terms opt-ins."
      );
    }
    await this.page.getByRole("button", { name: "Submit", exact: true }).click();
    await this.page
      .getByRole("heading", { name: "Application Submitted Successfully", exact: true })
      .waitFor();
  }

  async submissionConfirmationIsDisplayed(expectedHeading: string): Promise<boolean> {
    const bodyText = await this.page.locator("body").innerText();
    return (
      (await this.page.getByRole("heading", { name: expectedHeading, exact: true }).isVisible()) &&
      bodyText.includes("Your application has been received and is now being assessed.") &&
      bodyText.includes("Once the review is complete you will be notified with your offer.") &&
      (await this.page
        .getByRole("button", { name: "Track Application", exact: true })
        .isVisible()) &&
      (await this.page
        .getByRole("button", { name: "Return To Dashboard", exact: true })
        .isVisible())
    );
  }
}
