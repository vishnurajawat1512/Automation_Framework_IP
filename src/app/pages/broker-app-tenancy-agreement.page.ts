import path from "node:path";
import { readFile } from "node:fs/promises";
import { environment } from "../../config/environment";
import { normalizeAppText, RentSavvyAppScreen } from "./rent-savvy-app-screen";

export interface StartDateWheel {
  // The date the wheel highlighted when it opened.
  openedOn: Date;
  // The highlighted date after dragging the day column back one row.
  afterScrollingBack: Date;
}

export interface LandlordDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const deviceDownloads = "/sdcard/Download";
// Wheel picker geometry below the date field: highlighted row offset, row height, column centres.
const wheelRowOffset = 381;
const wheelRowHeight = 117;
const wheelColumns = { day: 0.24, month: 0.5, year: 0.76 } as const;

export class BrokerAppTenancyAgreementPage extends RentSavvyAppScreen {
  // The Initiated list runs to well over a hundred cards, so the application is found by
  // searching the pipeline by property name.
  async openInitiatedApplication(buildingName: string): Promise<void> {
    await this.tapDescription("Pipeline");
    await this.waitForText("In progress");
    await this.searchPipelineByPropertyName(buildingName);
    // A status filter left selected (e.g. Initiated) hides applications that have moved on.
    if (await this.byDescriptionStartingWith("All, ").isExisting()) {
      await this.tapDescriptionStartingWith("All, ");
      await this.driver.pause(1_500);
    }
    // The broker account is shared with other testers, who can send Rent Plans for the same
    // property to their own tenants, so the card must also name the configured tenant.
    const application = this.driver.$(
      `//*[contains(@content-desc, "${buildingName}") and contains(@content-desc, "${environment.tenantEmail}")]`
    );
    await this.driver.waitUntil(
      async () => {
        if (await application.isDisplayed().catch(() => false)) {
          return true;
        }
        await this.scroll("down");
        return false;
      },
      { timeout: 60_000, timeoutMsg: `No initiated application for ${buildingName}.` }
    );
    // Tap the card's left side (clear of its Nudge button) and retry while the filtered list settles.
    await this.driver.waitUntil(
      async () => {
        if (await this.isTextDisplayed("Application Details")) {
          return true;
        }
        const rect = await this.driver.getElementRect(await application.elementId).catch(() => undefined);
        if (rect) {
          await this.tapAt(rect.x + 120, rect.y + Math.round(rect.height / 2));
        }
        await this.driver.pause(2_500);
        return this.isTextDisplayed("Application Details");
      },
      { timeout: 45_000, interval: 500, timeoutMsg: `The application for ${buildingName} did not open.` }
    );
  }

  async requestLandlordDetailsUpdate(buildingName: string): Promise<string> {
    await this.openInitiatedApplication(buildingName);
    await this.waitForText("Landlord details flagged");
    await this.waitForText("Tenant has flagged the landlord details as incorrect");
    await this.tapDescription("Send Request");
    await this.waitForText("Verification request sent to landlord");
    await this.tapDescription("Got it");
    await this.waitForText("Awaiting response");
    await this.tapDescription("Copy link");
    const clipboard = await this.driver.getClipboard("plaintext");
    const link = Buffer.from(clipboard, "base64").toString("utf8").trim();
    if (!link) {
      throw new Error("The broker app did not copy the landlord verification link.");
    }
    return link;
  }

  async uploadUpdatedLandlordAgreement(buildingName: string, localPath: string): Promise<void> {
    await this.openInitiatedApplication(buildingName);
    await this.waitForText("Landlord details flagged");
    await this.waitForText("Updated");
    await this.tapDescription("Update");
    await this.waitForText("Landlord Details");
    await this.waitForText("Updated tenancy agreement");
    await this.attachAgreement(localPath);
    await this.tapDescription("Update & Notify Tenant");
    await this.waitForText("Updated successfully");
    await this.waitForText(
      "Tenancy agreement uploaded successfully, we will notify the tenant to verify the updated landlord details and sign the updated tenancy agreement."
    );
    await this.tapDescription("Got it");
    await this.waitForText("Awaiting tenant verification");
  }

