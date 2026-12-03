import type { Browser } from "webdriverio";
import { normalizeAppText, RentSavvyAppScreen } from "../pages/rent-savvy-app-screen";

// Where an option row is drawn relative to the dropdown field, in device pixels.
export interface DropdownOptionPosition {
  edge: "bottom" | "top";
  offset: number;
}

// Options listed below the field in a fixed order with uniform rows.
export function optionsBelow(
  options: readonly string[],
  firstOptionOffset: number,
  rowHeight: number
): Record<string, DropdownOptionPosition> {
  return Object.fromEntries(
    options.map((option, index) => [
      option,
      { edge: "bottom", offset: firstOptionOffset + index * rowHeight }
    ])
  );
}

const searchBoxOffset = 77;
const firstSearchResultOffset = 203;
// Forms keep a sticky Next/Submit footer below 88% of the screen height.
const footerTop = 0.88;
// Margin below the last option's centre that must stay clear of the footer.
const optionRoom = 80;
// Search lists need room for the search box, results and the keyboard pushing the form up.
const searchListRoom = 900;
// Icon-font chevron the dropdown field shows while its list is open.
const chevronUp = String.fromCodePoint(0xf0143);

// The apps' dropdown options are drawn without any accessibility nodes, so UiAutomator cannot
// see them. Options are tapped by their position relative to the field, and every selection
// is verified against the field's label afterwards so layout changes fail loudly.
export class AppDropdownComponent extends RentSavvyAppScreen {
  constructor(
    driver: Browser,
    private readonly fieldLabel: string
  ) {
    super(driver);
  }

  private field() {
    // The field follows its label directly, or sits first in a row beside other controls. An open
    // list lays an unlabelled clickable overlay over the field, so only labelled nodes count.
    return this.driver.$(
      `(//android.widget.TextView[@text="${this.fieldLabel}"]/following-sibling::*[1]/descendant-or-self::*[@clickable="true" and @content-desc!=""])[1]`
    );
  }

  async selectedValue(): Promise<string> {
    const field = await this.field();
    await field.waitForExist({ timeout: 20_000 });
    return normalizeAppText((await field.getAttribute("content-desc")) ?? "");
  }

  async select(option: string, positions: Record<string, DropdownOptionPosition>): Promise<void> {
    if ((await this.selectedValue()) === option) {
      return;
    }
    const position = positions[option];
    if (!position) {
      throw new Error(
        `"${option}" is not a supported "${this.fieldLabel}" option. Supported: ${Object.keys(positions).join(", ")}.`
      );
    }
    // The app opens a list upwards unless the whole list fits below, so plan for its last option.
    const listBottom = Math.max(...Object.values(positions).map((entry) => entry.offset));
    const rect = await this.openList(position.edge === "bottom" ? listBottom + optionRoom : 0);
    const anchor = position.edge === "bottom" ? rect.y + rect.height : rect.y;
    const direction = position.edge === "bottom" ? 1 : -1;
    await this.tapAt(rect.x + Math.round(rect.width / 3), anchor + direction * position.offset);
    await this.assertSelected(option);
  }

  // A list can reload while its search runs (e.g. industries after the professional category), so a
  // pick that doesn't stick is retried once from a closed list.
  async search(option: string, searchText = option): Promise<void> {
    if ((await this.selectedValue()) === option) {
      return;
    }
    try {
      await this.searchOnce(option, searchText);
    } catch {
      if (await this.isListOpen()) {
        await (await this.field()).click();
        await this.driver.pause(1_000);
      }
      await this.searchOnce(option, searchText);
    }
  }

  private async searchOnce(option: string, searchText: string): Promise<void> {
    const rect = await this.openList(searchListRoom);
    const x = rect.x + Math.round(rect.width / 3);
    await this.tapAt(x, rect.y + rect.height + searchBoxOffset);
    await this.driver.keys(searchText.split(""));
    await this.driver.pause(1_000);
    // Some lists (e.g. employer industry) ignore a tap on a result while the keyboard is open; the
    // list stays open when the keyboard closes, so close it first. The form can move when the
    // keyboard closes, so locate the field again before picking the result.
    await this.hideKeyboard();
    await this.driver.pause(500);
    const field = await this.field();
    const moved = await this.driver.getElementRect(await field.elementId);
    await this.tapAt(x, moved.y + moved.height + firstSearchResultOffset);
    await this.assertSelected(option);
  }

  // A list opens upwards when there is no room below the field, so a list expected below first
  // drags its field up when the room it needs (in px below the field) would reach the footer.
  // Dragging only when needed matters: a short form can't scroll far and the drag swallows taps.
  private async openList(roomBelow: number) {
    const field = await this.field();
    await field.waitForDisplayed({ timeout: 20_000 });
    let rect = await this.driver.getElementRect(await field.elementId);
    const { height } = await this.driver.getWindowRect();
    if (roomBelow > 0 && rect.y + rect.height + roomBelow > height * footerTop) {
      await this.dragScreen(rect.y, Math.round(height * 0.25));
      rect = await this.driver.getElementRect(await field.elementId);
    }
    // The first tap after a scroll can be swallowed by the scroll view, so tap until the field's
    // chevron flips to "open". The list can take a few seconds to open; tapping again too soon
    // would close it.
    for (let attempt = 0; attempt < 3 && !(await this.isListOpen()); attempt++) {
      await field.click();
      await this.driver
        .waitUntil(() => this.isListOpen(), { timeout: 3_000, interval: 300 })
        .catch(() => undefined);
    }
    if (!(await this.isListOpen())) {
      throw new Error(`The "${this.fieldLabel}" dropdown did not open.`);
    }
    return rect;
  }

  private async isListOpen(): Promise<boolean> {
    const description = (await (await this.field()).getAttribute("content-desc")) ?? "";
    return description.includes(chevronUp);
  }

  private async assertSelected(option: string): Promise<void> {
    await this.driver.waitUntil(async () => (await this.selectedValue()) === option, {
      timeout: 5_000,
      timeoutMsg: `The "${this.fieldLabel}" dropdown did not select "${option}" (shows "${await this.selectedValue()}").`
    });
  }
}
