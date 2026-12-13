import { test, expect, openApp, gotoModule } from "./fixtures";
import type { Page, Route } from "@playwright/test";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const H1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });

const MOCK_SCAN = {
  scannedUrl: "https://mock-shop.vn/",
  status: 200,
  score: 61,
  responseTimeMs: 120,
  telemetry: {
    httpsEnforced: true,
    hstsPresent: true,
    cspPresent: false,
    privacyLinkFound: true,
    cookieBannerDetected: false,
    preTickedCount: 0,
    crossBorderCount: 2,
  },
  findings: [
    {
      id: "ws-tia",
      severity: "critical",
      title: "Phát hiện 2 dịch vụ chuyển dữ liệu xuyên biên giới (Cần TIA)",
      legalRef: "Điều 25 Luật 91/2025 & NĐ 330/2026",
      detail: "Website kết nối tới hạ tầng nước ngoài (GA4, HubSpot).",
      fineRange: "Tới 5% doanh thu",
    },
    {
      id: "ws-cookie",
      severity: "high",
      title: "Chưa phát hiện Cookie Opt-in Banner trước khi tải script theo dõi",
      legalRef: "Điều 9 Luật 91/2025/QH15",
      detail: "Pixel đang chạy mà chưa có cơ chế xin đồng ý.",
      fineRange: "80 – 150 triệu đ",
    },
  ],
  matches: [
    { vendorId: "ga4", shortName: "GA4", name: "Google Analytics 4", countryCode: "US", isCrossBorder: true, evidence: ["Script/Domain nhúng trong HTML"] },
    { vendorId: "hubspot", shortName: "HubSpot", name: "HubSpot CRM", countryCode: "US", isCrossBorder: true, evidence: ["Script/Domain nhúng trong HTML"] },
    { vendorId: "vnpay", shortName: "VNPAY", name: "VNPAY Gateway", countryCode: "VN", isCrossBorder: false, evidence: ["Script/Domain nhúng trong HTML"] },
  ],
};

