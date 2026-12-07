import path from "node:path";
import { readFile } from "node:fs/promises";
import { environment } from "../../config/environment";
import {
  AppDropdownComponent,
  optionsBelow,
  type DropdownOptionPosition
} from "../components/app-dropdown.component";
import { RentSavvyAppLauncherComponent } from "../components/rent-savvy-app-launcher.component";
import { normalizeAppText, RentSavvyAppScreen } from "./rent-savvy-app-screen";

const yesNoBelow = optionsBelow(["Yes", "No"], 86, 128);
const accountTypesBelow = optionsBelow(["Current account", "Saving account"], 86, 128);
const yesNoAbove: Record<string, DropdownOptionPosition> = {
  Yes: { edge: "top", offset: 216 },
  No: { edge: "top", offset: 89 }
};
const noTinReasonsAbove: Record<string, DropdownOptionPosition> = {
  "Country/Jurisdiction does not issue TINs.": { edge: "top", offset: 435 },
  "Country/jurisdiction does not require me to provide my TIN.": { edge: "top", offset: 247 },
  "Unable to obtain a TIN": { edge: "top", offset: 89 }
};

const taxResidencyLabel = "Are you a tax resident of any country other than the UAE? *";
const tinLabel = "Do you have a Tax Identification Number? *";
const noTinReasonLabel = "Reason for no Tax Identification Number *";
const citizenshipLabel = "Do you have multiple passports or citizenships? *";
const salaryAccountConfirmation = "I confirm this is my salary crediting account";
const referenceMobileHint = "Enter reference mobile";
const continuePrompt = "Please continue your rent plan application";
const connectSalaryAccountPrompt = "Connect the account your salary is paid into";
const expensesDeclaration =
  "I read and accept the income, liability and lifestyle expense declaration.";
const noLiabilities = "I do not have any liabilities";
const taxConfirmation = "I confirm that the above tax information is correct.";
const termsAgreement = "I agree to the terms and conditions.";
const deviceDownloads = "/sdcard/Download";

function amountValue(text: string): number {
  return Number(text.replace(/[^\d.]/g, ""));
}

const amountPattern = /^[\d,]+(\.\d+)?$/;
const isAmount = (text: string) => amountPattern.test(text);
// "26/11/2026" on the offer, "26 Nov, 2026" on the repayment schedule.
const slashDate = /(\d{2})\/(\d{2})\/(\d{4})/;
const scheduleDate = /^(\d{2}) (\w{3}), (\d{4})$/;

function parseSlashDate(text: string): Date | undefined {
  const match = text.match(slashDate);
  return match ? new Date(Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]))) : undefined;
}

function parseScheduleDate(text: string): Date | undefined {
  const match = text.replace(/^Due by /, "").match(scheduleDate);
  return match ? new Date(`${match[1]} ${match[2]} ${match[3]} UTC`) : undefined;
}

// The amount shown within a few labels after the first label matching `label`.
function amountAfter(texts: string[], label: (text: string) => boolean, within = 3): number | undefined {
  for (let index = 0; index < texts.length; index++) {
    if (!label(texts[index])) continue;
    const amount = texts.slice(index + 1, index + 1 + within).find(isAmount);
    if (amount) return amountValue(amount);
  }
  return undefined;
}

export interface RentPlanOfferFigures {
  headerMonthly: number;
  firstPayment: number;
  monthlyCount: number;
  monthlyPayment: number;
  moveInDate: Date;
  monthlyStartDate: Date;
  tenureStart: Date;
  tenureEnd: Date;
  planAmount: number;
  profitRatePercent: number;
  profit: number;
  planTenureMonths: number;
  repayable: number;
  facilitationFee: number;
  rentPaidUpfront: number;
  totalOver12Payments: number;
  onboardingFee: number;
}

export interface RepaymentSchedule {
  title: string;
  total: number;
  rows: Array<{ label: string; due: Date; amount: number }>;
}

