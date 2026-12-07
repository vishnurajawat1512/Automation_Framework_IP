// Drives a Rent Savvy Android app through a sequence of actions and prints what each screen exposes
// to UiAutomator, so new screens can be mapped before writing page objects.
//
// Usage (Appium must be running, see SKILL.md):
//   npx ts-node --transpile-only --project tsconfig.json .claude/skills/rent-savvy-qa/scripts/explore-app.ts <broker|tenant> [actions...]
//
// Actions, applied in order (the screen is printed after each one):
//   fresh              restart the app first (keeps login; only valid as the first action)
//   dump               print the current screen
//   full               scroll to the bottom collecting every label, then scroll back up
//   tap:<label>        tap by text, then content-desc, then their prefixes
//   desc:<label>       tap by exact content-desc (use for buttons whose text also appears in titles)
//   dstart:<prefix>    tap by content-desc prefix (rows whose labels end in icon glyphs)
//   xy:<x>,<y>         tap a screen position (unlabelled icons, dropdown options)
//   type:<text>        type into the focused field
//   keys:<text>        send key presses (fields missing from the accessibility tree)
//   hidekb | back | scroll | wait:<ms>
//
// Output legend: C = clickable, S = scrollable, ✓ = checked, E = editable.
// "<icon [x1,y1][x2,y2]>" is a tappable element without a label; tap its centre with xy:.
import { remote } from "webdriverio";

const appPackages: Record<string, string> = {
  broker: process.env.BROKER_APP_PACKAGE || "com.broker.rentsavvy.dev",
  tenant: process.env.TENANT_APP_PACKAGE || "com.tenant.rentsavvy.dev"
};

function describeScreen(source: string): string[] {
  const lines: string[] = [];
  for (const match of source.matchAll(/<([\w.]+) ([^>]*?)\/?>/g)) {
    const attribute = (name: string) => (match[2].match(new RegExp(` ${name}="([^"]*)"`)) || [])[1] || "";
    const hint = attribute("hint").trim();
    // Never echo what is typed into password fields.
    const isPassword = attribute("password") === "true" || /password/i.test(hint);
    const text = isPassword && attribute("text").trim() !== hint ? "••••••" : attribute("text").trim();
    const description = attribute("content-desc").trim();
    const clickable = attribute("clickable") === "true";
    if (!(text + description).replace(/&#\d+;/g, "").trim()) {
      if (clickable && attribute("bounds")) {
        lines.push(`C   <icon ${attribute("bounds")}>`);
      }
      continue;
    }
    const flags = [
      clickable ? "C" : "",
      attribute("scrollable") === "true" ? "S" : "",
      attribute("checked") === "true" ? "✓" : "",
      match[1].endsWith("EditText") ? "E" : ""
    ].join("");
    lines.push(
      `${flags.padEnd(3)} ${text}${description && description !== text ? ` [desc=${description}]` : ""}${hint && hint !== text ? ` (hint=${hint})` : ""}`
    );
  }
  return [...new Set(lines)];
}

async function main(): Promise<void> {
  const [app, ...actions] = process.argv.slice(2);
  if (!appPackages[app]) {
    throw new Error("First argument must be broker or tenant.");
  }
  const serverUrl = new URL(process.env.APPIUM_SERVER_URL || "http://127.0.0.1:4723");
  const driver = await remote({
    hostname: serverUrl.hostname,
    port: Number(serverUrl.port || 4723),
    path: "/",
    logLevel: "silent",
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": process.env.ANDROID_DEVICE_NAME || "Android Emulator",
      "appium:noReset": true,
      "appium:newCommandTimeout": 300
    }
  });
  const scrollGesture = (direction: "up" | "down") =>
    driver
      .execute("mobile: scrollGesture", { left: 100, top: 600, width: 880, height: 1300, direction, percent: 0.9 })
      .catch(() => false);
  const print = async (label: string) => {
    console.log(`\n===== ${label}`);
    console.log(describeScreen(await driver.getPageSource()).join("\n"));
  };

  try {
    if (actions[0] === "fresh") {
      actions.shift();
      await driver.terminateApp(appPackages[app]);
    }
    await driver.activateApp(appPackages[app]);
    await driver.pause(4_000);
    if (!actions.length) {
      await print("start");
    }
    for (const action of actions) {
      const [name, ...rest] = action.split(":");
      const value = rest.join(":");
      if (name === "dump") {
        await print("dump");
        continue;
      }
      if (name === "full") {
        const seen: string[] = [];
        let previous = "";
        for (let swipe = 0; swipe < 8; swipe++) {
          const source = await driver.getPageSource();
          if (source === previous) break;
          previous = source;
          describeScreen(source).forEach((line) => seen.includes(line) || seen.push(line));
          await scrollGesture("down");
          await driver.pause(1_200);
        }
        console.log("\n===== full");
        console.log(seen.join("\n"));
        for (let swipe = 0; swipe < 8; swipe++) await scrollGesture("up");
        continue;
      }
      if (name === "back") await driver.back();
      else if (name === "scroll") await scrollGesture("down");
      else if (name === "wait") await driver.pause(Number(value));
      else if (name === "hidekb") await driver.hideKeyboard().catch(() => undefined);
      else if (name === "type") await driver.$("//*[@focused='true']").addValue(value);
      else if (name === "keys") await driver.keys(value.split(""));
      else if (name === "xy") {
        const [x, y] = value.split(",").map(Number);
        await driver.action("pointer").move({ x, y }).down().pause(50).up().perform();
      } else if (name === "desc") await driver.$(`android=new UiSelector().description("${value}")`).click();
      else if (name === "dstart") await driver.$(`android=new UiSelector().descriptionStartsWith("${value}")`).click();
      else if (name === "tap") {
        const selectors = ["text", "description", "descriptionStartsWith", "textStartsWith"];
        let tapped = false;
        for (const selector of selectors) {
          const element = await driver.$(`android=new UiSelector().${selector}("${value}")`);
          if (await element.isExisting()) {
            await element.click();
            tapped = true;
            break;
          }
        }
        if (!tapped) throw new Error(`Nothing labelled "${value}" on screen.`);
      } else {
        throw new Error(`Unknown action "${action}".`);
      }
      await driver.pause(3_000);
      await print(action);
    }
  } finally {
    await driver.deleteSession();
  }
}

main().catch((error) => {
  console.error("ERR", error instanceof Error ? error.message : error);
  process.exit(1);
});