  // The search-by options (Tenant Name, Property Name, Tenant Email) have no accessibility nodes;
  // Property Name sits 163px below the selector.
  private async searchPipelineByPropertyName(buildingName: string): Promise<void> {
    // The pipeline keeps its last search while the app stays open: "Proper.." plus the old text.
    if (await this.byDescriptionStartingWith("Proper..").isExisting()) {
      const previous = this.driver.$("//android.widget.EditText");
      await previous.click();
      await previous.clearValue();
      await previous.setValue(buildingName);
      await this.hideKeyboard();
      await this.driver.pause(2_000);
      return;
    }
    const selector = this.byDescriptionStartingWith("Tenant..");
    const rect = await this.driver.getElementRect(await selector.elementId);
    await selector.click();
    await this.driver.pause(1_000);
    await this.tapAt(rect.x + 145, rect.y + rect.height + 163);
    const search = this.byHint("Search by property name...");
    await search.waitForDisplayed({ timeout: 5_000, timeoutMsg: "The pipeline search did not switch to Property Name." });
    await search.click();
    await search.setValue(buildingName);
    await this.hideKeyboard();
    await this.driver.pause(2_000);
  }

  // Application Details only offers Upload Agreement until an agreement has been uploaded.
  async canUploadAgreement(): Promise<boolean> {
    await this.scrollIntoView('description("Upload Agreement")');
    return this.byDescription("Upload Agreement").isDisplayed().catch(() => false);
  }

  async openUploadAgreement(): Promise<void> {
    await this.scrollIntoView('description("Upload Agreement")');
    await this.tapDescription("Upload Agreement");
    await this.waitForText("Upload tenancy agreement");
  }

  async attachAgreement(localPath: string): Promise<void> {
    const fileName = path.basename(localPath);
    const devicePath = `${deviceDownloads}/${fileName}`;
    await this.driver.pushFile(devicePath, (await readFile(localPath)).toString("base64"));
    await this.driver.execute("mobile: broadcast", {
      action: "android.intent.action.MEDIA_SCANNER_SCAN_FILE",
      uri: `file://${devicePath}`
    });
    await this.tapDescriptionStartingWith("Click to select a file");
    const pickedFile = this.byText(fileName);
    await pickedFile.waitForDisplayed({ timeout: 20_000, timeoutMsg: `${fileName} is not listed under Recent.` });
    await pickedFile.click();
    await this.byDescription(fileName.replace(/\.pdf$/i, "")).waitForDisplayed({ timeout: 20_000 });
  }