export class TenantAppRentPlanApplicationPage extends RentSavvyAppScreen {
  // With a single Rent Plan the home card already shows it (and the only "view more" belongs to
  // Savvy Benefits); with several, the plan is chosen from the "My Homes" list.
  // `onScreen` is called on each screen passed on the way (home banner, Connect Bank, skip popup),
  // e.g. to check its UI text baseline.
  async openAssignedRentPlan(
    unitNumber: string,
    buildingName: string,
    onScreen: (screen: string) => Promise<unknown> = async () => undefined
  ): Promise<void> {
    await this.selectRentPlan(unitNumber, buildingName);
    const prompt = await this.waitForAnyText([continuePrompt, connectSalaryAccountPrompt]);
    if (prompt === connectSalaryAccountPrompt) {
      await onScreen("Link bank account home banner");
      await this.skipConnectingSalaryAccount(onScreen);
    }
    await this.waitForText(continuePrompt);
  }

  // Since tenant build 1.0.0 (9) a new plan first asks to connect the salary account through Lean.
  // The E2E enters and verifies the account manually on the bank step instead, so it skips this.
  async skipConnectingSalaryAccount(onScreen: (screen: string) => Promise<unknown> = async () => undefined): Promise<void> {
    await this.tapDescription("Connect");
    await this.waitForText("Connect Bank");
    await onScreen("Connect bank");
    await this.tapDescription("Skip For Now");
    await this.waitForText("Are you sure you want to skip this step?");
    await onScreen("Skip connecting bank popup");
    await this.tapDescription("Skip For Now");
  }

  // The home card shows the selected Rent Plan; the choice survives app relaunches. An app kept
  // signed in in the background holds the list it last loaded, so a plan sent since then only
  // appears after relaunching the app.
  async selectRentPlan(unitNumber: string, buildingName: string): Promise<void> {
    const homeCard = this.byDescriptionContaining(buildingName);
    if (await homeCard.isDisplayed().catch(() => false)) {
      return;
    }
    if (!(await this.findInRentPlanList(unitNumber))) {
      await new RentSavvyAppLauncherComponent(this.driver).launch("tenant");
      await this.waitForAnyText(["My Home"], 60_000);
      if (await homeCard.isDisplayed().catch(() => false)) {
        return;
      }
      if (!(await this.findInRentPlanList(unitNumber))) {
        throw new Error(`Rent Plan for unit ${unitNumber} is not listed for the tenant.`);
      }
    }
    await this.byDescriptionContaining(unitNumber).click();
    await homeCard.waitForDisplayed({ timeout: 30_000 });
  }

  private async findInRentPlanList(unitNumber: string): Promise<boolean> {
    await this.tapDescriptionStartingWith("view more");
    await this.waitForText("Select Your Rent Plan");
    const plan = this.byDescriptionContaining(unitNumber);
    return this.driver
      .waitUntil(
        async () => {
          if (await plan.isDisplayed()) {
            return true;
          }
          await this.scroll("down");
          return false;
        },
        { timeout: 30_000 }
      )
      .then(() => true)
      .catch(() => false);
  }

  async continueApplication(): Promise<void> {
    await this.tapDescription("Continue");
    await this.waitForText("Property Details");
  }

  async requestedRentPlanAmount(): Promise<number> {
    // The label sits just above the footer, so scroll to the numeric input itself.
    await this.scrollIntoView('className("android.widget.EditText").textMatches("^[0-9][0-9,.]*$")');
    return amountValue(await this.byHint("0.00").getText());
  }

  async continueToBankDetails(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Bank Details");
  }

