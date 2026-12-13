import { execSync } from "node:child_process";
import fs from "node:fs";
import type { Page, TestInfo } from "@playwright/test";
import { test, expect, openApp, gotoModule } from "./fixtures";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

const DPIA_LABEL = "Hồ sơ DPIA . TIA";
const DEFAULT_COMPANY = "CÔNG TY CỔ PHẦN CÔNG NGHỆ NEXFLOW AI";
const DEFAULT_MST = "0318456291";
// Strings that would indicate stale/old brand names leaking into exports
const STALE_BRANDS = /dpia[ _-]?vn|hopdong ?shield|privacy ?shield|comply|nd13|13\/2023/i;

async function openDpia(page: Page) {
  await openApp(page);
  await gotoModule(page, DPIA_LABEL);
  await expect(page.getByRole("heading", { level: 1, name: "Hồ sơ DPIA & TIA" })).toBeVisible();
}

const stepNav = (page: Page) => page.getByRole("navigation", { name: "Các bước khai báo hồ sơ" });
const stepBtn = (page: Page, label: RegExp) => stepNav(page).getByRole("button", { name: label });
const previewTabs = (page: Page) => page.getByRole("tablist", { name: "Chế độ xem" });
const previewTab = (page: Page, name: RegExp) => previewTabs(page).getByRole("tab", { name });
const docTabs = (page: Page) => page.getByRole("tablist", { name: "4 Biểu mẫu A05" });
const paper = (page: Page) => page.locator(".dossier-paper");
const missingBar = (page: Page) =>
  page.locator("div").filter({ hasText: /^Cần bổ sung để đủ điều kiện nộp:/ }).first();
const sidebarScore = (page: Page) =>
  page.locator("aside").getByRole("button", { name: /Mức hoàn thiện/ });
const vendorCard = (page: Page, text: string) =>
  page.locator("button[aria-pressed]", { hasText: text }).first();
const toast = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });

async function gotoStep(page: Page, label: RegExp) {
  await stepBtn(page, label).click();
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

async function captureDocx(page: Page, testInfo: TestInfo, trigger: () => Promise<void>) {
  const [download] = await Promise.all([page.waitForEvent("download"), trigger()]);
  const filePath = testInfo.outputPath(`dossier-${Date.now()}.docx`);
  await download.saveAs(filePath);
  const listing = execSync(`unzip -l "${filePath}"`).toString("utf8");
  const xml = execSync(`unzip -p "${filePath}" word/document.xml`).toString("utf8");
  const text = decodeXml(xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, ""));
  return { name: download.suggestedFilename(), xml, text, listing, filePath };
}

/* -------------------------------------------------------------------------- */
/* 1. Baseline & step navigation                                               */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — trạng thái mặc định & điều hướng bước", () => {
  test("hồ sơ mẫu mặc định đạt 100 điểm, đủ 4 biểu mẫu, không có chip thiếu", async ({ page, issues }) => {
    await openDpia(page);
    await expect(page.getByText("100/100 điểm", { exact: true })).toBeVisible();
    await expect(page.getByText("Đủ 4 biểu mẫu", { exact: true })).toBeVisible();
    await expect(page.getByText("Cần bổ sung để đủ điều kiện nộp:")).toHaveCount(0);
    await expect(sidebarScore(page)).toContainText("100/100");
    // A4 preview (Mẫu 01) shows company data
    await expect(docTabs(page).getByRole("tab", { name: "Mẫu 01 · Tờ khai" })).toHaveAttribute("aria-selected", "true");
    await expect(paper(page)).toContainText(DEFAULT_COMPANY);
    await expect(paper(page)).toContainText(DEFAULT_MST);
    await expect(paper(page)).toContainText("Nguyễn Hoàng Minh");
    await expect(paper(page)).toContainText("24/12/2026"); // 25/10 + 60 ngày
    expect(issues.consoleErrors).toEqual([]);
  });

  test("điều hướng 4 bước bằng Tiếp theo / Quay lại và stepper", async ({ page }) => {
    await openDpia(page);
    const back = page.getByRole("button", { name: "Quay lại" });
    const next = page.getByRole("button", { name: "Tiếp theo" });
    await expect(page.getByText("Bước 1 / 4")).toBeVisible();
    await expect(back).toBeDisabled();
    await expect(page.getByRole("heading", { name: "Thông tin doanh nghiệp" })).toBeVisible();

    await next.click();
    await expect(page.getByText("Bước 2 / 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Loại dữ liệu cá nhân", exact: true })).toBeVisible();
    await expect(stepBtn(page, /Dữ liệu/)).toHaveAttribute("aria-current", "step");

    await next.click();
    await expect(page.getByRole("heading", { name: "Tech Stack & Hạ tầng" })).toBeVisible();
    await next.click();
    await expect(page.getByRole("heading", { name: "Nhân sự DPO & Bảo mật" })).toBeVisible();
    await expect(page.getByText("Bước 4 / 4")).toBeVisible();
    await expect(next).toHaveCount(0);

    await back.click();
    await expect(page.getByText("Bước 3 / 4")).toBeVisible();

    // Jump directly via stepper
    await stepBtn(page, /Doanh nghiệp/).click();
    await expect(page.getByText("Bước 1 / 4")).toBeVisible();

    // Last step CTA goes to marketplace
    await stepBtn(page, /DPO/).click();
    await page.getByRole("button", { name: "Thẩm định Luật sư" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Luật sư & vDPO" })).toBeVisible();
  });
});

