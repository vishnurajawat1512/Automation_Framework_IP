import type { Browser } from "webdriverio";

const namedEntities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'"
};

function decodeXml(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|\w+);/gi, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const isHex = entity[1].toLowerCase() === "x";
      return String.fromCodePoint(parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10));
    }
    return namedEntities[entity] ?? match;
  });
}

// Icon fonts render as private-use glyphs inside labels; drop them and collapse whitespace.
export function normalizeAppText(value: string): string {
  return value
    .replace(/[-]|[\u{F0000}-\u{FFFFD}]|[\u{100000}-\u{10FFFD}]/gu, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "")
    .trim();
}

function selectorString(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

// Shared helpers for the React Native broker and tenant apps, which expose labels through
// text and content-desc only (no resource ids).
export class RentSavvyAppScreen {
  constructor(protected readonly driver: Browser) {}

  byText(text: string) {
    return this.driver.$(`android=new UiSelector().text("${selectorString(text)}")`);
  }

  byDescription(description: string) {
    return this.driver.$(`android=new UiSelector().description("${selectorString(description)}")`);
  }

  byDescriptionStartingWith(prefix: string) {
    return this.driver.$(
      `android=new UiSelector().descriptionStartsWith("${selectorString(prefix)}")`
    );
  }

  byDescriptionContaining(fragment: string) {
    return this.driver.$(
      `android=new UiSelector().descriptionContains("${selectorString(fragment)}")`
    );
  }

  byHint(hint: string) {
    return this.driver.$(`//android.widget.EditText[@hint="${hint.replaceAll('"', "&quot;")}"]`);
  }

  // Text labels in screen order, repeats kept (visibleTexts drops them), for reading tables and
  // label/value pairs where several rows show the same amount.
  async orderedTexts(): Promise<string[]> {
    const source = await this.driver.getPageSource();
    return [...source.matchAll(/ text="([^"]*)"/g)]
      .map((match) => normalizeAppText(decodeXml(match[1])))
      .filter(Boolean);
  }

  async visibleTexts(): Promise<string[]> {
    const source = await this.driver.getPageSource();
    const texts = new Set<string>();
    for (const match of source.matchAll(/ (?:text|content-desc)="([^"]*)"/g)) {
      const text = normalizeAppText(decodeXml(match[1]));
      if (text) {
        texts.add(text);
      }
    }
    return [...texts];
  }

  // Scrolls through the screen collecting every label, then returns to the top.
  async allTextsOnScreen(maxSwipes = 8): Promise<string[]> {
    const texts = new Set(await this.visibleTexts());
    // React Native views can report the end of the scroll too early (e.g. after a section expands),
    // so stop only when a swipe also reveals nothing new.
    for (let swipe = 0; swipe < maxSwipes; swipe++) {
      const canScrollFurther = await this.scroll("down");
      const before = texts.size;
      (await this.visibleTexts()).forEach((text) => texts.add(text));
      if (!canScrollFurther && texts.size === before) {
        break;
      }
    }
    for (let swipe = 0; swipe < maxSwipes && (await this.scroll("up")); swipe++) {
      // Keep scrolling until the top is reached.
    }
    return [...texts];
  }

  async missingTexts(expected: string[], { scroll = false } = {}): Promise<string[]> {
    const texts = scroll ? await this.allTextsOnScreen() : await this.visibleTexts();
    return expected.filter(
      (text) => !texts.some((actual) => actual === text || actual.startsWith(`${text},`))
    );
  }

  async waitForText(text: string, timeout = 30_000): Promise<void> {
    await this.driver.waitUntil(async () => (await this.missingTexts([text])).length === 0, {
      timeout,
      interval: 500,
      timeoutMsg: `"${text}" was not displayed within ${timeout / 1000}s.`
    });
  }

  async waitForAnyText(texts: string[], timeout = 30_000): Promise<string> {
    let found = "";
    await this.driver.waitUntil(
      async () => {
        const visible = await this.visibleTexts();
        found = texts.find((text) => visible.some((actual) => actual.startsWith(text))) ?? "";
        return Boolean(found);
      },
      { timeout, interval: 500, timeoutMsg: `None of ${texts.join(", ")} was displayed.` }
    );
    return found;
  }

  async textContaining(fragment: string): Promise<string | undefined> {
    return (await this.visibleTexts()).find((text) => text.includes(fragment));
  }

  // Labels that follow `label` on screen, in reading order (for value-after-label layouts).
  async valuesAfter(label: string, count: number): Promise<string[]> {
    const texts = await this.visibleTexts();
    const index = texts.indexOf(label);
    return index < 0 ? [] : texts.slice(index + 1, index + 1 + count);
  }

  async isTextDisplayed(text: string): Promise<boolean> {
    return (await this.missingTexts([text])).length === 0;
  }

  async tapDescription(description: string, timeout = 20_000): Promise<void> {
    const element = this.byDescription(description);
    await element.waitForDisplayed({ timeout });
    await element.click();
  }

  async tapDescriptionStartingWith(prefix: string, timeout = 20_000): Promise<void> {
    const element = this.byDescriptionStartingWith(prefix);
    await element.waitForDisplayed({ timeout });
    await element.click();
  }

  async tapDescriptionContaining(fragment: string, timeout = 20_000): Promise<void> {
    const element = this.byDescriptionContaining(fragment);
    await element.waitForDisplayed({ timeout });
    await element.click();
  }

  // UiAutomator only reports on-screen nodes, so scroll a target into view before reading it.
  // UiScrollable can latch onto a nested scroll container, so fall back to swiping the screen.
  async scrollIntoView(selector: string, maxSwipes = 6): Promise<void> {
    try {
      await this.driver.$(
        `android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().${selector})`
      );
    } catch {
      // Nothing to scroll, or the target is already visible.
    }
    const target = this.driver.$(`android=new UiSelector().${selector}`);
    for (let swipe = 0; swipe < maxSwipes; swipe++) {
      if (await target.isDisplayed().catch(() => false)) {
        return;
      }
      if (!(await this.scroll("down"))) {
        return;
      }
    }
  }

  async scrollToText(text: string): Promise<void> {
    await this.scrollIntoView(`text("${selectorString(text)}")`);
  }

  // A label at the bottom edge can still hide its field behind the footer, so lift it into the
  // upper part of the screen.
  async scrollLabelToUpperHalf(label: string): Promise<void> {
    await this.scrollToText(label);
    const element = this.byText(label);
    if (!(await element.isExisting())) {
      return;
    }
    const rect = await this.driver.getElementRect(await element.elementId);
    const { height } = await this.driver.getWindowRect();
    if (rect.y > height * 0.45) {
      await this.dragScreen(rect.y, Math.round(height * 0.25));
    }
  }

  async scrollToDescriptionContaining(fragment: string): Promise<void> {
    await this.scrollIntoView(`descriptionContains("${selectorString(fragment)}")`);
  }

  // Header icons have no accessibility label, so they are tapped by their share of the screen.
  async tapAtScreenRatio(xRatio: number, yRatio: number): Promise<void> {
    const { width, height } = await this.driver.getWindowRect();
    await this.tapAt(Math.round(width * xRatio), Math.round(height * yRatio));
  }

  async scrollToTop(maxSwipes = 8): Promise<void> {
    for (let swipe = 0; swipe < maxSwipes && (await this.scroll("up")); swipe++) {
      // Keep scrolling until the top is reached.
    }
  }

  // A slow drag with a pause before release scrolls by exactly the distance, without a fling.
  async dragScreen(fromY: number, toY: number): Promise<void> {
    const { width } = await this.driver.getWindowRect();
    const x = Math.round(width * 0.08);
    await this.driver
      .action("pointer")
      .move({ x, y: fromY })
      .down()
      .move({ x, y: toY, duration: 800 })
      .pause(400)
      .up()
      .perform();
    await this.driver.pause(1_000);
  }

  async tapAt(x: number, y: number): Promise<void> {
    await this.driver.action("pointer").move({ x, y }).down().pause(50).up().perform();
  }

  // Typing re-renders React Native forms, which can invalidate a field mid-request, so retry.
  async fillByHint(hint: string, value: string): Promise<void> {
    await this.driver.waitUntil(
      async () => {
        try {
          const field = await this.byHint(hint);
          await field.waitForExist({ timeout: 5_000 });
          await field.setValue(value);
          return true;
        } catch {
          return false;
        }
      },
      { timeout: 30_000, interval: 1_000, timeoutMsg: `Could not fill the "${hint}" field.` }
    );
  }

  async hideKeyboard(): Promise<void> {
    if (await this.driver.isKeyboardShown().catch(() => false)) {
      await this.driver.hideKeyboard().catch(() => undefined);
    }
  }

  // Custom checkboxes prefix their content-desc with a glyph once ticked.
  async isOptionChecked(label: string): Promise<boolean> {
    const element = this.byDescriptionContaining(label);
    await element.waitForExist({ timeout: 10_000 });
    const description = await element.getAttribute("content-desc");
    return (description ?? "").trim() !== label;
  }

  async ensureOptionChecked(label: string): Promise<void> {
    await this.scrollToDescriptionContaining(label);
    if (!(await this.isOptionChecked(label))) {
      await this.tapDescriptionContaining(label);
      await this.driver.waitUntil(() => this.isOptionChecked(label), {
        timeout: 10_000,
        timeoutMsg: `"${label}" did not become checked.`
      });
    }
  }

  // Toggle switches have no label of their own; the switch is the one level with the label's row.
  async isSwitchOnNextTo(label: string): Promise<boolean> {
    await this.scrollLabelToUpperHalf(label);
    const labelRect = await this.driver.getElementRect(await this.byText(label).elementId);
    const labelMiddle = labelRect.y + labelRect.height / 2;
    for (const toggle of await this.driver.$$("android.widget.Switch")) {
      const rect = await this.driver.getElementRect(await toggle.elementId);
      if (Math.abs(rect.y + rect.height / 2 - labelMiddle) < rect.height) {
        return (await toggle.getAttribute("checked")) === "true";
      }
    }
    throw new Error(`No switch found next to "${label}".`);
  }

  async scroll(direction: "up" | "down"): Promise<boolean> {
    const { width, height } = await this.driver.getWindowRect();
    try {
      return Boolean(
        await this.driver.execute("mobile: scrollGesture", {
          left: Math.round(width * 0.08),
          top: Math.round(height * 0.2),
          width: Math.round(width * 0.84),
          height: Math.round(height * 0.55),
          direction,
          percent: 0.8
        })
      );
    } catch {
      return false;
    }
  }
}