  async enterBankAndReferenceDetails(): Promise<void> {
    const data = environment.rentSavvyE2e;
    // Editing the IBAN clears the bank selection, so enter it first.
    await this.fillByHint("AEXXXXXXXXXXXXXXXXXXXXXXXXX", data.bankIban!.replaceAll(/\s/g, ""));
    await this.hideKeyboard();
    await new AppDropdownComponent(this.driver, "Bank name *").search(
      data.appBankName,
      data.appBankName.split(" ").slice(0, 2).join(" ")
    );
    // A tenant without saved details starts with no account type or reference relation.
    await new AppDropdownComponent(this.driver, "Salary account type *").select(
      data.bankAccountType!,
      accountTypesBelow
    );
    await this.scrollToText("Reference relation *");
    await this.fillByHint("Enter reference name", data.referenceName!);
    await this.fillByHint(referenceMobileHint, data.referencePhone!.replaceAll(/\D/g, ""));
    await this.hideKeyboard();
    // Searchable since tenant build 1.0.0 (9).
    await new AppDropdownComponent(this.driver, "Reference relation *").search(data.referenceRelation!);
  }

  async bankDetailsMismatches(): Promise<string[]> {
    const data = environment.rentSavvyE2e;
    await this.scroll("up");
    await this.scrollToText("Bank name *");
    const expected: Array<[string, string, string]> = [
      ["bank name", await new AppDropdownComponent(this.driver, "Bank name *").selectedValue(), data.appBankName],
      [
        "IBAN",
        (await this.byHint("AEXXXXXXXXXXXXXXXXXXXXXXXXX").getText()).replaceAll(/\s/g, ""),
        data.bankIban!.replaceAll(/\s/g, "").toUpperCase()
      ],
      ["account type", await new AppDropdownComponent(this.driver, "Salary account type *").selectedValue(), data.bankAccountType!]
    ];
    await this.scrollToText("Reference relation *");
    expected.push(
      ["reference name", await this.byHint("Enter reference name").getText(), data.referenceName!],
      ["reference mobile", await this.byHint(referenceMobileHint).getText(), data.referencePhone!.replaceAll(/\D/g, "")],
      ["reference relation", await new AppDropdownComponent(this.driver, "Reference relation *").selectedValue(), data.referenceRelation!]
    );
    return expected
      .filter(([, actual, wanted]) => actual !== wanted)
      .map(([name, actual, wanted]) => `${name}: expected "${wanted}", found "${actual}"`);
  }

  async verifyBankAccount(): Promise<void> {
    await this.scrollToText("Salary account type *");
    if (await this.byDescription("Verify").isExisting()) {
      await this.tapDescription("Verify");
    }
    await this.byDescriptionContaining("Verified").waitForExist({ timeout: 30_000 });
    await this.ensureOptionChecked(salaryAccountConfirmation);
  }

  async bankAccountIsVerified(): Promise<boolean> {
    return (
      (await this.byDescriptionContaining("Verified").isExisting()) &&
      (await this.isOptionChecked(salaryAccountConfirmation))
    );
  }

  async continueToEmploymentDetails(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Employment Details");
  }

  // A tenant without saved employment details starts with these fields empty; filled fields keep
  // their value because the dropdowns skip an option that is already selected.
  async completeEmploymentDetails(): Promise<void> {
    const data = environment.rentSavvyE2e.employment;
    const dropdowns: Array<[string, string]> = [
      ["Job title / designation *", data.jobTitle],
      ["Employer name *", data.employerName],
      ["Employer registered in *", data.employerRegisteredIn],
      ["Employer type *", data.employerType],
      ["Professional category *", data.professionalCategory],
      ["Employer industry *", data.employerIndustry]
    ];
    await this.scrollToTop();
    await this.pickDefaultEmploymentStartDate();
    for (const [label, value] of dropdowns) {
      await this.scrollLabelToUpperHalf(label);
      await new AppDropdownComponent(this.driver, label).search(value);
    }
    const textFields: Array<[string, string, string]> = [
      ["Salary pay day *", "Enter date of month (1-31)", data.salaryPayDay],
      ["Employment city (UAE cities only) *", "Enter city", data.city],
      ["Work address *", "Enter Address here", data.workAddress],
      ["PO Box *", "Enter P.O. Box", data.poBox],
      ["Work email *", "Enter work email", data.workEmail!]
    ];
    for (const [label, hint, value] of textFields) {
      await this.scrollLabelToUpperHalf(label);
      if (!(await this.byHint(hint).getText()).trim() || (await this.byHint(hint).getText()) === hint) {
        await this.fillByHint(hint, value);
        await this.hideKeyboard();
      }
    }
  }