/* -------------------------------------------------------------------------- */
/* 2. Step 1 — company                                                         */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Bước 1 Doanh nghiệp", () => {
  test("sửa tên DN đồng bộ ngay vào bản A4, breadcrumb, sơ đồ luồng", async ({ page }) => {
    await openDpia(page);
    const newName = "CÔNG TY TNHH KIỂM THỬ PLAYWRIGHT";
    await page.locator("#company-name").fill(newName);
    await expect(paper(page)).toContainText(newName);
    await expect(page.getByRole("navigation", { name: "Vị trí hiện tại" })).toContainText(newName);
    await previewTab(page, /Sơ đồ luồng/).click();
    await expect(page.getByRole("img", { name: "Sơ đồ luồng chuyển dữ liệu cá nhân xuyên biên giới" })).toContainText(newName.slice(0, 22));
    // Persisted to localStorage draft
    await page.reload();
    await gotoModule(page, DPIA_LABEL);
    await expect(page.locator("#company-name")).toHaveValue(newName);
  });

  test("xóa tên DN → điểm giảm, chip thiếu xuất hiện và chip nhảy về đúng bước", async ({ page }) => {
    await openDpia(page);
    await page.locator("#company-name").fill("");
    await expect(page.getByText("92/100 điểm", { exact: true })).toBeVisible();
    await expect(page.getByText("Còn 1 mục", { exact: true })).toBeVisible();
    await expect(sidebarScore(page)).toContainText("92/100");
    await expect(page.getByText("Còn trường thiếu")).toBeVisible();
    await expect(paper(page)).toContainText("[THIẾU TÊN DOANH NGHIỆP]");

    // move to step 4, then use the chip to jump back
    await gotoStep(page, /DPO/);
    await expect(page.getByText("Bước 4 / 4")).toBeVisible();
    await page.getByRole("button", { name: "Thiếu tên đầy đủ doanh nghiệp theo ĐKKD" }).click();
    await expect(page.getByText("Bước 1 / 4")).toBeVisible();
    await expect(page.locator("#company-name")).toBeVisible();

    await page.locator("#company-name").fill("CÔNG TY ABC VIỆT NAM");
    await expect(page.getByText("100/100 điểm", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thiếu tên đầy đủ doanh nghiệp theo ĐKKD" })).toHaveCount(0);
  });

  test("MST sai định dạng bị gắn cờ; MST 13 số có dấu gạch được chấp nhận", async ({ page }) => {
    await openDpia(page);
    const mst = page.locator("#company-mst");
    await mst.fill("12345");
    await expect(page.getByRole("button", { name: "Mã số thuế (MST) phải gồm 10 hoặc 13 chữ số" })).toBeVisible();
    await expect(paper(page)).toContainText("[THIẾU HOẶC SAI ĐỊNH DẠNG MST]");
    await mst.fill("0318456291-001");
    await expect(page.getByRole("button", { name: /Mã số thuế \(MST\)/ })).toHaveCount(0);
    await expect(paper(page)).toContainText("0318456291-001");
    await expect(page.getByText("100/100 điểm", { exact: true })).toBeVisible();
  });

  test("mục đích / thời hạn lưu trữ / số người dùng / ngày bắt đầu cập nhật Mẫu 01 & 02", async ({ page }) => {
    await openDpia(page);
    await page.locator("#user-count").fill("120.000");
    await page.locator("#start-date").fill("2026-11-01");
    await expect(page.getByText("Hạn: 31/12/2026")).toBeVisible();
    await expect(paper(page)).toContainText("31/12/2026");
    await expect(paper(page)).toContainText("120.000");

    await page.getByRole("button", { name: "Mục đích, Vai trò & Thời hạn lưu trữ" }).click();
    await page.getByRole("button", { name: "05 năm", exact: true }).click();
    await expect(page.locator("#company-retention")).toHaveValue("05 năm");
    await page.locator("#company-purpose").fill("Mục đích kiểm thử tự động E2E");
    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(paper(page)).toContainText("Mục đích kiểm thử tự động E2E");
    await expect(paper(page)).toContainText("Thời hạn lưu trữ: 05 năm");
    await expect(paper(page)).toContainText("120.000 cá nhân");
  });
});

