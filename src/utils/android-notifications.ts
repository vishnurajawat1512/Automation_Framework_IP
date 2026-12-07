import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";

export interface DeviceNotification {
  key: string;
  appPackage: string;
  title: string;
  text: string;
  postedAt: number;
}

const adb = path.join(process.env.ANDROID_HOME || path.join(os.homedir(), "Library/Android/sdk"), "platform-tools/adb");

// Reads the notifications currently in the emulator's shade from `dumpsys notification`. Push
// notifications arrive asynchronously and stay until dismissed, so a step compares the list with a
// snapshot taken before the action instead of clearing the shade.
export function deviceNotifications(appPackage?: string): DeviceNotification[] {
  const dump = execFileSync(adb, ["shell", "dumpsys", "notification", "--noredact"], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024
  });
  const notifications: DeviceNotification[] = [];
  for (const block of dump.split(/\n\s*NotificationRecord\(/).slice(1)) {
    const key = block.match(/ key=([^:\s]+)/)?.[1];
    const pkg = block.match(/ pkg=(\S+)/)?.[1];
    if (!key || !pkg || (appPackage && pkg !== appPackage)) {
      continue;
    }
    const extra = (name: string) =>
      block.match(new RegExp(`android\\.${name}=\\w+ \\((.*)\\)`))?.[1]?.trim() ?? "";
    notifications.push({
      key,
      appPackage: pkg,
      title: extra("title"),
      text: extra("bigText") || extra("text"),
      postedAt: Number(block.match(/ when=(\d+)/)?.[1] ?? 0)
    });
  }
  return notifications;
}

export const notificationId = (notification: DeviceNotification) =>
  `${notification.key}|${notification.postedAt}|${notification.title}|${notification.text}`;
