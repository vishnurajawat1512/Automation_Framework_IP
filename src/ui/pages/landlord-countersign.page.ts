import type { Page } from "playwright";

// The landlord's countersigning page (tenant portal /esign/owner?token=…, from the broker's Notify
// message). The landlord verifies their email with a code, enters a payout IBAN, logs in to
// UAE PASS on the web (approved in the UAE PASS app) and authorises the signature with the
// UAE PASS signing password.
export class LandlordCountersignPage {
  constructor(private readonly page: Page) {}

  async openLandlordVerification(link: string): Promise<void> {
    await this.page.goto(link, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await this.page
      .getByRole("heading", { name: "Verify landlord details", exact: true })
      .waitFor({ timeout: 60_000 });
    await this.page.getByRole("heading", { name: "Confirm your name and IBAN", exact: true })
      .or(this.page.getByRole("button", { name: "Send verification code", exact: true }))
      .waitFor({ timeout: 60_000 });
  }

  async sendLandlordVerificationCode(): Promise<void> {
    const sendButton = this.page.getByRole("button", {
      name: "Send verification code",
      exact: true
    });
    const otpPrompt = this.page.getByText("Enter the code we sent you", { exact: true });
    if (!(await otpPrompt.isVisible().catch(() => false))) {
      await this.page.waitForFunction(
        () => {
          const button = Array.from(document.querySelectorAll("button")).find(
            (element) => element.innerText.trim() === "Send verification code"
          );
          return Boolean(button && !button.disabled);
        },
        undefined,
        { timeout: 75_000 }
      );
      await sendButton.click();
    }
    await otpPrompt.waitFor({ timeout: 30_000 });
    await this.page.locator("input").first().waitFor({ state: "visible", timeout: 15_000 });
  }

  async verifyLandlordCorrectionCode(code: string): Promise<void> {
    await this.page.locator("input").first().fill(code);
    await this.page.getByRole("button", { name: "Continue", exact: true }).click();
    await this.page
      .getByRole("heading", { name: "Confirm your name and IBAN", exact: true })
      .waitFor({ timeout: 30_000 });
  }

  async submitCorrectedLandlordDetails(name: string, iban: string): Promise<void> {
    await this.page.getByPlaceholder("Full name", { exact: true }).fill(name);
    await this.page
      .getByPlaceholder("AE00 0000 0000 0000 0000 000", { exact: true })
      .fill(iban);
    await this.page.getByRole("button", { name: "Submit details", exact: true }).click();
    await this.page.getByRole("heading", { name: "Thank you", exact: true }).waitFor({
      timeout: 60_000
    });
    await this.page.getByText("Your details have been received.", { exact: true }).waitFor();
  }

  private signAgreementButton() {
    return this.page.getByRole("button", { name: "Sign Agreement", exact: true }).first();
  }

  async open(link: string): Promise<void> {
    await this.page.goto(link, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await this.page.getByText("Awaiting your signature").waitFor({ timeout: 60_000 });
  }

  // Deal and broker details are masked ("XXXXX") until the landlord's email is verified.
  async agreedRent(): Promise<string> {
    const text = await this.page.locator("body").innerText();
    return text.match(/Agreed annual rent\s+([\dX,.]+)/)?.[1] ?? "";
  }

  // The first Sign Agreement asks for the emailed 4-digit code.
  async verifyEmail(otp: string): Promise<string> {
    await this.signAgreementButton().click();
    await this.page.getByText("Enter the code we sent you").waitFor();
    const sentTo = (await this.page.getByText(/We sent a 4-digit code to/).innerText()).trim();
    await this.page.locator("#otp").fill(otp);
    // The page behind the dialog has its own "Verify Email" button, so take the dialog's (last) one.
    await this.page.getByRole("button", { name: "Verify", exact: true }).last().click();
    await this.page.waitForURL(/\/loan-application\/owner\/details/, { timeout: 60_000 });
    await this.page.getByText("Enter the code we sent you").waitFor({ state: "hidden" });
    // The details page reloads after verification; wait for the unmasked rent.
    await this.page.waitForFunction(
      () => /Agreed annual rent\s+[\d,.]+/.test(document.body.innerText),
      undefined,
      { timeout: 60_000 }
    );
    return sentTo;
  }

  // The second Sign Agreement asks for the payout IBAN (once), then shows the agreement documents.
  async openAgreementDocuments(iban: string): Promise<void> {
    await this.signAgreementButton().click();
    const ibanField = this.page.getByPlaceholder("Enter IBAN");
    const documents = this.page.getByText("Agreement Documents");
    await ibanField.or(documents).first().waitFor({ timeout: 30_000 });
    if (await ibanField.isVisible()) {
      await ibanField.fill(iban);
      await this.page.getByRole("button", { name: "Confirm", exact: true }).click();
    }
    await documents.waitFor({ timeout: 60_000 });
  }

  // Starts the UAE PASS web login and returns the number to pick in the UAE PASS app.
  async startUaePassLogin(login: string): Promise<string> {
    await this.page.getByRole("button", { name: "Sign in with UAE PASS", exact: true }).click();
    await this.page.locator("#username").waitFor({ timeout: 60_000 });
    await this.page.locator("#username").fill(login);
    await this.page.locator("#basicPasswordForm-submitButton").click();
    await this.page.getByText("Waiting for your confirmation").waitFor({ timeout: 60_000 });
    // The number is drawn by CSS from the card's data-after-content attribute, not as text.
    const code = await this.page.locator(".passcode-card").getAttribute("data-after-content", { timeout: 30_000 });
    if (!code || !/^\d+$/.test(code)) {
      throw new Error(`The UAE PASS login page did not show a number to match (got "${code}").`);
    }
    return code;
  }

  async signWithUaePass(signingPassword: string): Promise<string> {
    await this.page.getByText("Authentication Successful").waitFor({ timeout: 120_000 });
    await this.page.getByRole("button", { name: "Sign with UAE PASS", exact: true }).click();
    const password = this.page.locator("#serverSignatureConsentForm-visibleCurrentPw");
    await password.waitFor({ timeout: 90_000 });
    // Typed key by key: UAE PASS ignores a value set in one go.
    await password.pressSequentially(signingPassword, { delay: 50 });
    await this.page.locator("#serverSignatureConsentForm-authorizeButton").click();
    await this.page.waitForURL(/\/esign\/status/, { timeout: 120_000 });
    const message = this.page.getByText("Your documents have been successfully signed");
    await message.waitFor({ timeout: 60_000 });
    return message.innerText();
  }
}