/* -------------------------------------------------------------------------- */
/* 3. Step 2 — data categories                                                 */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Bước 2 Dữ liệu", () => {
  test("lọc/tìm kiếm & chọn nhóm dữ liệu nhạy cảm cập nhật đếm và Mẫu 02", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /Dữ liệu/);
    await expect(page.getByText("4 Cơ bản", { exact: true })).toBeVisible();
    await expect(page.getByText("1 Nhạy cảm", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: /Nhạy cảm \(10\)/ }).click();
    await expect(page.locator("button[aria-pressed]", { hasText: "Họ tên & Ngày sinh" })).toHaveCount(0);
    await vendorCard(page, "Sức khỏe & Bệnh án").click();
    await expect(vendorCard(page, "Sức khỏe & Bệnh án")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("2 Nhạy cảm", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: /Tất cả/ }).first().click();
    await page.getByRole("searchbox", { name: "Tìm loại dữ liệu cá nhân" }).fill("CCCD");
    await expect(page.locator("button[aria-pressed]", { hasText: "CCCD / Hộ chiếu / MST" })).toBeVisible();
    await page.getByRole("searchbox", { name: "Tìm loại dữ liệu cá nhân" }).fill("zzzz-khong-co");
    await expect(page.getByText(/Không tìm thấy loại dữ liệu phù hợp/)).toBeVisible();

    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(paper(page)).toContainText("(4 Cơ bản · 2 Nhạy cảm)");
    await expect(paper(page)).toContainText("DLCN Nhạy cảm");
  });

  test("bỏ chọn toàn bộ dữ liệu → chip thiếu, điểm -20, Mẫu 02 báo thiếu", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /Dữ liệu/);
    for (const label of ["Họ tên & Ngày sinh", "SĐT & Email", "IP, Cookie & Thiết bị", "Đơn hàng & CSKH", "Tài chính & Ngân hàng"]) {
      await vendorCard(page, label).click();
    }
    await expect(page.getByText("80/100 điểm", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chưa chọn danh mục dữ liệu cá nhân xử lý" })).toBeVisible();
    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(paper(page)).toContainText("[THIẾU BẮT BUỘC: CHƯA CHỌN DANH MỤC DỮ LIỆU]");
    // chip jumps to data step from another step
    await gotoStep(page, /Doanh nghiệp/);
    await page.getByRole("button", { name: "Chưa chọn danh mục dữ liệu cá nhân xử lý" }).click();
    await expect(page.getByRole("heading", { name: "Loại dữ liệu cá nhân", exact: true })).toBeVisible();
  });
});

/* -------------------------------------------------------------------------- */
/* 4. Step 3 — vendors                                                         */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Bước 3 Tech Stack", () => {
  test("chọn/bỏ nhà cung cấp cập nhật khay, số TIA, sơ đồ và Mẫu 03", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /Tech Stack/);
    await expect(page.getByText(/Đang chọn 7 \(7 TIA · 0 VN\)/)).toBeVisible();
    await expect(previewTab(page, /Sơ đồ luồng \(7\)/)).toBeVisible();

    await vendorCard(page, "VNPAY").click(); // domestic
    await expect(page.getByText(/Đang chọn 8 \(7 TIA · 1 VN\)/)).toBeVisible();
    await expect(previewTab(page, /Sơ đồ luồng \(7\)/)).toBeVisible();

    await vendorCard(page, "Anthropic").click(); // cross-border
    await expect(page.getByText(/Đang chọn 9 \(8 TIA · 1 VN\)/)).toBeVisible();
    await expect(previewTab(page, /Sơ đồ luồng \(8\)/)).toBeVisible();
    await expect(docTabs(page).getByRole("tab", { name: "Mẫu 03 · TIA (8)" })).toBeVisible();

    // Remove via tray chip X
    await page.getByRole("button", { name: "Bỏ chọn Anthropic" }).click();
    await expect(previewTab(page, /Sơ đồ luồng \(7\)/)).toBeVisible();

    // Clear all → missing vendor chip, score 75
    await page.getByRole("button", { name: "Xóa hết" }).click();
    await expect(page.getByText("75/100 điểm", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chưa khai báo hạ tầng lưu trữ / nhà cung cấp dịch vụ" })).toBeVisible();
    await docTabs(page).getByRole("tab", { name: "Mẫu 03 · TIA (0)" }).click();
    await expect(paper(page)).toContainText("Không phát sinh nghĩa vụ lập Hồ sơ chuyển dữ liệu xuyên biên giới");
    await previewTab(page, /Sơ đồ luồng/).click();
    await expect(page.getByRole("img", { name: "Sơ đồ luồng chuyển dữ liệu cá nhân xuyên biên giới" })).toContainText("Chưa chọn nhà cung cấp hạ tầng");
  });

  test("thêm dịch vụ riêng nước ngoài (điền nhanh Lark) rồi xóa — đồng bộ TIA & sơ đồ", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /Tech Stack/);
    await page.getByRole("button", { name: "Thêm riêng" }).click();
    const dialog = page.getByRole("dialog", { name: "Thêm dịch vụ / hệ thống riêng" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Thêm vào Tech Stack" })).toBeDisabled();
    await dialog.getByRole("button", { name: "+ Lark Suite" }).click();
    await expect(dialog.locator("#cv-name")).toHaveValue("Lark Suite");
    await expect(dialog.locator("#cv-country")).toHaveValue("Singapore");
    await dialog.getByRole("button", { name: "Thêm vào Tech Stack" }).click();
    await expect(dialog).toBeHidden();
    await expect(toast(page, "Đã thêm Lark Suite vào Tech Stack")).toBeVisible();
    await expect(page.getByText(/Đang chọn 8 \(8 TIA · 0 VN\)/)).toBeVisible();
    await expect(page.getByText("Lark Technologies Pte. Ltd.").first()).toBeVisible(); // inspector

    await expect(docTabs(page).getByRole("tab", { name: "Mẫu 03 · TIA (8)" })).toBeVisible();
    await docTabs(page).getByRole("tab", { name: "Mẫu 03 · TIA (8)" }).click();
    await expect(paper(page)).toContainText("Lark Technologies Pte. Ltd.");
    await previewTab(page, /Sơ đồ luồng \(8\)/).click();
    await expect(page.getByRole("img", { name: "Sơ đồ luồng chuyển dữ liệu cá nhân xuyên biên giới" })).toContainText("Lark Suite");

    // persisted after reload
    await page.reload();
    await gotoModule(page, DPIA_LABEL);
    await gotoStep(page, /Tech Stack/);
    await expect(page.getByText(/Đang chọn 8 \(8 TIA · 0 VN\)/)).toBeVisible();

    // delete custom vendor from the inspector
    await page.getByRole("button", { name: "Lark Suite", exact: true }).click();
    await page.getByRole("button", { name: "Xóa dịch vụ tùy chỉnh" }).click();
    await expect(toast(page, "Đã xóa dịch vụ tùy chỉnh")).toBeVisible();
    await expect(page.getByText(/Đang chọn 7 \(7 TIA · 0 VN\)/)).toBeVisible();
    await expect(previewTab(page, /Sơ đồ luồng \(7\)/)).toBeVisible();
  });

  test("thêm dịch vụ nội địa từ ô tìm kiếm không có kết quả → chỉ vào DPIA, không vào TIA", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /Tech Stack/);
    await page.getByRole("searchbox", { name: "Tìm nhà cung cấp" }).fill("ERP Nội Bộ XYZ");
    await expect(page.getByText("Không tìm thấy dịch vụ phù hợp.")).toBeVisible();
    await page.getByRole("button", { name: /Thêm “ERP Nội Bộ XYZ”/ }).click();
    const dialog = page.getByRole("dialog", { name: "Thêm dịch vụ / hệ thống riêng" });
    await expect(dialog.locator("#cv-name")).toHaveValue("ERP Nội Bộ XYZ");
    await dialog.locator("#cv-entity").fill("Công ty TNHH Phần mềm XYZ");
    await dialog.getByRole("button", { name: "Thêm vào Tech Stack" }).click();
    await expect(page.getByText(/Đang chọn 8 \(7 TIA · 1 VN\)/)).toBeVisible();
    await expect(previewTab(page, /Sơ đồ luồng \(7\)/)).toBeVisible();
    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(paper(page)).toContainText("ERP Nội Bộ XYZ");
    await expect(paper(page)).toContainText("Công ty TNHH Phần mềm XYZ");
  });

  test("Quét tự động (mẫu package.json) — thông báo số dịch vụ khớp số thực sự được thêm", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /Tech Stack/);
    const trayText = async () => (await page.getByText(/Đang chọn \d+/).textContent()) ?? "";
    const before = Number(/Đang chọn (\d+)/.exec(await trayText())![1]);
    await page.getByRole("button", { name: "Quét tự động" }).click();
    const dialog = page.getByRole("dialog", { name: "Quét tự động Tech Stack" });
    await dialog.getByRole("button", { name: "package.json / .env / HTML" }).click();
    await dialog.getByRole("button", { name: "Dùng thử mẫu" }).click();
    const newBadge = dialog.getByText(/^\d+ dịch vụ mới$/);
    await expect(newBadge).toBeVisible();
    const newCount = Number(/^(\d+)/.exec((await newBadge.textContent())!)![1]);
    await dialog.getByRole("button", { name: /Áp dụng \d+ dịch vụ/ }).click();
    const t = page.getByRole("status");
    await expect(t).toContainText("từ bộ quét tự động");
    const announced = Number(/Đã đồng bộ (\d+) dịch vụ/.exec((await t.textContent())!)![1]);
    await expect.poll(async () => Number(/Đang chọn (\d+)/.exec(await trayText())![1])).toBe(before + newCount);
    expect(announced, "toast should announce the number of services actually added").toBe(newCount);
  });
});

