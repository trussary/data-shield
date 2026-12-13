import { test, expect, openApp, gotoModule } from "./fixtures";

const MODULES: { label: string; title: string }[] = [
  { label: "Quét website", title: "Quét website" },
  { label: "Hồ sơ DPIA & TIA", title: "Hồ sơ DPIA & TIA" },
  { label: "Hợp đồng & DPA", title: "Hợp đồng & phụ lục DPA" },
  { label: "Sổ cái đồng ý", title: "Sổ cái đồng ý" },
  { label: "Yêu cầu dữ liệu", title: "Yêu cầu dữ liệu (DSAR)" },
  { label: "PII Shield cho AI", title: "PII Shield cho AI" },
  { label: "Luật sư & vDPO", title: "Luật sư & vDPO" },
];

test.describe("Shell & điều hướng", () => {
  test("trang chủ tải thành công, tiêu đề đúng thương hiệu", async ({ page, issues }) => {
    await openApp(page);
    await expect(page).toHaveTitle(/DataShield/);
    await expect(page.locator("aside").getByText("DataShield").first()).toBeVisible();
    expect(issues.consoleErrors, "console errors on load").toEqual([]);
  });

  for (const m of MODULES) {
    test(`điều hướng sidebar → ${m.label}`, async ({ page, issues }) => {
      await openApp(page);
      await gotoModule(page, m.label.replace(/[()&]/g, "."));
      await expect(page.getByRole("heading", { level: 1, name: m.title })).toBeVisible();
      await expect(page.locator("aside").getByRole("button", { name: new RegExp(m.label.replace(/[()&]/g, ".")) }).first()).toHaveAttribute("aria-current", "page");
      expect(issues.consoleErrors).toEqual([]);
    });
  }

  test("đổi kịch bản mẫu cập nhật hồ sơ đang mở", async ({ page }) => {
    await openApp(page);
    const select = page.locator("aside select");
    const options = await select.locator("option").allTextContents();
    expect(options.length).toBeGreaterThan(1);
    const before = await page.locator("aside").getByText(/MST/).first().textContent();
    const values = await select.locator("option").evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    await select.selectOption(values[1]);
    await expect(page.getByText(/Đã tải mẫu/)).toBeVisible();
    const after = await page.locator("aside").getByText(/MST/).first().textContent();
    expect(after).not.toEqual(before);
  });

  test("bản nháp được lưu localStorage và khôi phục sau reload", async ({ page }) => {
    await openApp(page);
    const select = page.locator("aside select");
    const values = await select.locator("option").evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    await select.selectOption(values[1]);
    const name = await page.locator("aside").getByText(/MST/).first().textContent();
    await page.reload();
    await expect(page.locator("aside").getByText(/MST/).first()).toHaveText(name!);
  });

  test("xuất bản nháp JSON và nhập lại", async ({ page }, testInfo) => {
    await openApp(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Lưu bản nháp JSON về máy" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^data-shield-.*\.json$/);
    const path = testInfo.outputPath("draft.json");
    await download.saveAs(path);
    await page.locator('input[type="file"][accept*="json"]').setInputFiles(path);
    await expect(page.getByText("Đã mở bản nháp hồ sơ từ file .JSON")).toBeVisible();
  });

  test("nhập JSON sai cấu trúc báo lỗi thân thiện", async ({ page }) => {
    await openApp(page);
    await page.locator('input[type="file"][accept*="json"]').setInputFiles({
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"foo":1}'),
    });
    await expect(page.getByText("File .JSON không đúng cấu trúc bản nháp")).toBeVisible();
  });

  test("xuất DOCX từ thanh trên cùng tải file về", async ({ page }) => {
    await openApp(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.docx?$/i);
  });

  test("bật paywall → xuất DOCX mở modal thanh toán", async ({ page }) => {
    await openApp(page);
    await page.locator("aside").getByRole("switch", { name: "Bật chế độ Paywall" }).click();
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("mobile: mở/đóng drawer điều hướng", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page).catch(async () => {
      await page.goto("/");
    });
    await page.getByRole("button", { name: "Mở menu điều hướng" }).click();
    await page.getByRole("button", { name: /Quét website/ }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Quét website" })).toBeVisible();
  });

  test("API /api/scan-url phản hồi với input không hợp lệ (không 500)", async ({ request }) => {
    const res = await request.post("/api/scan-url", { data: { url: "" } });
    expect(res.status()).toBeLessThan(500);
    const res2 = await request.post("/api/scan-url", { data: "not-json", headers: { "content-type": "application/json" } });
    expect(res2.status()).toBeLessThan(500);
  });
});
