import { test, expect, openApp, gotoModule } from "./fixtures";
import type { Page, Locator } from "@playwright/test";

const MARKET = "Luật sư .{1,3}vDPO";
const DPIA = "Hồ sơ DPIA .{1,3}TIA";
const SESSION_COMPANY = "CÔNG TY CỔ PHẦN CÔNG NGHỆ NEXFLOW AI";
const SUNMED = "CÔNG TY TNHH PHÒNG KHÁM QUỐC TẾ SUNMED";

async function openMarketplace(page: Page) {
  await openApp(page);
  await gotoModule(page, MARKET);
  await expect(page.getByRole("heading", { name: "Thẩm định Luật sư & DPO Thuê ngoài" })).toBeVisible();
}

function expertTab(page: Page) {
  return page.getByRole("tab", { name: /Luật sư \/ DPO \(\d+\)/ });
}

function sidebarMarketBadge(page: Page): Locator {
  return page.locator("aside").getByRole("button", { name: new RegExp(MARKET) }).first().locator("span.ds-num");
}

/** Queue card (left column) in expert view */
function queueCard(page: Page, company: string) {
  return page.locator("main button.w-full", { hasText: company });
}

/** Clause row in the right review panel */
function clauseRow(page: Page, docCode: string) {
  return page
    .locator("div.py-3")
    .filter({ hasText: docCode })
    .filter({ has: page.getByRole("button", { name: "Duyệt", exact: true }) })
    .first();
}

function slaToSeconds(s: string) {
  const [h, m, sec] = s.trim().split(":").map(Number);
  return h * 3600 + m * 60 + sec;
}

async function togglePaywall(page: Page, on: boolean) {
  const sw = page.locator("aside").getByRole("switch", { name: "Bật chế độ Paywall" });
  if ((await sw.getAttribute("aria-checked")) !== String(on)) await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", String(on));
}

async function payInDialog(page: Page, amount: RegExp) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: amount }).click();
}

