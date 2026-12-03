// Polls a snapshot check (such as a page object's isDisplayed) until it passes, so
// assertions tolerate client-side rendering that finishes after the URL changes.
export async function eventually(
  check: () => Promise<boolean>,
  { timeoutMs = 15_000, intervalMs = 250 } = {}
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    if (await check()) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