/* -------------------------------------------------------------------------- */
/* 5. Step 4 — DPO & security measures                                         */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Bước 4 DPO & Bảo mật", () => {
  test("DPO nội bộ < 2 năm KN → chưa đạt, chip, điểm giảm, Mẫu 04 báo lỗi; link sang vDPO", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /DPO/);
    await expect(page.getByText("Đạt chuẩn", { exact: true })).toBeVisible();
    await page.locator("#dpo-exp").fill("1");
    await expect(page.getByText("Chưa đạt chuẩn", { exact: true })).toBeVisible();
    await expect(page.getByText("87/100 điểm", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "DPO nội bộ thiếu điều kiện bằng cấp Cao đẳng+ hoặc < 2 năm KN" })).toBeVisible();
    await docTabs(page).getByRole("tab", { name: "Mẫu 04 · DPO" }).click();
    await expect(paper(page)).toContainText("Nhân sự DPO nội bộ chưa đủ chuẩn NĐ 356");
    await page.getByRole("button", { name: "Thuê Luật sư / vDPO đạt chuẩn ngay →" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Luật sư & vDPO" })).toBeVisible();
  });

  test("chọn Thuê vDPO tự điền thông tin vào Mẫu 04; Miễn trừ SME khi có dữ liệu nhạy cảm bị từ chối", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /DPO/);
    await vendorCard(page, "Thuê vDPO").click();
    await expect(vendorCard(page, "Thuê vDPO")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#dpo-name")).toHaveCount(0);
    await docTabs(page).getByRole("tab", { name: "Mẫu 04 · DPO" }).click();
    await expect(paper(page)).toContainText("LS. Nguyễn Minh Quân (vDPO — DataShield VN Legal)");
    await expect(paper(page)).toContainText("vdpo@datashield.vn");
    await expect(page.getByText("100/100 điểm", { exact: true })).toBeVisible();

    await vendorCard(page, "Miễn trừ SME").click();
    await expect(page.getByText("Chưa đạt chuẩn", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Không đủ diện miễn trừ SME do có dữ liệu nhạy cảm / quy mô lớn" })).toBeVisible();
    await expect(paper(page)).toContainText("Về việc xác nhận diện miễn trừ tạm thời");
  });

  test("thêm / xóa biện pháp bảo mật tùy chỉnh đồng bộ Mẫu 02 mục IV", async ({ page }) => {
    await openDpia(page);
    await gotoStep(page, /DPO/);
    await expect(page.getByText("Biện pháp bảo mật (6)")).toBeVisible();
    const input = page.getByPlaceholder("Thêm biện pháp bảo vệ khác...");
    await input.fill("Kiểm thử xâm nhập (pentest) định kỳ 6 tháng");
    await input.press("Enter");
    await expect(page.getByText("Biện pháp bảo mật (7)")).toBeVisible();
    await expect(input).toHaveValue("");
    // duplicate is ignored
    await input.fill("Kiểm thử xâm nhập (pentest) định kỳ 6 tháng");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByText("Biện pháp bảo mật (7)")).toBeVisible();

    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(paper(page)).toContainText("Kiểm thử xâm nhập (pentest) định kỳ 6 tháng");

    await page.getByRole("button", { name: "Xóa biện pháp" }).click();
    await expect(page.getByText("Biện pháp bảo mật (6)")).toBeVisible();
    // uncheck a default measure
    await page.getByRole("checkbox", { name: /Đào tạo nhận thức/ }).uncheck();
    await expect(page.getByText("Biện pháp bảo mật (5)")).toBeVisible();
    await expect(paper(page)).not.toContainText("Đào tạo nhận thức bảo vệ dữ liệu cá nhân");
  });
});

