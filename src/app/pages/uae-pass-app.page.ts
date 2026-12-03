import { environment } from "../../config/environment";
import { RentSavvyAppScreen } from "./rent-savvy-app-screen";

const loginRequestTitle = "Login Request Alert";
const numberMatchPrompt = "Select a number below that matches the number displayed on the login portal";
// First-run walkthrough of the number-matching ("Web Authenticator Code") login.
const codeIntroTitles = [
  "Introducing Web Authenticator Code",
  "Sign In With Your Account:",
  "Check The Code",
  "Check The UAE PASS Mobile App",
  "If Codes Match"
];

// UAE PASS staging app (Jetpack Compose). Login requests from Rent Savvy arrive as an in-app alert;
// a web login additionally shows a 2-digit code to match. Approving asks for the 4-digit PIN.
export class UaePassAppPage extends RentSavvyAppScreen {
  private get appPackage(): string {
    return environment.rentSavvyE2e.uaePass.appPackage;
  }

  // An app-to-app login opens UAE PASS itself; a web login only notifies it, so bring it forward.
  async open(): Promise<void> {
    if ((await this.driver.getCurrentPackage()) !== this.appPackage) {
      await this.driver.activateApp(this.appPackage);
    }
  }

  // `code` is the number shown on the web login page; app-to-app logins have none.
  async approveLoginRequest(pin: string, code?: string): Promise<void> {
    await this.open();
    await this.driver.waitUntil(
      async () => {
        await this.skipCodeIntro();
        return this.isTextDisplayed(loginRequestTitle);
      },
      { timeout: 60_000, interval: 1_000, timeoutMsg: "UAE PASS did not show the login request." }
    );
    if (code) {
      await this.waitForText(numberMatchPrompt);
      await this.byText(code).click();
    }
    await this.byText("Confirm").click();
    await this.enterPin(pin);
  }

  private async skipCodeIntro(): Promise<void> {
    while ((await this.waitForAnyText(codeIntroTitles, 1_000).catch(() => "")) !== "") {
      const next = (await this.byText("Next").isExisting()) ? "Next" : "OK";
      await this.byText(next).click();
      await this.driver.pause(1_000);
    }
  }

  // The PIN is four single-digit boxes that ignore typed text and lose focus between keys, so each
  // box is focused and sent one key code. The PIN is checked as soon as the last box is filled.
  async enterPin(pin: string): Promise<void> {
    await this.waitForText("Please enter your UAE PASS PIN");
    for (const [index, digit] of [...pin].entries()) {
      const boxes = await this.driver.$$("android.widget.EditText");
      await boxes[index].click();
      await this.driver.pause(300);
      await this.driver.pressKeyCode(7 + Number(digit));
      await this.driver.pause(500);
    }
    await this.driver.waitUntil(async () => !(await this.isTextDisplayed("Enter PIN")), {
      timeout: 30_000,
      timeoutMsg: "UAE PASS kept asking for the PIN; check UAE_PASS_PIN (repeated failures lock the account)."
    });
  }
}
