import { test as base, expect, Page } from "@playwright/test";

/**
 * Shared fixture: collects console errors, page errors (uncaught exceptions)
 * and failed same-origin requests during each test, and fails the test if any
 * uncaught runtime error occurred.
 */
export type RuntimeIssues = { consoleErrors: string[]; pageErrors: string[]; failedRequests: string[] };

export const test = base.extend<{ issues: RuntimeIssues }>({
  issues: async ({ page }, use, testInfo) => {
    const issues: RuntimeIssues = { consoleErrors: [], pageErrors: [], failedRequests: [] };
    page.on("console", (msg) => {
      if (msg.type() === "error") issues.consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => issues.pageErrors.push(`${err.name}: ${err.message}`));
    page.on("response", (res) => {
      const url = res.url();
      if (url.includes("localhost") && res.status() >= 500) {
        issues.failedRequests.push(`${res.status()} ${url}`);
      }
    });
    await use(issues);
    if (issues.consoleErrors.length || issues.pageErrors.length || issues.failedRequests.length) {
      await testInfo.attach("runtime-issues", {
        body: JSON.stringify(issues, null, 2),
        contentType: "application/json",
      });
    }
    expect(issues.pageErrors, "Uncaught runtime errors").toEqual([]);
  },
});

export { expect };

/** Open the app with a clean localStorage and wait until hydrated. */
export async function openApp(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Đã lưu tự động").first()).toBeVisible();
}

/** Navigate via the desktop sidebar to a module by its sidebar label. */
export async function gotoModule(page: Page, label: string) {
  await page.locator("aside").getByRole("button", { name: new RegExp(label) }).first().click();
}
