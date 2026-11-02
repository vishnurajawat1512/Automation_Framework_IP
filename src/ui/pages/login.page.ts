import type { Page } from "playwright";
import { environment } from "../../config/environment";
import { FlashMessageComponent } from "../components/flash-message.component";
import { LoginFormComponent } from "../components/login-form.component";

export class LoginPage {
  readonly form: LoginFormComponent;
  readonly flashMessage: FlashMessageComponent;

  constructor(private readonly page: Page) {
    this.form = new LoginFormComponent(page);
    this.flashMessage = new FlashMessageComponent(page);
  }

  async open(): Promise<void> {
    await this.page.goto(new URL("/login", environment.uiBaseUrl).toString());
  }

  async signIn(username: string, password: string): Promise<void> {
    await this.form.submit(username, password);
  }
}
