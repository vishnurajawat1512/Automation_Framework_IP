// Signs in to a Rent Savvy web app and prints the structure of one or more routes (headings,
// buttons, links, form fields), so new pages can be mapped before writing page objects.
//
// Usage:
//   npx ts-node --transpile-only --project tsconfig.json .claude/skills/rent-savvy-qa/scripts/explore-web.ts <broker|tenant> <route>...
//   e.g. ... explore-web.ts tenant /te-payments /profile
//
// Uses the configured .env credentials and the existing login page objects. Set HEADLESS=false
// to watch it. Prints labels and selectors only; it never submits forms.
import { chromium, type Page } from "playwright";
import { environment } from "../../../../src/config/environment";
import { BrokerLoginPage } from "../../../../src/ui/pages/broker-login.page";
import { TenantLoginPage } from "../../../../src/ui/pages/tenant-login.page";

async function describePage(page: Page): Promise<string> {
  return page.evaluate(() => {
    const visible = (element: Element) => {
      const box = (element as HTMLElement).getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const label = (element: Element) =>
      (element.getAttribute("aria-label") || (element as HTMLElement).innerText || "").replace(/\s+/g, " ").trim();
    const rows: string[] = [];
    document.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((element) => {
      if (visible(element) && label(element)) rows.push(`heading  ${element.tagName.toLowerCase()}  "${label(element)}"`);
    });
    document.querySelectorAll("button,[role=button]").forEach((element) => {
      if (visible(element) && label(element)) rows.push(`button   "${label(element).slice(0, 80)}"`);
    });
    document.querySelectorAll("a[href]").forEach((element) => {
      if (visible(element)) rows.push(`link     "${label(element).slice(0, 60)}" -> ${element.getAttribute("href")}`);
    });
    document.querySelectorAll("input,select,textarea").forEach((element) => {
      if (!visible(element)) return;
      const field = element as HTMLInputElement;
      rows.push(
        `field    ${element.tagName.toLowerCase()} name=${field.name || "-"} type=${field.type || "-"} placeholder="${field.placeholder || ""}" aria-label="${element.getAttribute("aria-label") || ""}"`
      );
    });
    return [...new Set(rows)].join("\n");
  });
}

async function main(): Promise<void> {
  const [app, ...routes] = process.argv.slice(2);
  if (app !== "broker" && app !== "tenant") {
    throw new Error("First argument must be broker or tenant.");
  }
  const browser = await chromium.launch({ headless: environment.headless });
  const page = await browser.newPage();
  page.on("dialog", (dialog) => dialog.dismiss());
  try {
    if (app === "broker") {
      const login = new BrokerLoginPage(page);
      await login.open();
      await login.signInWithConfiguredBroker();
    } else {
      const login = new TenantLoginPage(page);
      await login.open();
      await login.signInWithConfiguredTenant();
    }
    const baseUrl = app === "broker" ? environment.brokerBaseUrl : environment.tenantBaseUrl;
    for (const route of routes.length ? routes : [new URL(page.url()).pathname]) {
      await page.goto(new URL(route, baseUrl).toString());
      await page.waitForLoadState("networkidle").catch(() => undefined);
      console.log(`\n===== ${route}  (${page.url()})`);
      console.log(await describePage(page));
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("ERR", error instanceof Error ? error.message : error);
  process.exit(1);
});