async function mockScan(page: Page, body: unknown, status = 200, delayMs = 0) {
  await page.route("**/api/scan-url", async (route: Route) => {
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
}

async function openWebScan(page: Page) {
  await openApp(page);
  await gotoModule(page, "Quét website");
  await expect(H1(page, "Quét website")).toBeVisible();
}

const urlInput = (page: Page) => page.getByPlaceholder(/Nhập website cần kiểm tra/);
const scanBtn = (page: Page) => page.getByRole("button", { name: /Quét tuân thủ|Đang quét/ });

/** Score text shown on the overview gauge ("NN" + "trên 100"). */
async function overviewScore(page: Page): Promise<number> {
  const txt = await page.getByText("trên 100", { exact: true }).locator("..").innerText();
  return Number(txt.match(/\d+/)![0]);
}

/* ================================================================== */
/* OVERVIEW                                                            */
/* ================================================================== */
test.describe("Tổng quan (Overview dashboard)", () => {
  test("hiển thị KPI chính, điểm và luồng xuyên biên giới khớp với preset mặc định", async ({ page, issues }) => {
    await openApp(page);
    await expect(page.getByText("Trung tâm điều hành")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /Hồ sơ đã sẵn sàng nộp|Đủ 4 biểu mẫu, còn rủi ro cần xử lý|Hồ sơ chưa đủ điều kiện nộp/
    );
    // Default preset (SaaS/AI) has 7 vendors, all cross-border
    await expect(page.getByText("7 luồng", { exact: true })).toBeVisible();
    await expect(page.getByText("Bắt buộc lập TIA")).toBeVisible();
    await expect(page.getByRole("button", { name: /Hạ tầng & nhà cung cấp.*7 dịch vụ/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Tech stack đã khai báo.*7 dịch vụ · 7 luồng quốc tế/ })).toBeVisible();
    // Seeded consent ledger (2 SHA-256 records) + 1 open DSAR
    await expect(page.getByRole("button", { name: /Đồng ý đã niêm phong.*2 biên nhận SHA-256/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Yêu cầu dữ liệu.*1 đang mở, cần xử lý/ })).toBeVisible();
    const score = await overviewScore(page);
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(issues.consoleErrors).toEqual([]);
  });

  test("điểm Tổng quan đồng bộ với badge điểm ở module DPIA", async ({ page }) => {
    await openApp(page);
    const score = await overviewScore(page);
    await gotoModule(page, "Hồ sơ DPIA . TIA");
    await expect(page.getByText(`${score}/100 điểm`).first()).toBeVisible();
  });

  test("hạn nộp A05 tính theo ngày hiện tại (60 ngày kể từ ngày bắt đầu xử lý)", async ({ page }) => {
    await openApp(page);
    // Default preset processingStartDate = 2026-10-25 → deadline 2026-12-24
    await expect(page.getByText("Bắt đầu xử lý 25/10/2026")).toBeVisible();
    await expect(page.getByText(/· 24\/12\/2026/)).toBeVisible();
    const deadline = new Date("2026-12-24T00:00:00+07:00").getTime();
    const now = await page.evaluate(() => Date.now());
    const expectedRemaining = Math.ceil((deadline - now) / 86_400_000);
    const label =
      expectedRemaining < 0 ? `Quá hạn ${Math.abs(expectedRemaining)} ngày` : `Còn ${expectedRemaining} ngày`;
    await expect(page.locator("aside").getByText(label, { exact: false }).first()).toBeVisible();
  });

  test("thẻ 'Mở nhanh phân hệ' điều hướng đúng module", async ({ page }) => {
    await openApp(page);
    const cards: { stage: RegExp; title: string }[] = [
      { stage: /Bước 1 · Phát hiện.*Quét website/, title: "Quét website" },
      { stage: /Bước 2 · Hồ sơ pháp lý/, title: "Hồ sơ DPIA & TIA" },
      { stage: /Bước 3 · Đối tác/, title: "Hợp đồng & phụ lục DPA" },
      { stage: /Sổ cái đồng ý.*Xem sổ cái/, title: "Sổ cái đồng ý" },
      { stage: /Theo dõi yêu cầu truy cập.*Mở bàn xử lý/, title: "Yêu cầu dữ liệu (DSAR)" },
      { stage: /PII Shield cho AI.*Kiểm tra/, title: "PII Shield cho AI" },
    ];
    for (const c of cards) {
      await gotoModule(page, "Tổng quan");
      await page.getByRole("button", { name: c.stage }).click();
      await expect(H1(page, c.title)).toBeVisible();
    }
  });

  test("các cột điểm (pillar) mở đúng bước trong DPIA", async ({ page }) => {
    await openApp(page);
    const pillars: { name: RegExp; heading: string }[] = [
      { name: /^Thông tin doanh nghiệp/, heading: "Thông tin doanh nghiệp" },
      { name: /^Dữ liệu cá nhân xử lý/, heading: "Loại dữ liệu cá nhân" },
      { name: /^Hạ tầng & nhà cung cấp/, heading: "Tech Stack & Hạ tầng" },
      { name: /^DPO & biện pháp bảo vệ/, heading: "Nhân sự DPO & Bảo mật" },
    ];
    for (const p of pillars) {
      await gotoModule(page, "Tổng quan");
      await page.getByRole("button", { name: p.name }).click();
      await expect(H1(page, "Hồ sơ DPIA & TIA")).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: p.heading })).toBeVisible();
    }
  });

  test("nút hành động chính: Hoàn tất hồ sơ / Gửi luật sư / Thuê luật sư", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: /Xem lại hồ sơ A05|Xử lý rủi ro còn lại|Hoàn tất hồ sơ \(\d+ mục\)/ }).click();
    await expect(H1(page, "Hồ sơ DPIA & TIA")).toBeVisible();

    await gotoModule(page, "Tổng quan");
    await page.locator("main").getByRole("button", { name: "Gửi luật sư" }).click();
    await expect(H1(page, "Luật sư & vDPO")).toBeVisible();

    await gotoModule(page, "Tổng quan");
    await page.getByRole("button", { name: "Thuê luật sư thẩm định" }).click();
    await expect(H1(page, "Luật sư & vDPO")).toBeVisible();
  });

  test("Xuất .DOCX từ Tổng quan tải file hồ sơ A05", async ({ page }) => {
    await openApp(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("main").getByRole("button", { name: "Xuất .DOCX" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^DataShield_VN_A05_.*\.docx$/);
    const path = await download.path();
    const fs = await import("fs");
    const buf = fs.readFileSync(path!);
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 2).toString()).toBe("PK"); // OOXML zip
    await expect(page.getByText("Đã xuất trọn bộ 4 biểu mẫu A05 (.DOCX)")).toBeVisible();
  });

  test("Xuất .DOCX khi bật Paywall → mở modal thanh toán, không tải file", async ({ page }) => {
    await openApp(page);
    await page.locator("aside").getByRole("switch", { name: "Bật chế độ Paywall" }).click();
    let downloaded = false;
    page.on("download", () => (downloaded = true));
    await page.locator("main").getByRole("button", { name: "Xuất .DOCX" }).click();
    await expect(page.getByText("Thanh toán VietQR · Kích hoạt Hồ sơ A05 Tức thì")).toBeVisible();
    await page.waitForTimeout(500);
    expect(downloaded).toBe(false);
  });

  test("tiến trình 5 bước: bấm từng bước mở đúng module", async ({ page }) => {
    await openApp(page);
    await expect(page.getByRole("heading", { name: "5 bước từ phát hiện đến nộp hồ sơ" })).toBeVisible();
    const steps: { name: RegExp; title: string }[] = [
      { name: /^\d?\s*Phát hiện/, title: "Quét website" },
      { name: /Soạn hồ sơ/, title: "Hồ sơ DPIA & TIA" },
      { name: /Đối tác & DPA/, title: "Hợp đồng & phụ lục DPA" },
      { name: /Vận hành.*biên nhận/, title: "Sổ cái đồng ý" },
      { name: /Nộp hồ sơ A05/, title: "Hồ sơ DPIA & TIA" },
    ];
    for (const s of steps) {
      await gotoModule(page, "Tổng quan");
      await page.getByRole("button", { name: s.name }).click();
      await expect(H1(page, s.title)).toBeVisible();
    }
  });

  test("thẻ 'Bằng chứng đã có' điều hướng tới module tương ứng", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: /Đồng ý đã niêm phong/ }).click();
    await expect(H1(page, "Sổ cái đồng ý")).toBeVisible();
    await gotoModule(page, "Tổng quan");
    await page.getByRole("button", { name: /Yêu cầu dữ liệu.*đang mở/ }).click();
    await expect(H1(page, "Yêu cầu dữ liệu (DSAR)")).toBeVisible();
    await gotoModule(page, "Tổng quan");
    await page.getByRole("button", { name: /Tech stack đã khai báo/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Tech Stack & Hạ tầng" })).toBeVisible();
  });

  test("hồ sơ thiếu hạ tầng → mục ưu tiên 'Khai báo hạ tầng' mở bước vendors", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
    });
    // Seed a draft with no vendors via the app's own export format
    await page.reload();
    await expect(page.getByText("Đã lưu tự động").first()).toBeVisible();
    await page.evaluate(() => {
      const key = "data_shield_vn_draft_v1";
      const draft = JSON.parse(localStorage.getItem(key)!);
      draft.selectedVendorIds = [];
      localStorage.setItem(key, JSON.stringify(draft));
    });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hồ sơ chưa đủ điều kiện nộp");
    await expect(page.getByText("0 luồng", { exact: true })).toBeVisible();
    const item = page.getByRole("button", { name: /Chưa khai báo hạ tầng lưu trữ.*Khai báo hạ tầng/ });
    await expect(item).toBeVisible();
    await item.click();
    await expect(page.getByRole("heading", { level: 2, name: "Tech Stack & Hạ tầng" })).toBeVisible();
  });

  test("đổi preset Healthtech → KPI dữ liệu nhạy cảm cập nhật", async ({ page }) => {
    await openApp(page);
    await expect(page.getByText("Dữ liệu nhạy cảm", { exact: true })).toBeVisible();
    await page.locator("aside select").selectOption("clinic-healthtech");
    await expect(page.getByText("Cần bảo vệ tăng cường")).toBeVisible();
    await expect(page.getByRole("button", { name: /Hạ tầng & nhà cung cấp.*5 dịch vụ/ })).toBeVisible();
  });
});