  // The start date is a wheel picker; tapping its highlighted row accepts the date it offers.
  private async pickDefaultEmploymentStartDate(): Promise<void> {
    const label = "Employment start date *";
    await this.scrollLabelToUpperHalf(label);
    const field = this.driver.$(
      `(//android.widget.TextView[@text="${label}"]/following-sibling::*[1]/descendant-or-self::*[@clickable="true"])[1]`
    );
    if (!normalizeAppText((await field.getAttribute("content-desc")) ?? "").startsWith("- / - / -")) {
      return;
    }
    let rect = await this.driver.getElementRect(await field.elementId);
    const { height } = await this.driver.getWindowRect();
    if (rect.y > height * 0.45) {
      await this.dragScreen(rect.y, Math.round(height * 0.25));
      rect = await this.driver.getElementRect(await field.elementId);
    }
    await field.click();
    await this.driver.pause(1_000);
    await this.tapAt(rect.x + Math.round(rect.width / 2), rect.y + rect.height + 381);
    await this.driver.waitUntil(
      async () =>
        !normalizeAppText((await field.getAttribute("content-desc")) ?? "").startsWith("- / - / -"),
      { timeout: 5_000, timeoutMsg: "The employment start date was not set." }
    );
  }

  async continueToExpenses(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Monthly Expenses");
  }

  async acceptExpensesDeclarationAndSubmit(): Promise<void> {
    await this.ensureOptionChecked(expensesDeclaration);
    await this.ensureOptionChecked(noLiabilities);
    await this.tapDescription("Submit");
    await this.waitForText("You're almost done !");
  }

  async dismissExpensesConfirmation(): Promise<void> {
    // "Okay" until the tenant build of 2 Dec 2026.
    await this.tapDescription("Continue");
    await this.waitForText("Tax Declaration");
  }

  async completeTaxDeclaration(): Promise<void> {
    const data = environment.rentSavvyE2e;
    await new AppDropdownComponent(this.driver, taxResidencyLabel).select(
      data.taxResidentOutsideUae!,
      yesNoBelow
    );
    await new AppDropdownComponent(this.driver, tinLabel).select(data.hasTin!, yesNoBelow);
    await new AppDropdownComponent(this.driver, noTinReasonLabel).select(
      data.noTinReason!,
      noTinReasonsAbove
    );
    await new AppDropdownComponent(this.driver, citizenshipLabel).select(
      data.hasMultipleCitizenships!,
      yesNoAbove
    );
    await this.ensureOptionChecked(taxConfirmation);
  }

  async taxDeclarationMismatches(): Promise<string[]> {
    const data = environment.rentSavvyE2e;
    const expected: Array<[string, string]> = [
      [taxResidencyLabel, data.taxResidentOutsideUae!],
      [tinLabel, data.hasTin!],
      [noTinReasonLabel, data.noTinReason!],
      [citizenshipLabel, data.hasMultipleCitizenships!]
    ];
    const mismatches: string[] = [];
    for (const [label, wanted] of expected) {
      const actual = await new AppDropdownComponent(this.driver, label).selectedValue();
      if (actual !== wanted) {
        mismatches.push(`${label} expected "${wanted}", found "${actual}"`);
      }
    }
    if (!(await this.isOptionChecked(taxConfirmation))) {
      mismatches.push("tax confirmation is not ticked");
    }
    return mismatches;
  }

  async continueToDocumentUpload(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Upload Document");
  }

