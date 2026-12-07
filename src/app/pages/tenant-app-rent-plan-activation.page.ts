import { environment } from "../../config/environment";
import { RentSavvyAppScreen } from "./rent-savvy-app-screen";
import { UaePassAppPage } from "./uae-pass-app.page";

// A step the home screen asks for next: the prompt on the home banner, the banner button, the
// screen it opens, the consent to tick, the button that accepts it and the confirmation shown.
export interface TenantConsentStep {
  prompt: string;
  action: string;
  title: string;
  consent: string;
  accept: string;
  confirmation: string;
}

// After the agreement is signed by both parties, the tenant accepts these in order; the banking
// partner applies the tenant's saved signature, so none of them goes through UAE PASS again.
export const activationConsents = {
  directDebit: {
    prompt: "Set up your monthly rent payments.",
    action: "Review",
    title: "Direct Debit Authority",
    consent: "I agree to the Direct Debit Authority.",
    accept: "Accept",
    confirmation: "Direct Debit accepted"
  },
  securityCheque: {
    prompt: "Secure your rent plan.",
    action: "Review",
    title: "Security Cheque",
    consent: "I agree to the security cheque terms",
    accept: "Accept",
    confirmation: "Security cheque accepted"
  },
  // Grouped consents (Approval documents, Offer to sell notice, Service contract) under one toggle.
  approvalDocuments: {
    prompt: "Sign your approval documents.",
    action: "Review",
    title: "Sign Approval Documents",
    consent: "I agree to all",
    accept: "Proceed",
    confirmation: "Approval Documents signed"
  },
  transferOfFunds: {
    prompt: "Approve the payment to your landlord.",
    action: "Review",
    title: "Transfer of funds to landlord",
    consent: "I agree to the Transfer of funds to landlord",
    accept: "Accept",
    confirmation: "Transfer of funds to Landlord accepted"
  }
} satisfies Record<string, TenantConsentStep>;

export const signAgreementPrompt = "You can now proceed by signing your tenancy agreement.";
export const awaitingCountersignPrompt =
  "Waiting for your landlord to countersign the tenancy agreement. We'll notify you when it's done.";
export const landlordDetailsPrompt = "Please review the landlord's details carefully.";
export const firstPaymentPrompt = "Complete your first month's payment to activate your rent plan.";

// UAE PASS web form shown inside the app (and on the landlord's web page) to authorise a signature.
const signingPasswordField = 'android=new UiSelector().resourceId("serverSignatureConsentForm-visibleCurrentPw")';
const authorizeSignatureButton = 'android=new UiSelector().resourceId("serverSignatureConsentForm-authorizeButton")';
// The "Sign in with UAE PASS" / "Sign with UAE PASS" buttons are SVG images without labels; on the
// auth success sheet the sheet's button is the last one in the tree.
const uaePassButton = '(//android.view.ViewGroup[@clickable="true"][./*[contains(name(), "SvgView")]])[last()]';
// The Lean payment sheet is a web view without accessibility nodes; Confirm spans its bottom.
const leanConfirmRatio = [540 / 1080, 2052 / 2400] as const;

export interface FirstMonthPayment {
  total: number;
  facilitationFee: number;
  rentPlanPayment: number;
  cardLabel: string;
  bankLabel: string;
}

function amount(text: string | undefined): number {
  return Number((text ?? "").replace(/[^\d.]/g, ""));
}

export class TenantAppRentPlanActivationPage extends RentSavvyAppScreen {
  private readonly uaePass = new UaePassAppPage(this.driver);

  // The home banner shows the next step once the backend has moved the application on, which can
  // lag behind the previous step; pull to refresh until it appears.
  async waitForHomePrompt(prompt: string, timeout = 120_000): Promise<void> {
    await this.driver.waitUntil(
      async () => {
        if (await this.byDescription("Home").isExisting()) {
          await this.tapDescription("Home");
        }
        if (await this.isTextDisplayed(prompt)) {
          return true;
        }
        await this.scroll("up");
        await this.driver.pause(3_000);
        return this.isTextDisplayed(prompt);
      },
      { timeout, interval: 2_000, timeoutMsg: `The tenant home screen did not ask: "${prompt}"` }
    );
  }