/* -------------------------------------------------------------------------- */
/* 6. Preview sub-tabs                                                         */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Các tab xem trước", () => {
  test("4 tab xem trước hiển thị đúng nội dung; click nút trên sơ đồ mở thông tin pháp nhân", async ({ page }) => {
    await openDpia(page);
    await expect(previewTab(page, /Hồ sơ A4/)).toHaveAttribute("aria-selected", "true");
    for (const [tab, title] of [
      ["Mẫu 01 · Tờ khai", "THÔNG BÁO GỬI HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG"],
      ["Mẫu 02 · DPIA", "BÁO CÁO ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ DỮ LIỆU CÁ NHÂN (DPIA)"],
      ["Mẫu 03 · TIA (7)", "HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU CÁ NHÂN RA NƯỚC NGOÀI"],
      ["Mẫu 04 · DPO", "Về việc bổ nhiệm / ủy quyền Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO)"],
    ] as const) {
      await docTabs(page).getByRole("tab", { name: tab }).click();
      await expect(paper(page)).toContainText(title);
    }

    await previewTab(page, /Sơ đồ luồng/).click();
    await expect(page.getByText("Sơ đồ luồng dữ liệu & biên giới TIA")).toBeVisible();
    await expect(page.getByText(/Phát hiện 7 luồng chuyển DLCN xuyên biên giới/)).toBeVisible();
    await page.getByRole("button", { name: /Xem chi tiết pháp nhân Stripe/ }).click();
    await expect(page.locator("h4", { hasText: "Stripe" })).toBeVisible();

    await previewTab(page, /Rủi ro & nộp A05/).click();
    await expect(page.getByText("Ma trận Giảm thiểu Rủi ro")).toBeVisible();
    await expect(page.getByText("Lộ trình 5 bước nộp Cục A05")).toBeVisible();

    await previewTab(page, /Chính sách web/).click();
    await expect(page.getByText("CHÍNH SÁCH BẢO VỆ DỮ LIỆU CÁ NHÂN", { exact: true })).toBeVisible();

    // "Gửi luật sư" button
    await page.getByRole("button", { name: "Gửi luật sư" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Luật sư & vDPO" })).toBeVisible();
  });
});