/* ================================================================== */
/* WEB SCAN — UI                                                       */
/* ================================================================== */
test.describe("Quét website (WebScan module)", () => {
  test("mặc định hiển thị báo cáo mẫu TMĐT; nút quét bị vô hiệu khi trống", async ({ page, issues }) => {
    await openWebScan(page);
    await expect(page.getByText("shopdemo-vn.example.com")).toBeVisible();
    await expect(page.getByText("44/100 điểm")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dịch vụ & Tracker phát hiện (5)" })).toBeVisible();
    await expect(page.getByText("4 phát hiện")).toBeVisible();
    await expect(scanBtn(page)).toBeDisabled();
    await urlInput(page).fill("   ");
    await expect(scanBtn(page)).toBeDisabled();
    // Default preset already has cloudflare → 4 new
    await expect(page.getByRole("button", { name: "Đồng bộ 5 dịch vụ sang DPIA (+4 mới)" })).toBeVisible();
    expect(issues.consoleErrors).toEqual([]);
  });

  test("quét (mock API) hiển thị kết quả, telemetry, phát hiện và trạng thái loading", async ({ page }) => {
    await openWebScan(page);
    let sentBody: any = null;
    await page.route("**/api/scan-url", async (route) => {
      sentBody = route.request().postDataJSON();
      await new Promise((r) => setTimeout(r, 600));
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(MOCK_SCAN) });
    });
    await urlInput(page).fill("  mock-shop.vn  ");
    await scanBtn(page).click();
    await expect(page.getByRole("button", { name: "Đang quét..." })).toBeDisabled();
    await expect(page.getByText("mock-shop.vn", { exact: true })).toBeVisible();
    expect(sentBody).toEqual({ url: "mock-shop.vn" });
    await expect(page.getByText("61/100 điểm")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dịch vụ & Tracker phát hiện (3)" })).toBeVisible();
    await expect(page.getByText("Google Analytics 4")).toBeVisible();
    await expect(page.getByText("HubSpot CRM")).toBeVisible();
    await expect(page.getByText("2 TIA")).toBeVisible();
    await expect(page.getByText("2 phát hiện")).toBeVisible();
    await expect(page.getByText(/Phát hiện 2 dịch vụ chuyển dữ liệu xuyên biên giới/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Đồng bộ 3 dịch vụ sang DPIA (+3 mới)" })).toBeEnabled();
    await expect(scanBtn(page)).toHaveText(/Quét tuân thủ/);
  });

  test("API lỗi → hiển thị thông báo; 'Xem báo cáo mẫu TMĐT' xoá lỗi & khôi phục báo cáo mẫu", async ({ page }) => {
    await openWebScan(page);
    await mockScan(page, MOCK_SCAN);
    await urlInput(page).fill("mock-shop.vn");
    await scanBtn(page).click();
    await expect(page.getByText("61/100 điểm")).toBeVisible();

    await page.unroute("**/api/scan-url");
    await mockScan(page, { error: "Không hỗ trợ quét địa chỉ nội bộ hoặc localhost." }, 400);
    await scanBtn(page).click();
    await expect(page.getByText("Không hỗ trợ quét địa chỉ nội bộ hoặc localhost.")).toBeVisible();
    // previous result kept
    await expect(page.getByText("61/100 điểm")).toBeVisible();

    await page.getByRole("button", { name: "Xem báo cáo mẫu TMĐT" }).click();
    await expect(page.getByText("Không hỗ trợ quét địa chỉ nội bộ hoặc localhost.")).toHaveCount(0);
    await expect(page.getByText("44/100 điểm")).toBeVisible();
  });

  test("lỗi mạng (request abort) → 'Lỗi kết nối máy chủ quét.'", async ({ page }) => {
    await openWebScan(page);
    await page.route("**/api/scan-url", (r) => r.abort("failed"));
    await urlInput(page).fill("example.com");
    await scanBtn(page).click();
    await expect(page.getByText("Lỗi kết nối máy chủ quét.")).toBeVisible();
    await expect(scanBtn(page)).toBeEnabled();
  });

  test("kết quả không có tracker → nút đồng bộ bị vô hiệu, không có lỗ hổng", async ({ page }) => {
    await openWebScan(page);
    await mockScan(page, { ...MOCK_SCAN, scannedUrl: "https://clean.vn/", score: 100, findings: [], matches: [], telemetry: { ...MOCK_SCAN.telemetry, crossBorderCount: 0 } });
    await urlInput(page).fill("clean.vn");
    await scanBtn(page).click();
    await expect(page.getByText("clean.vn", { exact: true })).toBeVisible();
    await expect(page.getByText("Không phát hiện script theo dõi bên thứ ba công khai trên trang này.")).toBeVisible();
    await expect(page.getByText("Không phát hiện lỗ hổng công khai nghiêm trọng trên trang đã quét.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Đồng bộ 0 dịch vụ sang DPIA/ })).toBeDisabled();
  });

  test("đồng bộ báo cáo mẫu sang DPIA → toast, chuyển bước vendors, Tổng quan cập nhật", async ({ page }) => {
    await openWebScan(page);
    await page.getByRole("button", { name: /Đồng bộ 5 dịch vụ sang DPIA/ }).click();
    await expect(page.getByText("Đã đồng bộ 5 dịch vụ từ shopdemo-vn.example.com sang Hồ sơ DPIA")).toBeVisible();
    await expect(H1(page, "Hồ sơ DPIA & TIA")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Tech Stack & Hạ tầng" })).toBeVisible();
    await expect(page.locator("aside").getByRole("button", { name: /Hồ sơ DPIA/ }).first()).toHaveAttribute("aria-current", "page");

    // 7 existing + 4 new (cloudflare de-duplicated) = 11; zalo-zns domestic → 10 cross-border
    await gotoModule(page, "Tổng quan");
    await expect(page.getByRole("button", { name: /Tech stack đã khai báo.*11 dịch vụ · 10 luồng quốc tế/ })).toBeVisible();
    await expect(page.getByText("10 luồng", { exact: true })).toBeVisible();

    // Re-visit WebScan: nothing new any more
    await gotoModule(page, "Quét website");
    await expect(page.getByRole("button", { name: "Đồng bộ 5 dịch vụ sang DPIA" })).toBeVisible();

    // Persisted to draft (device-ip data category added too)
    const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("data_shield_vn_draft_v1")!));
    expect(draft.selectedVendorIds).toEqual(expect.arrayContaining(["meta-pixel", "ga4", "tiktok-shop", "zalo-zns", "cloudflare"]));
    expect(new Set(draft.selectedVendorIds).size).toBe(draft.selectedVendorIds.length);
    expect(draft.selectedDataCategoryIds).toContain("device-ip");
  });

  test("đồng bộ kết quả quét (mock) dùng đúng tên miền đã quét trong toast", async ({ page }) => {
    await openWebScan(page);
    await mockScan(page, MOCK_SCAN);
    await urlInput(page).fill("https://mock-shop.vn");
    await scanBtn(page).click();
    await page.getByRole("button", { name: /Đồng bộ 3 dịch vụ sang DPIA/ }).click();
    await expect(page.getByText("Đã đồng bộ 3 dịch vụ từ mock-shop.vn sang Hồ sơ DPIA")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Tech Stack & Hạ tầng" })).toBeVisible();
  });

  test("nút khắc phục trong từng phát hiện điều hướng sang Sổ cái đồng ý / Hồ sơ DPIA", async ({ page }) => {
    await openWebScan(page);
    await page.getByRole("button", { name: /Khắc phục bằng .*→/ }).first().click();
    await expect(H1(page, "Sổ cái đồng ý")).toBeVisible();
    await gotoModule(page, "Quét website");
    await page.getByRole("button", { name: "Xử lý trong Hồ sơ DPIA →" }).first().click();
    await expect(H1(page, "Hồ sơ DPIA & TIA")).toBeVisible();
  });

  test("không còn tên thương hiệu/phân hệ cũ trong module Quét website", async ({ page }) => {
    await openWebScan(page);
    const main = page.locator("main");
    // Old product name from pre-merge project
    await expect(main.getByText(/WebScan 330/)).toHaveCount(0);
    // Module is called "Sổ cái đồng ý" in the sidebar; "Consent Vault" is the stale name
    await expect(main.getByText(/Consent Vault/)).toHaveCount(0);
  });

  test("thông báo lỗi quét không gợi ý tính năng không tồn tại trong module", async ({ page }) => {
    await openWebScan(page);
    // Real API: .invalid TLD never resolves → 502 from server
    await urlInput(page).fill("khong-ton-tai-datashield.invalid");
    await scanBtn(page).click();
    const err = page.getByText(/Không thể truy cập website này|phản hồi quá lâu/);
    await expect(err).toBeVisible({ timeout: 15_000 });
    const msg = (await err.innerText()) ?? "";
    if (/Quét mẫu/.test(msg)) {
      await expect(page.getByRole("button", { name: /Quét mẫu/ }), "error suggests 'Quét mẫu' button that doesn't exist").toBeVisible({ timeout: 1000 });
    }
    if (/package\.json/.test(msg)) {
      await expect(page.locator("main").getByText(/package\.json/).and(page.locator("button, label")), "error suggests package.json upload that doesn't exist in WebScan").toHaveCount(1, { timeout: 1000 });
    }
  });

  test("quét thật qua UI: localhost bị chặn (SSRF)", async ({ page }) => {
    await openWebScan(page);
    await urlInput(page).fill("http://localhost:3300");
    await scanBtn(page).click();
    await expect(page.getByText("Không hỗ trợ quét địa chỉ nội bộ hoặc localhost.")).toBeVisible();
  });

  test("quét thật qua UI: website công khai (example.com) trả kết quả hoặc lỗi thân thiện", async ({ page }) => {
    test.setTimeout(30_000);
    await openWebScan(page);
    await urlInput(page).fill("example.com");
    await scanBtn(page).click();
    await expect(scanBtn(page)).toHaveText(/Quét tuân thủ/, { timeout: 15_000 });
    const ok = page.getByText("example.com", { exact: true });
    const err = page.getByText(/Không thể truy cập website này|phản hồi quá lâu/);
    await expect(ok.or(err)).toBeVisible();
    if (await ok.isVisible()) {
      await expect(page.getByText(/\d+\/100 điểm/).first()).toBeVisible();
      await expect(page.getByText("44/100 điểm")).toHaveCount(0);
    }
  });
});

/* ================================================================== */
/* TechStackScannerModal (reachable from DPIA → vendors)               */
/* ================================================================== */
test.describe("Modal Quét tự động Tech Stack", () => {
  async function openModal(page: Page) {
    await openApp(page);
    await page.getByRole("button", { name: /^Hạ tầng & nhà cung cấp/ }).click();
    await page.getByRole("button", { name: "Quét tự động" }).click();
    const dlg = page.getByRole("dialog", { name: "Quét tự động Tech Stack" });
    await expect(dlg).toBeVisible();
    return dlg;
  }

  test("modal truy cập được; 'Dùng thử mẫu' nhận diện 7 dịch vụ và áp dụng vào hồ sơ", async ({ page }) => {
    const dlg = await openModal(page);
    await dlg.getByRole("button", { name: "package.json / .env / HTML" }).click();
    await dlg.getByRole("button", { name: "Dùng thử mẫu" }).click();
    await expect(dlg.getByText("Kết quả nhận diện (7 dịch vụ)")).toBeVisible();
    // 5 of the 7 are already in the default preset → resend + upstash new
    await expect(dlg.getByText("2 dịch vụ mới")).toBeVisible();
    await dlg.getByRole("button", { name: "Áp dụng 7 dịch vụ" }).click();
    await expect(dlg).toBeHidden();
    await expect(page.getByText(/Đã đồng bộ \d+ dịch vụ từ bộ quét tự động/)).toBeVisible();
    await gotoModule(page, "Tổng quan");
    await expect(page.getByRole("button", { name: /Tech stack đã khai báo.*9 dịch vụ/ })).toBeVisible();
  });

  test("toast của modal báo đúng số dịch vụ mới được thêm", async ({ page }) => {
    const dlg = await openModal(page);
    await dlg.getByRole("button", { name: "package.json / .env / HTML" }).click();
    await dlg.getByRole("button", { name: "Dùng thử mẫu" }).click();
    await dlg.getByRole("button", { name: "Áp dụng 7 dịch vụ" }).click();
    // Only 2 services were actually added (5 already existed)
    await expect(page.getByText("Đã đồng bộ 2 dịch vụ từ bộ quét tự động")).toBeVisible();
  });

  test("modal: quét URL (mock) liệt kê dịch vụ; 'Mở phân hệ Quét Web' chuyển module", async ({ page }) => {
    await mockScan(page, MOCK_SCAN);
    const dlg = await openModal(page);
    await dlg.getByPlaceholder("VD: https://congty.vn").fill("mock-shop.vn");
    await dlg.getByRole("button", { name: "Quét ngay" }).click();
    await expect(dlg.getByText("Kết quả nhận diện (3 dịch vụ)")).toBeVisible();
    await expect(dlg.getByText("HubSpot CRM")).toBeVisible();
    // uncheck one, apply 2
    await dlg.getByRole("button", { name: /VNPAY Gateway/ }).click();
    await expect(dlg.getByRole("button", { name: "Áp dụng 2 dịch vụ" })).toBeVisible();

    await dlg.getByRole("button", { name: "Quét Website (URL)" }).click();
    await dlg.getByRole("button", { name: /Mở phân hệ Quét Web/ }).click();
    await expect(dlg).toBeHidden();
    await expect(H1(page, "Quét website")).toBeVisible();
  });
});

/* ================================================================== */
/* /api/scan-url — validation & SSRF protection                        */
/* ================================================================== */
test.describe("API /api/scan-url", () => {
  test("validation: URL trống / không hợp lệ → 400", async ({ request }) => {
    let r = await request.post("/api/scan-url", { data: { url: "" } });
    expect(r.status()).toBe(400);
    expect((await r.json()).error).toBe("Vui lòng nhập địa chỉ website.");
    r = await request.post("/api/scan-url", { data: {} });
    expect(r.status()).toBe(400);
    r = await request.post("/api/scan-url", { data: { url: "http://exa mple.com" } });
    expect(r.status()).toBe(400);
    expect((await r.json()).error).toBe("URL không hợp lệ.");
  });

  const BLOCKED = [
    "localhost",
    "http://localhost:3300/",
    "http://127.0.0.1:3300",
    "http://127.1:3300",
    "http://2130706433:3300",
    "http://0x7f000001:3300",
    "http://0.0.0.0:3300",
    "http://10.0.0.5",
    "http://172.16.0.1",
    "http://192.168.1.1",
    "http://100.64.0.1",
    "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://printer.local",
    "http://[::1]:3300",
    "http://[::ffff:127.0.0.1]:3300",
  ];
  for (const u of BLOCKED) {
    test(`SSRF chặn: ${u}`, async ({ request }) => {
      const r = await request.post("/api/scan-url", { data: { url: u } });
      expect(r.status()).toBe(400);
      expect((await r.json()).error).toMatch(/nội bộ hoặc localhost/);
    });
  }

  test("SSRF bypass: FQDN có dấu chấm cuối 'localhost.' phải bị chặn", async ({ request }) => {
    const r = await request.post("/api/scan-url", { data: { url: "http://localhost.:3300/" } });
    const body = await r.json();
    expect(r.status(), `server fetched itself: ${JSON.stringify(body).slice(0, 200)}`).toBe(400);
  });

  test("giao thức không phải HTTP/HTTPS (ftp://, file://) → 400 thông báo giao thức", async ({ request }) => {
    for (const u of ["ftp://example.com/file.txt", "file:///etc/passwd"]) {
      const r = await request.post("/api/scan-url", { data: { url: u } });
      const body = await r.json();
      expect(r.status(), `${u} → ${JSON.stringify(body)}`).toBe(400);
      expect(body.error).toBe("Chỉ hỗ trợ giao thức HTTP/HTTPS.");
    }
  });

  test("body không phải JSON → 400 (lỗi client), không phải 502", async ({ request }) => {
    const r = await request.post("/api/scan-url", {
      headers: { "Content-Type": "application/json" },
      data: Buffer.from("not-json{"),
    });
    expect(r.status()).toBe(400);
  });

  test("host không phân giải được → 502 với thông báo thân thiện", async ({ request }) => {
    const r = await request.post("/api/scan-url", { data: { url: "khong-ton-tai-datashield.invalid" } });
    expect(r.status()).toBe(502);
    expect((await r.json()).error).toMatch(/Không thể truy cập website này|phản hồi quá lâu/);
  });
});