  // Sign Agreement → UAE PASS login (approved in the UAE PASS app with the PIN) → Sign with UAE PASS
  // → the signing password in UAE PASS's web form. A recent login skips straight to signing.
  async signTenancyAgreement(pin: string, signingPassword: string): Promise<string> {
    await this.waitForHomePrompt(signAgreementPrompt);
    await this.tapDescription("Sign Agreement");
    await this.waitForText("Tenancy Agreement");
    await this.tapUaePassButton();
    const next = await this.waitForSigningStep();
    if (next === "login") {
      await this.uaePass.approveLoginRequest(pin);
      await this.waitForText("Authentication Successful", 60_000);
      await this.tapUaePassButton();
    } else if (next === "authenticated") {
      await this.tapUaePassButton();
    }
    await this.authorizeSignature(signingPassword);
    await this.waitForText("Tenancy Agreement Signed", 120_000);
    const message = (await this.textContaining("You have successfully signed the Tenancy Agreement")) ?? "";
    await this.tapDescription("Okay");
    return message;
  }

  private async tapUaePassButton(): Promise<void> {
    const button = this.driver.$(uaePassButton);
    await button.waitForDisplayed({ timeout: 30_000 });
    await button.click();
  }

  private async waitForSigningStep(): Promise<"login" | "authenticated" | "signing"> {
    let step: "login" | "authenticated" | "signing" | undefined;
    await this.driver.waitUntil(
      async () => {
        if ((await this.driver.getCurrentPackage()) === environment.rentSavvyE2e.uaePass.appPackage) {
          step = "login";
        } else if (await this.isTextDisplayed("Authentication Successful")) {
          step = "authenticated";
        } else if (await this.driver.$(signingPasswordField).isExisting()) {
          step = "signing";
        }
        return step !== undefined;
      },
      { timeout: 60_000, interval: 1_000, timeoutMsg: "Sign with UAE PASS did not open UAE PASS or the signing form." }
    );
    return step!;
  }

  // The password must be typed key by key; a value set directly is not seen by the form. Closing
  // the keyboard would send Back and close the form, so Send is tapped with the keyboard open.
  private async authorizeSignature(signingPassword: string): Promise<void> {
    const field = this.driver.$(signingPasswordField);
    await field.waitForDisplayed({ timeout: 60_000 });
    await field.click();
    await this.driver.pause(800);
    await this.driver.keys([...signingPassword]);
    await this.driver.$(authorizeSignatureButton).click();
  }

  async acceptConsentStep(step: TenantConsentStep): Promise<string> {
    await this.waitForHomePrompt(step.prompt);
    await this.tapDescription(step.action);
    await this.waitForText(step.title);
    await this.ensureOptionChecked(step.consent);
    await this.tapDescription(step.accept);
    await this.waitForText(step.confirmation, 60_000);
    const texts = await this.visibleTexts();
    await this.tapDescription("Okay");
    return texts.join(" | ");
  }

  async openLandlordDetails(): Promise<{ name: string; iban: string }> {
    if (await this.isTextDisplayed("Landlord Details")) {
      // The push may open the details directly.
    } else if (await this.isTextDisplayed("Track application")) {
      await this.tapDescription("Verify");
    } else if (await this.byDescriptionStartingWith("In Progress,").isDisplayed().catch(() => false)) {
      await this.byDescriptionStartingWith("In Progress,").click();
      await this.waitForText("Track application");
      await this.tapDescription("Verify");
    } else {
      await this.waitForHomePrompt(landlordDetailsPrompt);
      await this.tapDescription("Verify");
    }
    await this.waitForText("Landlord Details");
    const [name] = await this.valuesAfter("Landlord full name", 1);
    const [iban] = await this.valuesAfter("Landlord IBAN", 1);
    return { name, iban };
  }