/* -------------------------------------------------------------------------- */
/* 7. Risk & submission guide                                                  */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Rủi ro & nộp A05", () => {
  test("bổ sung biện pháp từ rà soát rủi ro đồng bộ Mẫu 02, Bước 4, badge rủi ro & PII Shield", async ({ page }) => {
    await openDpia(page);
    await expect(previewTab(page, /Rủi ro & nộp A05/)).toHaveText(/Rủi ro & nộp A05\s*1$/);
    await previewTab(page, /Rủi ro & nộp A05/).click();
    await expect(page.getByText("Rủi ro chuyển dữ liệu qua AI nước ngoài (OpenAI)")).toBeVisible();
    await expect(page.getByText("Giảm 59% rủi ro")).toBeVisible();
    await expect(page.getByText("1 cần khắc phục")).toBeVisible();

    await page.getByRole("button", { name: "Bổ sung vào Mẫu 02 DPIA" }).click();
    await expect(toast(page, "Đã đồng bộ biện pháp bảo vệ vào Mẫu 02 DPIA")).toBeVisible();
    await expect(page.getByText("Đã có biện pháp kiểm soát dữ liệu gửi AI (OpenAI)")).toBeVisible();
    await expect(page.getByText("Giảm 72% rủi ro")).toBeVisible();
    await expect(page.getByText(/cần khắc phục/)).toHaveCount(0);
    await expect(previewTab(page, /Rủi ro & nộp A05/)).toHaveText(/Rủi ro & nộp A05$/);

    await gotoStep(page, /DPO/);
    await expect(page.getByText("Biện pháp bảo mật (7)")).toBeVisible();
    await previewTab(page, /Hồ sơ A4/).click();
    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(paper(page)).toContainText("Ẩn danh hóa/che mờ PII");

    await gotoModule(page, "PII Shield cho AI");
    await expect(page.getByText("Đã ghi nhận vào hồ sơ")).toBeVisible();
  });

  test("nút chuyển phân hệ trong rà soát rủi ro mở đúng module", async ({ page }) => {
    await openDpia(page);
    await previewTab(page, /Rủi ro & nộp A05/).click();
    await page.getByRole("button", { name: "Mở PII Shield AI →" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "PII Shield cho AI" })).toBeVisible();
  });

  test("checklist 5 bước lưu tiến độ sau reload", async ({ page }) => {
    await openDpia(page);
    await previewTab(page, /Rủi ro & nộp A05/).click();
    await expect(page.getByText("1/5", { exact: true })).toBeVisible(); // step 1 auto-done at 100 điểm
    await page.getByRole("button", { name: /Ký & đóng dấu pháp nhân/ }).click();
    await expect(page.getByText("2/5", { exact: true })).toBeVisible();
    await page.reload();
    await gotoModule(page, DPIA_LABEL);
    await previewTab(page, /Rủi ro & nộp A05/).click();
    await expect(page.getByText("2/5", { exact: true })).toBeVisible();
  });

  test("bước 1 checklist không được giữ trạng thái 'xong' khi hồ sơ lại thiếu trường", async ({ page }) => {
    await openDpia(page);
    await previewTab(page, /Rủi ro & nộp A05/).click();
    await expect(page.getByText("1/5", { exact: true })).toBeVisible();
    // user clicks the (auto-done) first step
    await page.getByRole("button", { name: /Hoàn thiện 4 biểu mẫu A05/ }).click();
    // dossier becomes incomplete
    await page.locator("#company-name").fill("");
    await expect(page.getByText(/Còn 1 mục bắt buộc cần bổ sung/)).toBeVisible();
    await expect(page.getByText("0/5", { exact: true }), "step 1 must not count as done while fields are missing").toBeVisible();
  });
});

/* -------------------------------------------------------------------------- */
/* 8. Exports                                                                  */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Xuất DOCX / In A4", () => {
  test("Tải .DOCX chứa đúng dữ liệu đã sửa, XML hợp lệ, không có tên thương hiệu cũ", async ({ page }, testInfo) => {
    await openDpia(page);
    const name = "CÔNG TY CỔ PHẦN A&B <TEST> VIỆT NAM";
    await page.locator("#company-name").fill(name);
    await page.locator("#company-mst").fill("0101234567");
    await gotoStep(page, /DPO/);
    const input = page.getByPlaceholder("Thêm biện pháp bảo vệ khác...");
    await input.fill("Biện pháp riêng E2E-123");
    await input.press("Enter");

    const dl = await captureDocx(page, testInfo, () =>
      page.getByRole("button", { name: "Tải .DOCX" }).click()
    );
    await expect(toast(page, "Đã xuất trọn bộ 4 biểu mẫu A05 (.DOCX)")).toBeVisible();
    expect(dl.name).toBe("DataShield_VN_A05_0101234567_2026.docx");
    expect(dl.listing).toContain("word/document.xml");
    expect(dl.listing).toContain("[Content_Types].xml");
    expect(dl.text).toContain(`1. Tên cơ quan, tổ chức, doanh nghiệp: ${name}`);
    expect(dl.text).toContain("2. Mã số doanh nghiệp / Mã số thuế: 0101234567");
    expect(dl.text).toContain("Nguyễn Hoàng Minh");
    expect(dl.text).toContain("Biện pháp riêng E2E-123");
    expect(dl.text).toContain("Trần Quốc Bảo");
    expect(dl.text).toContain("OpenAI");
    expect(dl.text).not.toContain(DEFAULT_COMPANY);
    expect(dl.text).not.toMatch(STALE_BRANDS);
    const parseErrors = await page.evaluate(
      (xml) => new DOMParser().parseFromString(xml, "application/xml").getElementsByTagName("parsererror").length,
      dl.xml
    );
    expect(parseErrors, "document.xml must be well-formed").toBe(0);
  });

  test("nút Xuất .DOCX ở header và ở tab Rủi ro đều tải file", async ({ page }, testInfo) => {
    await openDpia(page);
    const a = await captureDocx(page, testInfo, () =>
      page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click()
    );
    expect(a.name).toMatch(/\.docx$/);
    expect(a.text).toContain(DEFAULT_COMPANY);
    await previewTab(page, /Rủi ro & nộp A05/).click();
    const b = await captureDocx(page, testInfo, () =>
      page.getByRole("button", { name: "Tải .DOCX" }).click()
    );
    expect(b.text).toContain(DEFAULT_MST);
  });

  test("DOCX Mẫu 04 (miễn trừ SME) nêu đúng đầu mối như bản xem trước — không dùng tên vDPO cũ", async ({ page }, testInfo) => {
    await openApp(page);
    await page.locator("aside select").selectOption("ecommerce-omnichannel");
    await gotoModule(page, DPIA_LABEL);
    await gotoStep(page, /DPO/);
    await vendorCard(page, "Miễn trừ SME").click();
    await docTabs(page).getByRole("tab", { name: "Mẫu 04 · DPO" }).click();
    await expect(paper(page)).toContainText("phân công ông/bà Võ Thành Trung làm đầu mối liên hệ với Cục A05");
    const dl = await captureDocx(page, testInfo, () =>
      page.getByRole("button", { name: "Tải .DOCX" }).click()
    );
    expect(dl.text, "DOCX contact person must match preview (legal rep)").toContain("cử ông/bà Võ Thành Trung làm đầu mối");
    expect(dl.text).not.toContain("LS. Nguyễn Minh Quân (DPO Thuê ngoài");
  });

  test("In A4 mở popup bản in chứa dữ liệu hồ sơ hiện tại", async ({ page }) => {
    await openDpia(page);
    await page.locator("#company-name").fill("CÔNG TY TNHH IN ẤN A4 KIỂM THỬ");
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByRole("button", { name: "In A4" }).click(),
    ]);
    await popup.waitForLoadState("domcontentloaded");
    await expect(popup.locator("body")).toContainText("CÔNG TY TNHH IN ẤN A4 KIỂM THỬ");
    await expect(popup.locator("body")).toContainText(DEFAULT_MST);
    await expect(popup.locator("h1")).toHaveCount(4);
    await expect(popup.locator("body")).toContainText("DataShield VN");
    expect(await popup.title()).toContain("CÔNG TY TNHH IN ẤN A4 KIỂM THỬ");
    expect(await popup.content()).not.toMatch(STALE_BRANDS);
    await expect(toast(page, "Đã mở bản in khổ A4 chuẩn NĐ 30/2020")).toBeVisible();
  });
});

