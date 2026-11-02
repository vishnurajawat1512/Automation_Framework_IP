import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

function positiveNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive number, received "${value}".`);
  }
  return parsed;
}

export const environment = {
  uiBaseUrl: process.env.UI_BASE_URL ?? "https://the-internet.herokuapp.com",
  headless: process.env.HEADLESS !== "false",
  apiBaseUrl: process.env.API_BASE_URL ?? "https://jsonplaceholder.typicode.com",
  apiTimeoutMs: positiveNumber(process.env.API_TIMEOUT_MS, 15_000),
  appiumServerUrl: process.env.APPIUM_SERVER_URL ?? "http://127.0.0.1:4723",
  androidAppPath: process.env.ANDROID_APP_PATH,
  androidAppPackage: process.env.ANDROID_APP_PACKAGE ?? "io.appium.android.apis",
  androidAppActivity: process.env.ANDROID_APP_ACTIVITY ?? ".ApiDemos",
  androidDeviceName: process.env.ANDROID_DEVICE_NAME ?? "Android Emulator",
  androidPlatformVersion: process.env.ANDROID_PLATFORM_VERSION
};