  async flagLandlordDetailsIncorrect(): Promise<void> {
    await this.openLandlordDetails();
    await this.tapDescription("Incorrect");
    await this.waitForText("Landlord details are incorrect?");
    const missing = await this.missingTexts([
      "Are you sure the landlord's name or bank details are incorrect?",
      "This will pause your rent plan until your broker checks the details."
    ]);
    if (missing.length) {
      throw new Error(`The incorrect landlord details confirmation is missing: ${missing.join(" | ")}.`);
    }
    await this.tapDescription("Yes, It’s Incorrect");
    await this.waitForText("Thanks for letting us know");
    await this.waitForText("We've paused the payment to your landlord while your broker checks the details.");
    await this.tapDescription("Back To Home");
    await this.waitForAnyText(["My Home", "My Homes"]);
  }

  async confirmLandlordDetails(): Promise<void> {
    await this.tapDescription("Correct");
    await this.driver.waitUntil(async () => !(await this.isTextDisplayed("Landlord Details")), {
      timeout: 30_000,
      timeoutMsg: "The landlord details stayed open after confirming them."
    });
  }

  // The first month is paid in two parts: the facilitation fee by card, the rent plan payment by
  // Lean bank transfer.
  async openFirstMonthPayment(): Promise<FirstMonthPayment> {
    await this.waitForHomePrompt(firstPaymentPrompt);
    await this.tapDescription("Pay by card");
    await this.waitForText("First month's payment");
    const texts = await this.orderedTexts();
    const after = (label: string, offset = 1) => texts[texts.indexOf(label) + offset];
    return {
      // "Total payable", "Pay by: <date>", amount.
      total: amount(after("Total payable", 2)),
      facilitationFee: amount(after("Our facilitation fee")),
      rentPlanPayment: amount(after("Rent plan payment")),
      cardLabel: after("Our facilitation fee", 2) ?? "",
      bankLabel: after("Rent plan payment", 2) ?? ""
    };
  }

  // Returns the amount Lean reports as transferred.
  async payFirstMonth(leanAccount: string): Promise<number> {
    await this.tapDescription("Proceed To Pay");
    await this.waitForText("Redirecting to your bank", 30_000);
    await this.driver.waitUntil(async () => !(await this.isTextDisplayed("Redirecting to your bank")), {
      timeout: 30_000
    });
    // The Lean sheet renders a few seconds after the redirect and has no nodes to wait for.
    await this.driver.waitUntil(
      async () => {
        await this.driver.pause(4_000);
        if (await this.isTextDisplayed("Select an account")) {
          return true;
        }
        await this.tapAtScreenRatio(...leanConfirmRatio);
        await this.driver.pause(4_000);
        return this.isTextDisplayed("Select an account");
      },
      { timeout: 60_000, interval: 1_000, timeoutMsg: "The Lean payment sheet did not open the account list." }
    );
    await this.driver.$(`android=new UiSelector().textStartsWith("${leanAccount}")`).click();
    await this.byText("Confirm and pay").click();
    await this.waitForText("Payment successful", 60_000);
    // "Your payment of", "<amount>", " to <tenant> has been processed…" are separate labels.
    const [paid] = await this.valuesAfter("Your payment of", 1);
    await this.byText("Close").click();
    await this.waitForText("Payment Successful!", 60_000);
    await this.tapDescription("Done");
    return amount(paid);
  }

  async isRentPlanActive(unitNumber: string): Promise<boolean> {
    const card = this.driver.$(
      `//*[contains(@content-desc, "${unitNumber}") and contains(@content-desc, "Active")]`
    );
    return card.isExisting();
  }
}