/* -------------------------------------------------------------------------- */
/* 9. Paywall                                                                  */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Paywall", () => {
  test("bật paywall: khóa xuất DOCX/In, che Mẫu 02; thanh toán mô phỏng mở khóa và tải DOCX", async ({ page }, testInfo) => {
    await openDpia(page);
    let downloads = 0;
    page.on("download", () => downloads++);
    await page.locator("aside").getByRole("switch", { name: "Bật chế độ Paywall" }).click();
    await expect(page.locator("aside").getByRole("switch", { name: "Bật chế độ Paywall" })).toHaveAttribute("aria-checked", "true");

    const payDialog = page.getByRole("dialog", { name: "Thanh toán VietQR · Kích hoạt Hồ sơ A05 Tức thì" });
    await page.getByRole("button", { name: "Tải .DOCX" }).click();
    await expect(payDialog).toBeVisible();
    await payDialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
    await expect(payDialog).toBeHidden();

    await page.getByRole("button", { name: "In A4" }).click();
    await expect(payDialog).toBeVisible();
    await payDialog.getByRole("button", { name: "Đóng hộp thoại" }).click();

    await page.getByRole("button", { name: /Xuất hồ sơ \.DOCX/ }).click();
    await expect(payDialog).toBeVisible();
    await payDialog.getByRole("button", { name: "Đóng hộp thoại" }).click();
    expect(downloads).toBe(0);

    await docTabs(page).getByRole("tab", { name: "Mẫu 02 · DPIA" }).click();
    await expect(page.getByText("Mở khóa Trọn bộ 4 Biểu mẫu A05 (.DOCX & PDF A4)")).toBeVisible();
    await page.getByRole("button", { name: "Mở khóa 1.990.000đ (VietQR)" }).click();
    await expect(payDialog).toBeVisible();
    await expect(payDialog).toContainText(`DATASHIELD ${DEFAULT_MST} G1`);

    const dl = await captureDocx(page, testInfo, () =>
      payDialog.getByRole("button", { name: /Mô phỏng SePay — Xác nhận Thanh toán/ }).click()
    );
    expect(dl.text).toContain(DEFAULT_COMPANY);
    await expect(toast(page, "Thanh toán thành công — Đang tải bộ hồ sơ .DOCX")).toBeVisible();
    await expect(payDialog).toBeHidden();
    await expect(page.getByText("Mở khóa Trọn bộ 4 Biểu mẫu A05 (.DOCX & PDF A4)")).toHaveCount(0);
  });
});

/* -------------------------------------------------------------------------- */
/* 10. Policy & cookie banner studio                                           */
/* -------------------------------------------------------------------------- */

