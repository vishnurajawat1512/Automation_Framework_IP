import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { environment } from "../config/environment";
import { RentSavvyAppScreen } from "../app/pages/rent-savvy-app-screen";
import type { FrameworkWorld } from "../support/world";

// UI text baselines for the tenant app screens changed this sprint (UI components sheet). Each
// check reads every label on the screen and compares the static ones with
// test-data/rent-savvy/ui-baselines/<screen>.json: a baseline label that is gone or reworded is a
// regression. E2E_UI_BASELINE=record (re)writes the baselines from the current build instead.
// Results are recorded, not thrown, so one changed screen doesn't stop the journey; the scenario's
// "every screen should match its UI baseline" step asserts them.

export interface UiBaselineCheck {
  screen: string;
  missing: string[];
  added: string[];
  recorded: boolean;
  noBaseline: boolean;
}

const baselineDir = path.resolve(process.cwd(), "test-data/rent-savvy/ui-baselines");
const captureDir = path.resolve(process.cwd(), "test-results/ui-capture");
const recordMode = process.env.E2E_UI_BASELINE === "record";

// Amounts, dates, times and ids change with every application, so labels containing them are left
// out of the baselines.
const volatilePattern =
  /\d{1,3}(,\d{3})+(\.\d+)?|\d+\.\d{2}\b|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2} [A-Z][a-z]{2},? \d{4}|\d{1,2}:\d{2}|#?APP\d+|QA\d+|\d+ (minutes?|hours?|days?) ago/;

export function uiBaselineSlug(screen: string): string {
  return screen.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isVolatile(text: string, world: FrameworkWorld): boolean {
  const property = world.brokerAppProperty;
  const personal = [environment.tenantEmail, environment.rentSavvyE2e.tenantName, property?.buildingName, property?.unitNumber]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLowerCase());
  const lower = text.toLowerCase();
  return volatilePattern.test(text) || personal.some((value) => lower.includes(value));
}

// `scroll: false` for sheets and popups, which a swipe would dismiss.
export async function checkTenantUiBaseline(
  world: FrameworkWorld,
  screen: string,
  { scroll = true } = {}
): Promise<UiBaselineCheck> {
  const driver = world.requireAppDriver();
  const page = new RentSavvyAppScreen(driver);
  const texts = scroll ? await page.allTextsOnScreen() : await page.visibleTexts();
  const stable = [...new Set(texts.filter((text) => !isVolatile(text, world)))];
  const slug = uiBaselineSlug(screen);

  mkdirSync(captureDir, { recursive: true });
  const screenshot = Buffer.from(await driver.takeScreenshot(), "base64");
  writeFileSync(path.join(captureDir, `${slug}.png`), screenshot);
  writeFileSync(path.join(captureDir, `${slug}.json`), `${JSON.stringify({ screen, texts }, null, 2)}\n`);
  await world.attach(screenshot, "image/png");

  const baselineFile = path.join(baselineDir, `${slug}.json`);
  let check: UiBaselineCheck;
  if (recordMode) {
    mkdirSync(baselineDir, { recursive: true });
    writeFileSync(baselineFile, `${JSON.stringify({ screen, texts: stable }, null, 2)}\n`);
    check = { screen, missing: [], added: [], recorded: true, noBaseline: false };
  } else if (!existsSync(baselineFile)) {
    check = { screen, missing: [], added: stable, recorded: false, noBaseline: true };
  } else {
    const baseline = (JSON.parse(readFileSync(baselineFile, "utf8")) as { texts: string[] }).texts;
    check = {
      screen,
      missing: baseline.filter((text) => !texts.includes(text)),
      added: stable.filter((text) => !baseline.includes(text)),
      recorded: false,
      noBaseline: false
    };
  }
  world.uiBaselineChecks.push(check);
  world.log(
    `UI "${screen}": ${check.recorded ? "baseline recorded" : check.noBaseline ? "no baseline yet" : `${check.missing.length} missing, ${check.added.length} new`}\n${stable.join("\n")}`
  );
  console.log(
    `[ui baseline] ${check.recorded ? "REC" : check.noBaseline ? "NEW" : check.missing.length ? "BAD" : "OK "} ${screen}${check.missing.length ? ` (missing: ${check.missing.join(" | ")})` : ""}`
  );
  return check;
}