  async uploadSalaryCertificate(localPath: string): Promise<string> {
    const fileName = path.basename(localPath);
    const devicePath = `${deviceDownloads}/${fileName}`;
    await this.driver.pushFile(devicePath, (await readFile(localPath)).toString("base64"));
    // Index the file so the picker lists it under Recent. Picking through the Downloads root
    // hands the app a raw: path, and the submission then never completes on the sandbox.
    await this.driver.execute("mobile: broadcast", {
      action: "android.intent.action.MEDIA_SCANNER_SCAN_FILE",
      uri: `file://${devicePath}`
    });
    await this.tapDescriptionStartingWith("Salary Certificate *");
    const pickedFile = this.byText(fileName);
    await pickedFile.waitForDisplayed({
      timeout: 20_000,
      timeoutMsg: `${fileName} is not listed under Recent in the file picker.`
    });
    await pickedFile.click();
    await this.byDescription(fileName).waitForDisplayed({ timeout: 20_000 });
    return fileName;
  }

  async continueToUploadConfirmation(): Promise<void> {
    await this.tapDescription("Next");
    await this.waitForText("Confirm Upload");
  }

  async confirmUpload(): Promise<void> {
    await this.tapDescription("Confirm");
    await this.waitForText("Consent To Below Terms", 60_000);
  }

  async acceptConsents(): Promise<void> {
    await this.ensureOptionChecked(termsAgreement);
  }

  async submitApplication(): Promise<void> {
    await this.tapDescription("Submit");
    await this.waitForText("Application Submitted Successfully", 60_000);
  }

  async trackApplication(): Promise<void> {
    await this.tapDescription("Track Application");
    await this.waitForText("Track application");
  }

  // The terms are generated once the sandbox has processed the submission, after which the
  // home card offers Review; relaunching refreshes it.
  async openTermsReview(relaunch: () => Promise<void>): Promise<void> {
    await this.waitForControlAfterRelaunch(
      "Review",
      relaunch,
      "The sandbox had not finished assessing the submitted application (the tenant portal shows " +
        '"Getting your next step ready"). Raise E2E_APPROVAL_TIMEOUT_MS or rerun when the sandbox is less busy.'
    );
    await this.tapDescription("Review");
    await this.waitForText("Review and accept the terms and conditions");
  }

  // Checks the home card for the control, relaunching the app to refresh it until the approval
  // timeout passes. The deadline is checked every round, so a slow round can't stretch the wait.
  // A prompt tells apart cards that reuse a control's label (Review opens the terms, then the offer).
  private async waitForControlAfterRelaunch(
    description: string,
    relaunch: () => Promise<void>,
    timeoutMsg: string,
    prompt?: string
  ): Promise<void> {
    const control = this.byDescription(description);
    const isShown = async () =>
      (await control.isDisplayed().catch(() => false)) && (!prompt || (await this.textContaining(prompt)) !== undefined);
    const deadline = Date.now() + environment.rentSavvyE2e.approvalTimeoutMs;
    for (;;) {
      // A transient Appium error during this wait should not end it.
      try {
        if ((await isShown()) || ((await this.scroll("down")) && (await isShown()))) {
          return;
        }
      } catch {
        // Retry after the relaunch.
      }
      if (Date.now() >= deadline) {
        throw new Error(timeoutMsg);
      }
      await this.driver.pause(5_000);
      await relaunch().catch(() => undefined);
    }
  }


  async acceptTerms(): Promise<void> {
    await this.ensureOptionChecked(termsAgreement);
    await this.tapDescription("Accept");
    await this.waitForText("Terms and conditions accepted", 60_000);
  }

  async dismissTermsConfirmation(): Promise<void> {
    await this.tapDescription("Okay");
    await this.waitForAnyText(["My Home"]);
  }