test.describe("Marketplace Luật sư & vDPO", () => {
  test("hiển thị 3 gói, danh sách chuyên gia, điểm hồ sơ và badge số hồ sơ đang mở", async ({ page, issues }) => {
    await openMarketplace(page);
    await expect(page.getByText("1.990.000đ").first()).toBeVisible();
    await expect(page.getByText("4.990.000đ").first()).toBeVisible();
    await expect(page.getByText("2.500.000đ").first()).toBeVisible();
    for (const n of ["LS. Nguyễn Minh Quân", "ThS. Trần Thu Hà", "LS. Lê Hoàng Nam"]) {
      await expect(page.getByRole("button", { name: new RegExp(n) })).toBeVisible();
    }
    // first expert selected by default
    await expect(page.getByRole("button", { name: /LS\. Nguyễn Minh Quân/ })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: /ThS\. Trần Thu Hà/ }).click();
    await expect(page.getByRole("button", { name: /ThS\. Trần Thu Hà/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: /LS\. Nguyễn Minh Quân/ })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(new RegExp(`Chọn Luật sư / Chuyên gia DPO tiếp nhận hồ sơ \\(${SESSION_COMPANY}\\)`))).toBeVisible();
    await expect(page.getByText(/Điểm hồ sơ hiện tại: \d+\/100 · \d+ TIA/)).toBeVisible();
    // 2 open seed cases
    await expect(sidebarMarketBadge(page)).toHaveText("2");
    await expect(page.getByText("2 hồ sơ đang được xử lý")).toBeVisible();
    await expect(expertTab(page)).toHaveText(/\(2\)/);
    expect(issues.consoleErrors).toEqual([]);
  });

  test("hàng đợi chuyên gia hiển thị 2 hồ sơ mẫu với chi tiết, cảnh báo và điều khoản", async ({ page }) => {
    await openMarketplace(page);
    await expertTab(page).click();
    await expect(expertTab(page)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Hàng đợi Hồ sơ A05 (2)")).toBeVisible();
    await expect(queueCard(page, SUNMED)).toBeVisible();
    await expect(queueCard(page, "FINBRIDGE PAY")).toBeVisible();
    await expect(queueCard(page, SUNMED)).toContainText("Đang duyệt");
    await expect(page.getByRole("heading", { level: 3, name: SUNMED })).toBeVisible();
    await expect(page.getByText(/Cảnh báo Tiền thẩm định Pháp lý Tự động \(3\)/)).toBeVisible();
    await expect(page.getByText("Thẩm định 4,99tr")).toBeVisible();
    // switch case
    await queueCard(page, "FINBRIDGE PAY").click();
    await expect(page.getByRole("heading", { level: 3, name: /FINBRIDGE PAY/ })).toBeVisible();
    await expect(page.getByText("vDPO 2,5tr/tháng")).toBeVisible();
    await expect(page.getByText(/Phụ trách: LS\. Nguyễn Minh Quân/)).toBeVisible();
  });

  test("đồng hồ SLA đếm ngược theo từng giây", async ({ page }) => {
    await openMarketplace(page);
    await expertTab(page).click();
    const sla = queueCard(page, SUNMED).locator("span.font-mono");
    const t1 = slaToSeconds((await sla.textContent())!);
    await page.waitForTimeout(2200);
    const t2 = slaToSeconds((await sla.textContent())!);
    expect(t1 - t2).toBeGreaterThanOrEqual(1);
    expect(t1 - t2).toBeLessThanOrEqual(4);
  });

  test("gửi Luật sư thẩm định (Tier 2) tạo hồ sơ phiên hiện tại ở đầu hàng đợi", async ({ page }) => {
    await openMarketplace(page);
    await page.getByRole("button", { name: /ThS\. Trần Thu Hà/ }).click();
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await expect(page.getByText("Đã gửi hồ sơ tới ThS. Trần Thu Hà (SLA 24h)")).toBeVisible();
    await expect(page.getByText(new RegExp(`Đã chuyển hồ sơ ${SESSION_COMPANY} tới ThS\\. Trần Thu Hà`))).toBeVisible();
    await expect(sidebarMarketBadge(page)).toHaveText("3");
    await expect(page.getByText("3 hồ sơ đang được xử lý")).toBeVisible();
    await expect(expertTab(page)).toHaveText(/\(3\)/);

    await page.getByRole("button", { name: /Mở Expert Workspace ngay/ }).click();
    await expect(expertTab(page)).toHaveAttribute("aria-selected", "true");
    const first = page.locator("main button.w-full").first();
    await expect(first).toContainText(SESSION_COMPANY);
    await expect(first).toContainText("Mới gửi");
    await expect(first).toContainText("ThS. Trần Thu Hà");
    await expect(page.getByRole("heading", { level: 3, name: SESSION_COMPANY })).toBeVisible();
    await expect(page.getByText("Thẩm định 4,99tr")).toBeVisible();
    await expect(page.getByText(/Phụ trách: ThS\. Trần Thu Hà/)).toBeVisible();
    // 4 A05 clauses generated
    for (const code of ["MẪU 01", "MẪU 02", "MẪU 03", "MẪU 04"]) {
      await expect(clauseRow(page, code)).toBeVisible();
    }
    await expect(page.getByText(/Đã duyệt \d\/4/)).toBeVisible();
  });

  test("đăng ký vDPO (Tier 3) tạo hồ sơ với gói vDPO", async ({ page }) => {
    await openMarketplace(page);
    await page.getByRole("button", { name: /LS\. Lê Hoàng Nam/ }).click();
    await page.getByRole("button", { name: "Đăng ký Ủy quyền vDPO ngay" }).click();
    await expect(page.getByText("Đã gửi hồ sơ tới LS. Lê Hoàng Nam (SLA 24h)")).toBeVisible();
    await expertTab(page).click();
    await queueCard(page, SESSION_COMPANY).click();
    await expect(page.getByRole("heading", { level: 3, name: SESSION_COMPANY })).toBeVisible();
    await expect(page.getByText("vDPO 2,5tr/tháng")).toBeVisible();
    await expect(page.getByText(/Phụ trách: LS\. Lê Hoàng Nam/)).toBeVisible();
  });

  test("sau khi gửi hồ sơ, mở tab Luật sư / DPO tự chọn hồ sơ vừa gửi", async ({ page }) => {
    await openMarketplace(page);
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await expect(expertTab(page)).toHaveText(/\(3\)/);
    // user switches via the tab (not the notice button)
    await expertTab(page).click();
    await expect(page.getByRole("heading", { level: 3, name: SESSION_COMPANY })).toBeVisible();
  });

  test("hồ sơ mới gửi bắt đầu với SLA ~24h dù người dùng đã ở trang Marketplace một lúc", async ({ page }) => {
    await openMarketplace(page);
    await page.waitForTimeout(12_000);
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await page.getByRole("button", { name: /Mở Expert Workspace ngay/ }).click();
    const sla = page.locator("main button.w-full").first().locator("span.font-mono");
    const secs = slaToSeconds((await sla.textContent())!);
    // case was created with 86390s; it must not already be ~12s older than that
    expect(secs).toBeGreaterThanOrEqual(86390 - 4);
  });

  test("đồng hồ SLA không bị reset khi rời và quay lại Marketplace", async ({ page }) => {
    await openMarketplace(page);
    await expertTab(page).click();
    const sla = () => queueCard(page, SUNMED).locator("span.font-mono");
    await page.waitForTimeout(4000);
    const before = slaToSeconds((await sla().textContent())!);
    await gotoModule(page, "Tổng quan");
    await page.waitForTimeout(1500);
    await gotoModule(page, MARKET);
    await expertTab(page).click();
    const after = slaToSeconds((await sla().textContent())!);
    expect(after, "SLA countdown must keep decreasing, not jump back").toBeLessThan(before);
  });

  test("duyệt / redline từng điều khoản cập nhật trạng thái, nhận xét và bộ đếm", async ({ page }) => {
    await openMarketplace(page);
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await page.getByRole("button", { name: /Mở Expert Workspace ngay/ }).click();
    const counter = page.getByText(/^Đã duyệt \d\/4$/);
    const initial = Number((await counter.textContent())!.match(/(\d)\//)![1]);

    const row2 = clauseRow(page, "MẪU 02");
    await row2.getByRole("button", { name: "Duyệt", exact: true }).click();
    await expect(row2).toContainText("Luật sư đã kiểm tra & phê duyệt đạt chuẩn nộp A05.");
    await expect(row2.getByRole("button", { name: "Duyệt", exact: true })).toHaveClass(/bg-\[#047857\]/);
    await expect(counter).toHaveText(`Đã duyệt ${initial + 1}/4`);

    await row2.getByRole("button", { name: "Redline", exact: true }).click();
    await expect(row2).toContainText("Yêu cầu doanh nghiệp bổ sung phụ lục giải trình trước khi nộp A05.");
    await expect(row2.getByRole("button", { name: "Redline", exact: true })).toHaveClass(/bg-\[#B91C1C\]/);
    await expect(row2.getByRole("button", { name: "Duyệt", exact: true })).not.toHaveClass(/bg-\[#047857\]/);
    await expect(counter).toHaveText(`Đã duyệt ${initial}/4`);

    // changes are scoped to this case only
    await queueCard(page, SUNMED).click();
    await expect(page.getByRole("heading", { level: 3, name: SUNMED })).toBeVisible();
    await queueCard(page, SESSION_COMPANY).click();
    await expect(clauseRow(page, "MẪU 02")).toContainText("Yêu cầu doanh nghiệp bổ sung phụ lục giải trình");
  });

  test("ký duyệt hồ sơ phiên hiện tại → dấu xác nhận luật sư xuất hiện trong bản xem trước A4 DPIA", async ({ page }) => {
    await openMarketplace(page);
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await page.getByRole("button", { name: /Mở Expert Workspace ngay/ }).click();
    await expect(sidebarMarketBadge(page)).toHaveText("3");
    await page.getByRole("button", { name: "Ký duyệt & Bàn giao Hồ sơ A05" }).click();
    await expect(page.getByText("Đã ký duyệt & đồng bộ sang bản xem trước A4")).toBeVisible();
    await expect(page.getByRole("button", { name: "Đã ký duyệt & Bàn giao" })).toBeDisabled();
    await expect(page.getByText("Đã duyệt 4/4")).toBeVisible();
    await expect(page.getByText("ĐÃ HOÀN TẤT")).toBeVisible();
    const card = queueCard(page, SESSION_COMPANY);
    await expect(card).toContainText("Đã ký duyệt");
    await expect(card).toContainText("Hoàn tất");
    await expect(sidebarMarketBadge(page)).toHaveText("2");

    await gotoModule(page, DPIA);
    await expect(page.getByText("Đã thẩm định pháp lý: LS. Nguyễn Minh Quân")).toBeVisible();
    await expect(page.getByText(/rà soát redline & ký nháy xác nhận sẵn sàng nộp Cục A05/)).toBeVisible();
    await expect(page.getByText("Verified A05")).toBeVisible();
  });

  test("ký duyệt hồ sơ của DOANH NGHIỆP KHÁC không được gắn dấu luật sư vào hồ sơ của người dùng", async ({ page }) => {
    await openMarketplace(page);
    await expertTab(page).click();
    await queueCard(page, SUNMED).click();
    await page.getByRole("button", { name: "Ký duyệt & Bàn giao Hồ sơ A05" }).click();
    await expect(queueCard(page, SUNMED)).toContainText("Đã ký duyệt");
    await gotoModule(page, DPIA);
    await expect(page.getByText("Khổ A4 · NĐ 30/2020")).toBeVisible();
    // SunMed's lawyer did not review NEXFLOW AI's dossier
    await expect(page.getByText(/Đã thẩm định pháp lý: ThS\. Trần Thu Hà/)).toHaveCount(0);
    await expect(page.getByText("Verified A05")).toHaveCount(0);
  });

  test("đổi kịch bản mẫu xóa dấu thẩm định luật sư cũ", async ({ page }) => {
    await openMarketplace(page);
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await page.getByRole("button", { name: /Mở Expert Workspace ngay/ }).click();
    await page.getByRole("button", { name: "Ký duyệt & Bàn giao Hồ sơ A05" }).click();
    const select = page.locator("aside select");
    const values = await select.locator("option").evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    await select.selectOption(values[1]);
    await gotoModule(page, DPIA);
    await expect(page.getByText("Khổ A4 · NĐ 30/2020")).toBeVisible();
    await expect(page.getByText("Verified A05")).toHaveCount(0);
  });

  test("nút 'Gửi luật sư' trong DPIA chuyển sang Marketplace", async ({ page }) => {
    await openApp(page);
    await gotoModule(page, DPIA);
    await page.getByRole("button", { name: "Gửi luật sư" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Luật sư & vDPO" })).toBeVisible();
  });

  test("Tier 1 khi không bật paywall tải ngay file .DOCX", async ({ page }) => {
    await openMarketplace(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Tải trọn bộ .DOCX ngay" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^DataShield_VN_A05_.*\.docx$/);
    await expect(page.getByText("Đã xuất trọn bộ 4 biểu mẫu A05 (.DOCX)")).toBeVisible();
  });
});

test.describe("Paywall VietQR", () => {
  test("bật paywall: nút xuất DOCX mở hộp thoại thanh toán với gói Tự phục vụ", async ({ page, issues }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName("Thanh toán VietQR · Kích hoạt Hồ sơ A05 Tức thì");
    await expect(dialog.getByText("Gói Tự Phục Vụ (A05 Pack)")).toBeVisible();
    await expect(dialog.getByRole("img", { name: "Mã thanh toán VietQR" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /DATASHIELD \w+ G1/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Xác nhận Thanh toán \(1\.990\.000đ\)/ })).toBeVisible();
    expect(issues.consoleErrors).toEqual([]);
  });

  test("chuyển gói trong hộp thoại cập nhật giá, mô tả và nội dung CK", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /Thẩm định LS/ }).click();
    await expect(dialog.getByText("Gói Thẩm Định Luật Sư / DPO (24h)")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /DATASHIELD \w+ G2/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Xác nhận Thanh toán \(4\.990\.000đ\)/ })).toBeVisible();
    await dialog.getByRole("button", { name: /vDPO Tháng/ }).click();
    await expect(dialog.getByText("DPO Thuê Ngoài (vDPO Hàng Tháng)")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /DATASHIELD \w+ VDPO/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Xác nhận Thanh toán \(2\.500\.000đ\/tháng\)/ })).toBeVisible();
  });

  test("sao chép nội dung chuyển khoản", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");
    const memoBtn = dialog.getByRole("button", { name: /DATASHIELD/ });
    const memo = (await memoBtn.textContent())!.trim();
    await memoBtn.click();
    await expect(dialog.getByText("Đã sao chép nội dung chuyển khoản")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(memo);
  });

  test("thanh toán gói Tự phục vụ: tải .DOCX, đóng hộp thoại và mở khóa xuất file", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await gotoModule(page, MARKET);
    await page.getByRole("button", { name: "Mở khóa 1.990.000đ (VietQR)" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Gói Tự Phục Vụ (A05 Pack)")).toBeVisible();
    const downloadP = page.waitForEvent("download", { timeout: 10_000 });
    await payInDialog(page, /Xác nhận Thanh toán \(1\.990\.000đ\)/);
    await expect(dialog.getByText("Đang xác thực SePay Webhook...")).toBeVisible();
    await expect(dialog.getByText(/SePay Webhook: Đã nhận 1\.990\.000đ/)).toBeVisible();
    const download = await downloadP;
    expect(download.suggestedFilename()).toMatch(/^DataShield_VN_A05_.*\.docx$/);
    await expect(page.getByText("Thanh toán thành công — Đang tải bộ hồ sơ .DOCX")).toBeVisible();
    await expect(dialog).toBeHidden();
    // unlocked
    await expect(page.getByRole("button", { name: "Tải trọn bộ .DOCX ngay" })).toBeVisible();
    const [d2] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click(),
    ]);
    expect(d2.suggestedFilename()).toMatch(/\.docx$/);
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("thanh toán gói Thẩm định LS: tạo hồ sơ chuyên gia và chuyển sang Marketplace", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /Thẩm định LS/ }).click();
    await payInDialog(page, /Xác nhận Thanh toán \(4\.990\.000đ\)/);
    await expect(dialog).toBeHidden({ timeout: 6000 });
    await expect(page.getByRole("heading", { level: 1, name: "Luật sư & vDPO" })).toBeVisible();
    await expect(page.getByText("Đã gửi hồ sơ tới LS. Nguyễn Minh Quân (SLA 24h)")).toBeVisible();
    await expect(sidebarMarketBadge(page)).toHaveText("3");
    await expertTab(page).click();
    await expect(page.locator("main button.w-full").first()).toContainText(SESSION_COMPANY);
    await expect(page.getByText("Thẩm định 4,99tr")).toBeVisible();
  });

  test("thanh toán gói vDPO: tạo hồ sơ gói vDPO", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /vDPO Tháng/ }).click();
    await payInDialog(page, /Xác nhận Thanh toán \(2\.500\.000đ\/tháng\)/);
    await expect(dialog).toBeHidden({ timeout: 6000 });
    await expect(page.getByRole("heading", { level: 1, name: "Luật sư & vDPO" })).toBeVisible();
    await expertTab(page).click();
    await expect(page.getByRole("heading", { level: 3, name: SESSION_COMPANY })).toBeVisible();
    await expect(page.getByText("vDPO 2,5tr/tháng")).toBeVisible();
  });

  test("paywall bật: nút Tier 2/3 mở paywall đúng gói; sau thanh toán hồ sơ gán cho chuyên gia đã chọn", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await gotoModule(page, MARKET);
    await page.getByRole("button", { name: "Đăng ký Ủy quyền vDPO ngay" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("DPO Thuê Ngoài (vDPO Hàng Tháng)")).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
    await expect(dialog).toBeHidden();
    // no case created when just closing
    await expect(sidebarMarketBadge(page)).toHaveText("2");

    await page.getByRole("button", { name: /ThS\. Trần Thu Hà/ }).click();
    await page.getByRole("button", { name: "Gửi Luật sư thẩm định trong 24h" }).click();
    await expect(dialog.getByText("Gói Thẩm Định Luật Sư / DPO (24h)")).toBeVisible();
    await payInDialog(page, /Xác nhận Thanh toán \(4\.990\.000đ\)/);
    await expect(dialog).toBeHidden({ timeout: 6000 });
    await expect(sidebarMarketBadge(page)).toHaveText("3");
    await expertTab(page).click();
    await queueCard(page, SESSION_COMPANY).click();
    await expect(page.getByRole("heading", { level: 3, name: SESSION_COMPANY })).toBeVisible();
    await expect(page.getByText(/Phụ trách: ThS\. Trần Thu Hà/)).toBeVisible();
  });

  test("đóng hộp thoại bằng Esc, nút X và click ra ngoài (overlay)", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    const open = () => page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");

    await open();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await open();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
    await expect(dialog).toBeHidden();

    await open();
    await expect(dialog).toBeVisible();
    await page.mouse.click(8, 450);
    await expect(dialog).toBeHidden();

    // click inside does not close
    await open();
    await dialog.getByText("Techcombank (TCB)").click();
    await expect(dialog).toBeVisible();
    // re-opens repeatedly (state reset)
    await page.keyboard.press("Escape");
    await open();
    await expect(dialog).toBeVisible();
  });

  test("a11y hộp thoại: modal, tiêu đề liên kết, focus nằm trong hộp thoại", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const labelledBy = await dialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    await expect(page.locator(`[id="${labelledBy}"]`)).toHaveText("Thanh toán VietQR · Kích hoạt Hồ sơ A05 Tức thì");
    const isModal = await dialog.evaluate((d) => d.matches(":modal"));
    expect(isModal).toBe(true);
    const focusInside = await dialog.evaluate((d) => d.contains(document.activeElement));
    expect(focusInside).toBe(true);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const inside = await dialog.evaluate((d) => d.contains(document.activeElement) || document.activeElement === document.body);
      expect(inside).toBe(true);
    }
    await expect(dialog.getByRole("button", { name: "Đóng hộp thoại" })).toBeVisible();
  });

  test("tắt rồi bật lại paywall đặt lại trạng thái mở khóa", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    const downloadP = page.waitForEvent("download", { timeout: 10_000 });
    await payInDialog(page, /Xác nhận Thanh toán \(1\.990\.000đ\)/);
    await downloadP;
    await expect(page.getByRole("dialog")).toBeHidden();

    await togglePaywall(page, false);
    await togglePaywall(page, true);
    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Gói Tự Phục Vụ (A05 Pack)")).toBeVisible();
  });

  test("paywall bật trong DPIA: nút xuất trên bản xem trước A4 bị khóa và mở paywall", async ({ page }) => {
    await openApp(page);
    await togglePaywall(page, true);
    await gotoModule(page, DPIA);
    const lockedBtn = page.locator("main").getByRole("button", { name: /DOCX/ }).last();
    await lockedBtn.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await togglePaywall(page, false);
    await expect(page.getByRole("dialog")).toBeHidden();
    const [d] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click(),
    ]);
    expect(d.suggestedFilename()).toMatch(/\.docx$/);
  });
});