  // The wheel opens on the earliest allowed date (today + 7 days); read the highlighted row.
  private async highlightedWheelDate(rowY: number): Promise<Date> {
    const rowTexts = [...(await this.driver.getPageSource()).matchAll(
      /<android\.widget\.TextView [^>]*text="([^"]+)"[^>]*bounds="\[\d+,(\d+)\]\[\d+,(\d+)\]"/g
    )]
      .filter(([, , top, bottom]) => Math.abs((Number(top) + Number(bottom)) / 2 - rowY) < wheelRowHeight / 2)
      .map(([, text]) => text);
    const month = months.findIndex((name) => rowTexts.includes(name));
    const year = rowTexts.find((text) => /^\d{4}$/.test(text));
    const day = rowTexts.find((text) => /^\d{1,2}$/.test(text));
    if (month < 0 || !year || !day) {
      throw new Error(`Could not read the date wheel's highlighted row (found: ${rowTexts.join(", ")}).`);
    }
    return new Date(Number(year), month, Number(day));
  }

  // Each wheel column is dragged by the number of rows from the highlighted date to the target.
  // Before choosing, the day column is dragged back one row to record whether an earlier date
  // can be highlighted; the wheel should stay on (or snap back to) the earliest allowed date.
  async setRentPlanStartDate(target: Date): Promise<StartDateWheel> {
    const fieldLabel = "Rent plan start date";
    await this.scrollLabelToUpperHalf(fieldLabel);
    // Labelled "DD / MM / YYYY" while empty and "d, /, Month, /, yyyy" once set.
    const field = this.driver.$(
      '//*[@clickable="true" and (starts-with(@content-desc,"DD / MM / YYYY") or contains(@content-desc,", /, "))]'
    );
    const rect = await this.driver.getElementRect(await field.elementId);
    await this.tapAt(rect.x + Math.round(rect.width / 2), rect.y + Math.round(rect.height / 2));
    await this.driver.pause(1_000);
    const rowY = rect.y + rect.height + wheelRowOffset;
    const columnX = (column: keyof typeof wheelColumns) => rect.x + Math.round(rect.width * wheelColumns[column]);
    const openedOn = await this.highlightedWheelDate(rowY);
    await this.dragWheel(columnX("day"), rowY, -1);
    await this.driver.pause(1_000);
    const afterScrollingBack = await this.highlightedWheelDate(rowY);
    const shifts: Array<[keyof typeof wheelColumns, number]> = [
      ["year", target.getFullYear() - afterScrollingBack.getFullYear()],
      ["month", target.getMonth() - afterScrollingBack.getMonth()],
      ["day", target.getDate() - afterScrollingBack.getDate()]
    ];
    for (const [column, rows] of shifts) {
      for (let step = 0; step < Math.abs(rows); step++) {
        await this.dragWheel(columnX(column), rowY, Math.sign(rows));
      }
    }
    // Tapping the highlighted row accepts the date and closes the wheel.
    await this.tapAt(rect.x + Math.round(rect.width / 2), rowY);
    const expected = `${target.getDate()} / ${months[target.getMonth()]} / ${target.getFullYear()}`;
    await this.driver.waitUntil(
      async () => normalizeAppText((await field.getAttribute("content-desc")) ?? "").replaceAll(",", "").replace(/\s+/g, " ") === expected,
      { timeout: 5_000, timeoutMsg: `The rent plan start date was not set to ${expected}.` }
    );
    return { openedOn, afterScrollingBack };
  }

  // Moves a wheel column one row: +1 to the next value (finger up), -1 to the previous one.
  private async dragWheel(x: number, rowY: number, rows: 1 | -1 | number): Promise<void> {
    await this.driver
      .action("pointer")
      .move({ x, y: rowY })
      .down()
      .move({ x, y: rowY - Math.sign(rows) * wheelRowHeight, duration: 700 })
      .pause(300)
      .up()
      .perform();
    await this.driver.pause(700);
  }


  async confirmTenantAndSave(): Promise<void> {
    // The label ends with the tenant's name; once ticked it gains a leading glyph and comma.
    const prefix = "I confirm the tenant named on this tenancy agreement is";
    const confirmation = this.byDescriptionContaining(prefix);
    await this.scrollToDescriptionContaining(prefix);
    if (((await confirmation.getAttribute("content-desc")) ?? "").trim().startsWith(prefix)) {
      await confirmation.click();
    }
    await this.tapDescription("Save Agreement");
    await this.waitForText("Landlord details");
  }

  // The landlord form validates a field when it loses focus, so each field is focused, filled,
  // and left before Upload becomes enabled.
  async enterLandlordDetails(landlord: LandlordDetails): Promise<void> {
    const fields: Array<[string, number, string]> = [
      ["Enter here", 0, landlord.firstName],
      ["Enter here", 1, landlord.lastName],
      ["Enter Address here", 0, landlord.email],
      ["000 000 000", 0, landlord.phone.replaceAll(/\D/g, "")]
    ];
    for (const [hint, index, value] of fields) {
      const field = (await this.driver.$$(`//android.widget.EditText[@hint="${hint}"]`))[index];
      await field.click();
      await field.setValue(value);
    }
    await this.tapAt(540, 430);
    await this.hideKeyboard();
    await this.driver.waitUntil(
      async () => (await this.byDescription("Upload").getAttribute("enabled")) === "true",
      { timeout: 10_000, timeoutMsg: "Upload stayed disabled after entering the landlord details." }
    );
  }

  // Once the tenant has signed, Application Details swaps Nudge for Notify (Notify Again later). Notify emails the
  // landlord and shows the message with the countersigning link, which is returned.
  async notifyLandlord(): Promise<string> {
    // "Notify Again" once the landlord has already been emailed (the backend emails them when the
    // tenant signs).
    await this.tapDescriptionStartingWith("Notify");
    await this.waitForText("Notify landlord");
    const link = await this.textContaining("/esign/owner?token=");
    if (!link) {
      throw new Error("The Notify landlord message has no countersigning link.");
    }
    return link.startsWith("http") ? link : `https://${link}`;
  }

  async canNotifyLandlord(timeout = 10_000): Promise<boolean> {
    return this.byDescriptionStartingWith("Notify")
      .waitForDisplayed({ timeout })
      .then(() => true)
      .catch(() => false);
  }

  async uploadAgreement(): Promise<void> {
    await this.tapDescription("Upload");
    await this.waitForText("Confirm upload");
    await this.tapDescription("Confirm");
    await this.waitForText("Uploaded successfully", 60_000);
    // "Got It" until the broker build of 2 Dec 2026.
    await this.tapDescription("Got it");
    await this.waitForText("Application Details");
  }
}