  // The sandbox approves the application asynchronously; relaunching refreshes the home card.
  // Since tenant build 1.0.0 (9) the approved card reads "...Please review the offer." with Review.
  async openOfferWhenApproved(relaunch: () => Promise<void>): Promise<void> {
    await this.waitForControlAfterRelaunch(
      "Review",
      relaunch,
      "The sandbox did not approve the application in time.",
      "Please review the offer"
    );
    await this.tapDescription("Review");
    await this.waitForText("Rent plan offer");
  }

  // The info icon beside "First payment" has no label, so tap just right of the label.
  async openFirstPaymentInfo(): Promise<void> {
    const label = this.byText("First payment");
    await label.waitForDisplayed({ timeout: 10_000 });
    const rect = await this.driver.getElementRect(await label.elementId);
    await this.tapAt(rect.x + rect.width + 30, rect.y + Math.round(rect.height / 2));
  }

  // Accept opens an "Accept this offer" sheet explaining the onboarding fee.
  async acceptOffer(): Promise<void> {
    await this.scrollToDescriptionContaining("Accept");
    await this.tapDescription("Accept");
    await this.waitForText("Accept this offer");
  }

  // Proceed To Pay opens the card payment screen; nothing is charged yet.
  async proceedToOnboardingFeePayment(): Promise<void> {
    await this.tapDescription("Proceed To Pay");
    await this.waitForText("Onboarding Fee Payment", 60_000);
  }

  // Saved cards are labelled with their last four digits, e.g. "* 4242".
  savedCard(lastFourDigits: string) {
    return this.driver.$(
      `//*[@clickable="true" and starts-with(@content-desc,"*") and substring(@content-desc, string-length(@content-desc) - 3) = "${lastFourDigits}"]`
    );
  }

  async selectSavedCard(lastFourDigits: string): Promise<void> {
    await this.savedCard(lastFourDigits).click();
    await this.driver.pause(800);
  }

  // The sandbox reports declined charges inside a 200 response and the app stays on the payment
  // screen without a message, so a payment that never leaves this screen counts as failed.
  async payOnboardingFee(): Promise<void> {
    await this.tapDescription("Pay Onboarding Fee");
    const paymentScreenClosed = await this.driver
      .waitUntil(async () => !(await this.isTextDisplayed("Onboarding Fee Payment")), {
        timeout: 60_000,
        interval: 1_000
      })
      .then(() => true)
      .catch(() => false);
    if (!paymentScreenClosed) {
      throw new Error(
        "The onboarding fee payment did not complete: the app stayed on the payment screen without " +
          "showing an error. The sandbox has been returning status FAILED for the saved card."
      );
    }
  }

  // The offer keeps the plan details in a collapsed "Rent plan breakdown" section.
  async expandRentPlanBreakdown(): Promise<void> {
    await this.scrollToDescriptionContaining("Rent plan breakdown");
    if (!(await this.isTextDisplayed("Your rent plan"))) {
      await this.tapDescriptionStartingWith("Rent plan breakdown");
      await this.waitForText("Your rent plan");
    }
    await this.scrollToTop();
  }

