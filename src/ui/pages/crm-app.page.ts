import type { Locator, Page } from "playwright";
import { environment } from "../../config/environment";
import { crmSession, type CrmRole, type CrmSession } from "../../utils/crm-api";

// Shared CRM web app behaviour. Routes are scoped by the franchisee id: /<franchiseeId>/dashboard/...
export class CrmAppPage {
  constructor(protected readonly page: Page) {}

  // Signs the browser in with the cached API session (the app keeps its token in localStorage),
  // so scenarios don't spend the CRM's 10-per-15-minutes sign-in allowance.
  async signInAs(role: CrmRole): Promise<CrmSession> {
    const session = await crmSession(role);
    await this.page.context().addInitScript((token) => {
      if (!localStorage.getItem("auth_tokens")) {
        const exp = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp;
        localStorage.setItem("auth_tokens", JSON.stringify({ accessToken: token, refreshToken: "", expiresAt: exp * 1000 }));
        localStorage.setItem("access_token", token);
      }
    }, session.accessToken);
    // Dismiss the "Protect your account with SMS 2FA" banner, as its close button does.
    await this.page
      .context()
      .addInitScript((userId) => sessionStorage.setItem(`mfa_enroll_banner_dismissed:${userId}`, "1"), session.userId);
    await this.open("dashboard", session.franchiseeId);
    return session;
  }

  url(route: string, franchiseeId: string): string {
    return new URL(`/${franchiseeId}/${route}`, environment.crm.baseUrl).toString();
  }

  async open(route: string, franchiseeId = this.franchiseeIdFromUrl()): Promise<void> {
    await this.page.goto(this.url(route, franchiseeId), { waitUntil: "domcontentloaded" });
    await this.page.getByRole("button", { name: "Create new" }).waitFor({ timeout: 30_000 });
  }

  franchiseeIdFromUrl(): string {
    const [, franchiseeId] = new URL(this.page.url()).pathname.split("/");
    if (!franchiseeId) {
      throw new Error("Sign in to the CRM before opening a franchisee screen.");
    }
    return franchiseeId;
  }

  // Searchable comboboxes (cmdk). Only part of the name is typed, so the input showing the full
  // name proves the pick registered (the list re-renders while filtering and can swallow a click;
  // Enter is avoided because inside the Book Job form it could submit the form).
  async chooseFromCombobox(input: Locator, option: string): Promise<void> {
    const choice = this.page.getByRole("option", { name: option, exact: true }).first();
    for (let attempt = 0; attempt < 4; attempt++) {
      await input.click();
      await input.fill(option.slice(0, Math.max(3, option.length - 2)));
      await choice.waitFor({ timeout: 15_000 });
      await choice.click({ timeout: 5_000 }).catch(() => undefined);
      if (await this.page.waitForFunction(
        ({ element, expected }) => (element as HTMLInputElement).value === expected,
        { element: await input.elementHandle(), expected: option },
        { timeout: 3_000 }
      ).then(() => true, () => false)) {
        return;
      }
    }
    throw new Error(`Could not choose "${option}"; the field shows "${await input.inputValue()}".`);
  }

  // Toasts are announced in an aria-live region; returns the newest one's text.
  async waitForToast(text: string | RegExp, timeout = 20_000): Promise<string> {
    const toast = this.page.locator("[data-sonner-toast]").filter({ hasText: text }).first();
    await toast.waitFor({ timeout });
    return (await toast.innerText()).trim();
  }

  // Lists the visible toasts' text; used to surface save errors in assertion messages.
  async visibleToasts(): Promise<string[]> {
    return (await this.page.locator("[data-sonner-toast]").allInnerTexts()).map((text) => text.trim());
  }
}