test.describe("DPIA — Chính sách web & Cookie banner", () => {
  test("chính sách đồng bộ hồ sơ; Copy MD/HTML vào clipboard; tải .HTML", async ({ page, context }, testInfo) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openDpia(page);
    await page.locator("#company-name").fill("CÔNG TY TNHH CHÍNH SÁCH E2E");
    await previewTab(page, /Chính sách web/).click();
    await expect(page.getByText("Tự động cập nhật theo 5 nhóm dữ liệu & 7 đối tác quốc tế")).toBeVisible();
    await expect(page.getByText("2. Dữ liệu Cá nhân Thu thập (4 cơ bản · 1 nhạy cảm)")).toBeVisible();
    await expect(
      page.locator("h5", { hasText: "1. Đơn vị Kiểm soát & Đầu mối DPO" }).locator("..")
    ).toContainText("CÔNG TY TNHH CHÍNH SÁCH E2E");

    await page.getByRole("button", { name: "Copy MD" }).click();
    await expect(toast(page, "Đã sao chép Markdown")).toBeVisible();
    const md = await page.evaluate(() => navigator.clipboard.readText());
    expect(md).toContain("# CHÍNH SÁCH BẢO VỆ DỮ LIỆU CÁ NHÂN");
    expect(md).toContain("CÔNG TY TNHH CHÍNH SÁCH E2E");
    expect(md).toContain(DEFAULT_MST);
    expect(md).toContain("OpenAI");

    await page.getByRole("button", { name: "Copy HTML" }).click();
    await expect(toast(page, "Đã sao chép HTML")).toBeVisible();
    const html = await page.evaluate(() => navigator.clipboard.readText());
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("CÔNG TY TNHH CHÍNH SÁCH E2E");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Tải .HTML" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`chinh-sach-bao-mat-${DEFAULT_MST}.html`);
    const p = testInfo.outputPath("policy.html");
    await download.saveAs(p);
    const content = fs.readFileSync(p, "utf8");
    expect(content).toContain("CÔNG TY TNHH CHÍNH SÁCH E2E");
    expect(content).not.toMatch(STALE_BRANDS);
    await expect(toast(page, "Đã tải trang Chính sách Bảo mật (.HTML)")).toBeVisible();

    await page.getByRole("button", { name: "Mở phân hệ DSAR 48h" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Yêu cầu dữ liệu (DSAR)" })).toBeVisible();
  });

  test("ngày cập nhật chính sách khớp ngày lập hồ sơ A4", async ({ page }) => {
    await openDpia(page);
    const a4Date = (await paper(page).getByText(/Việt Nam, ngày \d+ tháng \d+ năm \d+/).first().textContent())!;
    const dateStr = /ngày \d+ tháng \d+ năm \d+/.exec(a4Date)![0];
    await previewTab(page, /Chính sách web/).click();
    await expect(page.getByText(/Cập nhật: ngày/)).toContainText(dateStr);
  });

  test("chính sách ở chế độ miễn trừ SME dùng email liên hệ DN, không dùng email vDPO cũ", async ({ page }) => {
    await openApp(page);
    await page.locator("aside select").selectOption("ecommerce-omnichannel");
    await gotoModule(page, DPIA_LABEL);
    await gotoStep(page, /DPO/);
    await vendorCard(page, "Miễn trừ SME").click();
    await previewTab(page, /Chính sách web/).click();
    // Section 1 (DPO contact) uses the company e-mail in SME mode …
    await expect(page.getByText(/Võ Thành Trung \(legal@kidomart\.vn\)/)).toBeVisible();
    // … so the data-subject-rights e-mail in section 5 must not point to the old outsourced vDPO
    const rights = page.locator("p", { hasText: "Người dùng có quyền được biết" });
    await expect(rights).toContainText("legal@kidomart.vn");
    await expect(rights).not.toContainText("datashield.vn");
  });

  test("cookie banner: màu/vị trí đổi mã nhúng, xem trước opt-in mặc định tắt, sao chép mã", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openDpia(page);
    await previewTab(page, /Chính sách web/).click();
    await page.getByRole("button", { name: "Cookie Opt-in Banner" }).click();
    const code = page.locator("pre code");
    await expect(code).toContainText("#2563EB");
    await page.getByRole("button", { name: "Màu emerald" }).click();
    await expect(code).toContainText("#059669");
    await expect(code).not.toContainText("#2563EB");
    await page.getByRole("button", { name: "Thanh ngang" }).click();
    await expect(code).toContainText("left:16px;right:16px");
    await expect(code).toContainText(DEFAULT_COMPANY.slice(0, 36));

    const analytics = page.getByRole("switch", { name: "Bật cookie phân tích" });
    const ads = page.getByRole("switch", { name: "Bật cookie quảng cáo" });
    await expect(analytics).toHaveAttribute("aria-checked", "false");
    await expect(ads).toHaveAttribute("aria-checked", "false");
    await page.getByRole("button", { name: "Lưu lựa chọn" }).click();
    await expect(page.getByText("Đã lưu: Phân tích (Tắt) · Quảng cáo (Tắt)")).toBeVisible();
    await analytics.click();
    await page.getByRole("button", { name: "Lưu lựa chọn" }).click();
    await expect(page.getByText("Đã lưu: Phân tích (Bật) · Quảng cáo (Tắt)")).toBeVisible();
    await page.getByRole("button", { name: "Đồng ý tất cả" }).click();
    await expect(ads).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Chỉ thiết yếu" }).click();
    await expect(ads).toHaveAttribute("aria-checked", "false");

    await page.getByRole("button", { name: "Sao chép mã nhúng" }).click();
    await expect(toast(page, "Đã sao chép mã nhúng Cookie Banner")).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain("dpia-cookie-banner");
    expect(clip).toContain("#059669");
  });

  test("mã nhúng cookie hợp lệ JS khi tên DN có dấu nháy đơn", async ({ page }) => {
    await openDpia(page);
    await page.locator("#company-name").fill("CÔNG TY TNHH L'AMOUR VIỆT NAM");
    await previewTab(page, /Chính sách web/).click();
    await page.getByRole("button", { name: "Cookie Opt-in Banner" }).click();
    const snippet = (await page.locator("pre code").textContent())!;
    const js = /<script>([\s\S]*)<\/script>/.exec(snippet)![1];
    const syntaxError = await page.evaluate((src) => {
      try {
        // parse only, do not execute
        new Function(src);
        return null;
      } catch (e) {
        return String(e);
      }
    }, js);
    expect(syntaxError, "embed snippet must be valid JavaScript").toBeNull();
  });
});