  // Amounts on the offer, keyed by their label; a label ending in "(" matches its prefix
  // (e.g. "Profit (" for "Profit (8.19%)").
  // Reads every figure on the offer (breakdown expanded), scrolling once through the screen.
  async offerFigures(): Promise<RentPlanOfferFigures> {
    await this.expandRentPlanBreakdown();
    const texts: string[] = [];
    for (let swipe = 0; swipe < 6; swipe++) {
      const screen = await this.orderedTexts();
      texts.push(...screen);
      if (!(await this.scroll("down")) && swipe > 0) break;
    }
    await this.scrollToTop();
    const amount = (label: string | RegExp, within = 3) => {
      const value = amountAfter(
        texts,
        (text) => (typeof label === "string" ? text === label : label.test(text)),
        within
      );
      if (value === undefined) throw new Error(`No amount found after "${label}" on the offer.`);
      return value;
    };
    const textMatching = (pattern: RegExp) => {
      const text = texts.find((item) => pattern.test(item));
      if (!text) throw new Error(`Nothing matching ${pattern} on the offer.`);
      return text;
    };
    const monthlyLabel = textMatching(/^\d+ monthly payments$/);
    const tenure = textMatching(/^\d{2}\/\d{2}\/\d{4} - \d{2}\/\d{2}\/\d{4}$/).split(" - ");
    const profitLabel = textMatching(/^Profit \([\d.]+%\)$/);
    return {
      headerMonthly: amount("Monthly rent payment"),
      firstPayment: amount("First payment", 1),
      monthlyCount: Number(monthlyLabel.split(" ")[0]),
      // The header repeats "N monthly payments" without an amount; the row has one right after it.
      monthlyPayment: amount(/^\d+ monthly payments$/, 1),
      moveInDate: parseSlashDate(textMatching(/^Due before you move in on /))!,
      monthlyStartDate: parseSlashDate(textMatching(/^Due on 5th of every month starting /))!,
      tenureStart: parseSlashDate(tenure[0])!,
      tenureEnd: parseSlashDate(tenure[1])!,
      planAmount: amount("Plan amount", 1),
      profitRatePercent: Number(profitLabel.match(/([\d.]+)%/)![1]),
      profit: amount(profitLabel, 1),
      planTenureMonths: Number(textMatching(/^\d+ Months?$/).split(" ")[0]),
      repayable: amount("Rent plan repayable", 1),
      facilitationFee: amount("Our facilitation fee", 1),
      rentPaidUpfront: amount("Rent paid upfront", 1),
      totalOver12Payments: amount("Total over 12 payments", 1),
      onboardingFee: amount("One-time onboarding fee", 1)
    };
  }

  // "View repayment schedule" opens a sheet listing every payment; rows are collected while
  // scrolling and keyed by their due date.
  async repaymentSchedule(): Promise<RepaymentSchedule> {
    await this.scrollToDescriptionContaining("View repayment schedule");
    await this.tapDescriptionStartingWith("View repayment schedule");
    await this.waitForText("Repayment schedule");
    let title = "";
    let total = Number.NaN;
    const rows = new Map<string, { label: string; due: Date; amount: number }>();
    for (let swipe = 0; swipe < 6; swipe++) {
      const texts = await this.orderedTexts();
      title ||= texts.find((text) => /^Rent plan in \d+ payments$/.test(text)) ?? "";
      const totalText = texts.find((text) => text.endsWith(", including profit and fees."));
      if (totalText) total = amountValue(totalText.replace(", including profit and fees.", ""));
      texts.forEach((text, index) => {
        const next = texts[index + 1] ?? "";
        if (text === "Before move in" && isAmount(next)) {
          const due = texts.slice(index + 2, index + 4).map(parseScheduleDate).find(Boolean);
          rows.set(text, { label: text, due: due!, amount: amountValue(next) });
        } else if (scheduleDate.test(text) && isAmount(next)) {
          rows.set(text, { label: text, due: parseScheduleDate(text)!, amount: amountValue(next) });
        }
      });
      const before = rows.size;
      if (!(await this.scroll("down")) && rows.size === before && swipe > 0) break;
    }
    await this.tapDescription("Got It");
    await this.waitForText("Rent plan offer");
    const ordered = [...rows.values()].sort((a, b) => a.due.getTime() - b.due.getTime());
    return { title, total, rows: ordered };
  }

  async offerAmounts(labels: string[]): Promise<Record<string, number>> {
    const texts = await this.allTextsOnScreen();
    return Object.fromEntries(
      labels.map((label) => {
        const index = texts.findIndex((text) => (label.endsWith("(") ? text.startsWith(label) : text === label));
        return [label, index >= 0 ? amountValue(texts[index + 1] ?? "") : Number.NaN];
      })
    );
  }
}
