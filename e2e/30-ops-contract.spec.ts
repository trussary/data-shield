import { createHash } from "node:crypto";
import type { Page } from "@playwright/test";
import { test, expect, openApp, gotoModule } from "./fixtures";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const NAV = {
  dpia: "Hồ sơ DPIA . TIA",
  contract: "Hợp đồng . DPA",
  consent: "Sổ cái đồng ý",
  dsar: "Yêu cầu dữ liệu",
  pii: "PII Shield cho AI",
};

const GENESIS = "0".repeat(64);
const POLICY_VERSION = "v2026.1-ND356";
const PURPOSE_IDS: Record<string, string> = {
  "Vận hành thiết yếu": "essential",
  "Phân tích hiệu năng (GA4/Sentry)": "analytics",
  "Quảng cáo & Đo lường (Meta/TikTok)": "ads",
  "Xử lý trợ lý AI (OpenAI/Claude/Gemini)": "ai",
};

function sidebarItem(page: Page, label: string) {
  return page.locator("aside").getByRole("button", { name: new RegExp(label) }).first();
}

/** Numeric badge (chip) rendered inside a sidebar nav item, or null if none. */
async function sidebarBadge(page: Page, label: string): Promise<string | null> {
  const chip = sidebarItem(page, label).locator("span.ds-num");
  if ((await chip.count()) === 0) return null;
  return (await chip.first().textContent())?.trim() ?? null;
}

function toast(page: Page, text: string | RegExp) {
  return page.getByRole("status").filter({ hasText: text });
}

function headerChips(page: Page) {
  return page.locator("main > section").first();
}

type DomRecord = {
  id: string;
  subjectRef: string;
  action: string;
  timestamp: string;
  purposes: { label: string; granted: boolean }[];
  hash: string;
};

/** Read the ledger from the DOM in chronological order (UI renders newest first). */
async function readLedger(page: Page): Promise<DomRecord[]> {
  const recs = await page.evaluate(() => {
    const hashSpans = Array.from(document.querySelectorAll("span")).filter((s) =>
      (s.textContent ?? "").startsWith("SHA-256: ")
    );
    return hashSpans.map((hs) => {
      const card = hs.parentElement!.parentElement!;
      const header = card.children[0];
      const left = header.children[0];
      const right = header.children[1];
      const purposeWrap = card.children[1];
      const rightSpans = Array.from(right.children);
      return {
        id: (left.children[0].textContent ?? "").trim(),
        subjectRef: (left.children[1].textContent ?? "").trim(),
        action: (rightSpans[0].textContent ?? "").trim(),
        timestamp: (rightSpans[rightSpans.length - 1].textContent ?? "").trim(),
        purposes: Array.from(purposeWrap.children).map((p) => ({
          label: (p.textContent ?? "").trim(),
          granted: !p.className.includes("line-through"),
        })),
        hash: (hs.textContent ?? "").replace("SHA-256: ", "").trim(),
      };
    });
  });
  return recs.reverse();
}

function recomputeChain(records: DomRecord[]) {
  let prev = GENESIS;
  return records.map((r) => {
    const canonical = JSON.stringify({
      id: r.id,
      timestamp: r.timestamp,
      subjectRef: r.subjectRef,
      action: r.action,
      purposes: r.purposes.map((p) => ({ id: PURPOSE_IDS[p.label], label: p.label, granted: p.granted })),
      policyVersion: POLICY_VERSION,
      previousHash: prev,
    });
    const expected = createHash("sha256").update(canonical, "utf8").digest("hex");
    prev = r.hash;
    return { id: r.id, expected, actual: r.hash };
  });
}

/** Go to DPIA and assert the given measure is present both in the DPO step checklist and in Mẫu 02 preview. */
async function expectMeasureInDpia(page: Page, measure: string) {
  await gotoModule(page, NAV.dpia);
  await page.getByRole("navigation", { name: "Các bước khai báo hồ sơ" }).getByRole("button", { name: /DPO/ }).click();
  await expect(page.locator("section[aria-labelledby='sec-dpo-title']").getByText(measure, { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /Mẫu 02 · DPIA/ }).click();
  await expect(page.locator("ol li").filter({ hasText: measure }).first()).toBeAttached();
}

async function measureCount(page: Page): Promise<number> {
  await gotoModule(page, NAV.dpia);
  await page.getByRole("navigation", { name: "Các bước khai báo hồ sơ" }).getByRole("button", { name: /DPO/ }).click();
  const txt = await page.getByText(/Biện pháp bảo mật \(\d+\)/).first().textContent();
  return Number(txt!.match(/\((\d+)\)/)![1]);
}

/* ================================================================== */
/* Hợp đồng & DPA                                                      */
/* ================================================================== */

test.describe("Hợp đồng & DPA", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await gotoModule(page, NAV.contract);
  });

  test("DPA mẫu nhiều bẫy: 5 rủi ro, điểm an toàn 15/100", async ({ page, issues }) => {
    await expect(page.getByText("Độ an toàn DPA: 15/100")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kết quả rà soát điều khoản (5 rủi ro pháp lý)" })).toBeVisible();
    await expect(page.getByText("5 điểm cần đàm phán lại")).toBeVisible();
    await expect(page.getByText("Bẫy thời hạn báo sự cố chậm (Vượt trần 72 giờ A05)")).toBeVisible();
    await expect(page.getByText("Bẫy cho phép đối tác dùng dữ liệu khách hàng để huấn luyện AI")).toBeVisible();
    await expect(page.getByText("Bẫy miễn trừ trách nhiệm bồi thường khi lộ lọt dữ liệu")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sao chép" })).toHaveCount(5);
    expect(issues.consoleErrors).toEqual([]);
  });

  test("header chip & badge sidebar đồng bộ số đối tác cần DPA, có link DPA chính thức", async ({ page }) => {
    const badge = await sidebarBadge(page, NAV.contract);
    expect(badge).not.toBeNull();
    await expect(headerChips(page).getByText(`${badge} đối tác cần DPA`)).toBeVisible();
    const linksHeader = page.getByText(/Trang DPA chính thức của Tech Stack đang chọn \(\d+\)/);
    await expect(linksHeader).toBeVisible();
    const links = page.locator("a[target='_blank']").filter({ hasText: / DPA$/ });
    expect(await links.count()).toBeGreaterThan(0);
    for (const href of await links.evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href))) {
      expect(href).toMatch(/^https:\/\//);
    }
  });

  test("hợp đồng an toàn → 100/100 'An toàn ký kết'; nút DPA mẫu khôi phục văn bản", async ({ page }) => {
    const ta = page.locator("textarea");
    await ta.fill(
      "Bên B thông báo sự cố cho Bên A trong vòng 24 giờ. Bên B không sử dụng dữ liệu để huấn luyện mô hình. " +
        "Khi chấm dứt, Bên B xóa toàn bộ dữ liệu. Mọi sub-processor phải được Bên A đồng ý bằng văn bản."
    );
    await expect(page.getByText("Độ an toàn DPA: 100/100")).toBeVisible();
    await expect(page.getByText("An toàn ký kết")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sao chép" })).toHaveCount(0);

    await page.getByRole("button", { name: "DPA mẫu nhiều bẫy" }).click();
    await expect(ta).toHaveValue(/PHỤ LỤC XỬ LÝ DỮ LIỆU \(DPA\)/);
    await expect(page.getByText("Độ an toàn DPA: 15/100")).toBeVisible();
  });

  test("áp dụng toàn bộ câu chữ gợi ý công bằng → hợp đồng phải an toàn", async ({ page }) => {
    const suggestions = await page.locator("p.italic").allTextContents();
    expect(suggestions.length).toBe(5);
    await page.locator("textarea").fill(suggestions.join("\n"));
    // Suggested fair clauses written by the tool itself must not be flagged as traps.
    await expect(page.getByText("An toàn ký kết")).toBeVisible();
    await expect(page.getByText("Độ an toàn DPA: 100/100")).toBeVisible();
  });

  test("chỉ nhắc 'rò rỉ dữ liệu' (không có cam kết thông báo) vẫn phải báo thiếu điều khoản báo sự cố", async ({ page }) => {
    await page
      .locator("textarea")
      .fill("Điều 4. Bên B không chịu trách nhiệm đối với thiệt hại do rò rỉ dữ liệu. Bên B xóa toàn bộ dữ liệu khi chấm dứt.");
    await expect(page.getByText("Bẫy miễn trừ trách nhiệm bồi thường khi lộ lọt dữ liệu")).toBeVisible();
    await expect(page.getByText("Thiếu điều khoản thông báo rò rỉ dữ liệu trong 24–48 giờ")).toBeVisible();
    await expect(page.getByText("Đã có cam kết thông báo sự cố kịp thời")).toHaveCount(0);
  });

  test("sao chép điều khoản → clipboard + toast", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const first = (await page.locator("p.italic").first().textContent())!;
    await page.getByRole("button", { name: "Sao chép" }).first().click();
    await expect(toast(page, "Đã sao chép điều khoản sửa đổi công bằng")).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBe(first);
  });

  test("Ghi nhận vào DPIA → toast + biện pháp xuất hiện trong DPIA (không trùng lặp)", async ({ page }) => {
    const measure =
      "Đã rà soát và ký Phụ lục Xử lý Dữ liệu (DPA/SCC) có điều khoản thông báo sự cố 24h, cấm huấn luyện AI và nghĩa vụ xóa dữ liệu khi chấm dứt hợp đồng.";
    const before = await measureCount(page);
    await gotoModule(page, NAV.contract);
    await page.getByRole("button", { name: "Ghi nhận vào DPIA" }).click();
    await expect(toast(page, "Đã đồng bộ biện pháp bảo vệ vào Mẫu 02 DPIA")).toBeVisible();
    await page.getByRole("button", { name: "Ghi nhận vào DPIA" }).click(); // second click must not duplicate
    await expectMeasureInDpia(page, measure);
    expect(await measureCount(page)).toBe(before + 1);
  });

  test("không còn tên thương hiệu cũ (HopDongShield) trong phân hệ", async ({ page }) => {
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("HopDongShield");
  });
});

/* ================================================================== */
/* Sổ cái đồng ý (Consent ledger)                                       */
/* ================================================================== */

test.describe("Sổ cái đồng ý", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await gotoModule(page, NAV.consent);
    await expect(page.getByRole("heading", { name: "Sổ cái Bằng chứng Đồng ý SHA-256 (2)" })).toBeVisible();
  });

  test("2 biên nhận seed: chip header, badge sidebar, kiểm chứng chuỗi hợp lệ, hash tính lại khớp", async ({ page, issues }) => {
    await expect(headerChips(page).getByText("2 biên nhận đã niêm phong")).toBeVisible();
    expect(await sidebarBadge(page, NAV.consent)).toBe("2");
    await page.getByRole("button", { name: "Kiểm chứng chuỗi SHA-256" }).click();
    await expect(page.getByText("Chuỗi băm SHA-256 toàn vẹn 100% (2 bản ghi chưa bị sửa đổi).")).toBeVisible();
    const recs = await readLedger(page);
    expect(recs.map((r) => r.subjectRef)).toEqual(["minh.nguyen@khachhang.vn", "lan.tran@doanhnghiep.vn"]);
    for (const c of recomputeChain(recs)) expect(c.actual, c.id).toBe(c.expected);
    expect(issues.consoleErrors).toEqual([]);
  });

  test("mã biên nhận (ID) phải duy nhất trong sổ cái", async ({ page, issues }) => {
    await page.getByRole("button", { name: "Đồng ý tất cả" }).click();
    await expect(page.getByRole("heading", { name: /SHA-256 \(3\)/ })).toBeVisible();
    const ids = (await readLedger(page)).map((r) => r.id);
    expect(new Set(ids).size, `IDs: ${ids.join(", ")}`).toBe(ids.length);
    expect(issues.consoleErrors.filter((e) => /same key/i.test(e))).toEqual([]);
  });

  test("Đồng ý tất cả → biên nhận mới nối chuỗi, toast, badge/chip = 3, hash khớp node crypto", async ({ page }) => {
    await page.locator("#cv-subject").fill("qa.tester@datashield.vn");
    await page.getByRole("button", { name: "Đồng ý tất cả" }).click();
    await expect(toast(page, /Đã ghi nhận biên nhận CVR-\d{4}-[0-9A-Z]{5} \(SHA-256\)/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sổ cái Bằng chứng Đồng ý SHA-256 (3)" })).toBeVisible();
    await expect(headerChips(page).getByText("3 biên nhận đã niêm phong")).toBeVisible();
    expect(await sidebarBadge(page, NAV.consent)).toBe("3");

    const recs = await readLedger(page);
    const last = recs[recs.length - 1];
    expect(last.subjectRef).toBe("qa.tester@datashield.vn");
    expect(last.action).toBe("OPT_IN");
    expect(last.purposes.every((p) => p.granted)).toBe(true);
    expect(last.purposes.map((p) => p.label)).toContain("Xử lý trợ lý AI (OpenAI/Claude/Gemini)");
    for (const c of recomputeChain(recs)) expect(c.actual, c.id).toBe(c.expected);
    await expect(page.getByText("Chuỗi băm SHA-256 toàn vẹn 100% (3 bản ghi chưa bị sửa đổi).")).toBeVisible();
  });

  test("CUSTOM / ESSENTIAL_ONLY / REVOKED ghi đúng mục đích và chuỗi vẫn toàn vẹn", async ({ page }) => {
    await page.getByRole("switch", { name: "Phân tích" }).click();
    await expect(page.getByRole("switch", { name: "Phân tích" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Lưu lựa chọn" }).click();
    await expect(page.getByRole("heading", { name: /SHA-256 \(3\)/ })).toBeVisible();
    await page.getByRole("button", { name: "Chỉ thiết yếu" }).click();
    await expect(page.getByRole("heading", { name: /SHA-256 \(4\)/ })).toBeVisible();
    await page.getByRole("button", { name: "Rút lại đồng ý" }).click();
    await expect(page.getByRole("heading", { name: /SHA-256 \(5\)/ })).toBeVisible();

    const recs = await readLedger(page);
    const [custom, essential, revoked] = recs.slice(2);
    const g = (r: DomRecord) => Object.fromEntries(r.purposes.map((p) => [PURPOSE_IDS[p.label], p.granted]));
    expect(custom.action).toBe("CUSTOM");
    expect(g(custom)).toEqual({ essential: true, analytics: true, ads: false, ai: false });
    expect(essential.action).toBe("ESSENTIAL_ONLY");
    expect(g(essential)).toEqual({ essential: true, analytics: false, ads: false, ai: false });
    expect(revoked.action).toBe("REVOKED");
    expect(g(revoked)).toEqual({ essential: false, analytics: false, ads: false, ai: false });
    for (const c of recomputeChain(recs)) expect(c.actual, c.id).toBe(c.expected);

    await page.getByRole("button", { name: "Kiểm chứng chuỗi SHA-256" }).click();
    await expect(page.getByText("Chuỗi băm SHA-256 toàn vẹn 100% (5 bản ghi chưa bị sửa đổi).")).toBeVisible();
    expect(await sidebarBadge(page, NAV.consent)).toBe("5");
  });

  test("định danh rỗng → ghi 'user-anonymous'", async ({ page }) => {
    await page.locator("#cv-subject").fill("   ");
    await page.getByRole("button", { name: "Chỉ thiết yếu" }).click();
    await expect(page.getByRole("heading", { name: /SHA-256 \(3\)/ })).toBeVisible();
    const recs = await readLedger(page);
    expect(recs[2].subjectRef).toBe("user-anonymous");
  });

  test("sổ cái giữ nguyên khi chuyển phân hệ rồi quay lại", async ({ page }) => {
    await page.getByRole("button", { name: "Đồng ý tất cả" }).click();
    await expect(page.getByRole("heading", { name: /SHA-256 \(3\)/ })).toBeVisible();
    const hashes = (await readLedger(page)).map((r) => r.hash);
    await gotoModule(page, NAV.dsar);
    expect(await sidebarBadge(page, NAV.consent)).toBe("3");
    await gotoModule(page, NAV.consent);
    await expect(page.getByRole("heading", { name: /SHA-256 \(3\)/ })).toBeVisible();
    expect((await readLedger(page)).map((r) => r.hash)).toEqual(hashes);
  });

  test("Ghi nhận Consent Vault vào Mẫu 02 DPIA → toast + có trong DPIA", async ({ page }) => {
    await page.getByRole("button", { name: "Ghi nhận đã triển khai vào Mẫu 02 DPIA" }).click();
    await expect(toast(page, "Đã đồng bộ biện pháp bảo vệ vào Mẫu 02 DPIA")).toBeVisible();
    await expectMeasureInDpia(
      page,
      "Triển khai Consent Vault (Opt-in không tích sẵn + sổ cái bằng chứng đồng ý SHA-256) phục vụ xuất trình Cục A05."
    );
  });
});

/* ================================================================== */
/* Yêu cầu dữ liệu (DSAR)                                               */
/* ================================================================== */

test.describe("Yêu cầu dữ liệu (DSAR)", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await gotoModule(page, NAV.dsar);
  });

  async function createTicket(page: Page, name: string, email: string, typeLabel?: string, note?: string) {
    await page.getByRole("button", { name: "+ Tạo yêu cầu khách hàng" }).click();
    await page.locator("#dsar-name").fill(name);
    await page.locator("#dsar-email").fill(email);
    if (typeLabel) await page.getByRole("button", { name: typeLabel, exact: true }).click();
    if (note) await page.locator("#dsar-note").fill(note);
    await page.getByRole("button", { name: "Gửi yêu cầu DSAR" }).click();
  }

  test("trạng thái ban đầu: 1 yêu cầu mở ở tab, badge sidebar và chip header", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Bàn điều hành DPO (1)" })).toBeVisible();
    expect(await sidebarBadge(page, NAV.dsar)).toBe("1");
    await expect(headerChips(page).getByText("1 yêu cầu đang mở")).toBeVisible();
    await expect(page.getByText("Còn 31h SLA")).toBeVisible();
  });

  test("tạo yêu cầu mới → toast, SLA 48h, đếm tăng ở mọi nơi", async ({ page }) => {
    await createTicket(page, "Trần QA", "qa@example.vn", "Yêu cầu chỉnh sửa dữ liệu", "Sửa địa chỉ giao hàng");
    await expect(toast(page, /Đã tạo yêu cầu DSAR-\d{4}-\d+ \(SLA 48 giờ làm việc\)/)).toBeVisible();
    const card = page.locator("div.rounded-2xl").filter({ hasText: "Trần QA" }).last();
    await expect(card).toContainText("Mới tiếp nhận");
    await expect(card).toContainText("Yêu cầu chỉnh sửa dữ liệu");
    await expect(card).toContainText("Còn 48h SLA");
    await expect(card).toContainText("Sửa địa chỉ giao hàng");
    await expect(page.getByRole("button", { name: "Bàn điều hành DPO (2)" })).toBeVisible();
    expect(await sidebarBadge(page, NAV.dsar)).toBe("2");
    await expect(headerChips(page).getByText("2 yêu cầu đang mở")).toBeVisible();
  });

  test("mã DSAR mới là duy nhất và không trùng mã đã có", async ({ page }) => {
    await createTicket(page, "Khách A", "a@example.vn");
    await createTicket(page, "Khách B", "b@example.vn");
    const ids = await page.locator("span.font-mono").filter({ hasText: /^DSAR-/ }).allTextContents();
    expect(ids.length).toBe(4);
    expect(new Set(ids).size, ids.join(",")).toBe(4);
  });

  test("Tiếp nhận → Đang xử lý → Hoàn tất; badge biến mất khi hết yêu cầu tồn", async ({ page }) => {
    const card = page.locator("div.rounded-2xl").filter({ hasText: "DSAR-2026-101" }).last();
    await card.getByRole("button", { name: "Tiếp nhận" }).click();
    await expect(card).toContainText("Đang xử lý");
    await expect(card.getByRole("button", { name: "Tiếp nhận" })).toHaveCount(0);
    expect(await sidebarBadge(page, NAV.dsar)).toBe("1"); // in_progress still open
    await card.getByRole("button", { name: "Hoàn tất" }).click();
    await expect(toast(page, "Đã hoàn tất DSAR-2026-101 đúng hạn SLA 48h")).toBeVisible();
    await expect(card).toContainText("Đã hoàn tất");
    await expect(card).not.toContainText("SLA");
    await expect(card.getByRole("button", { name: "Xuất Biên bản" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Bàn điều hành DPO (0)" })).toBeVisible();
    expect(await sidebarBadge(page, NAV.dsar)).toBeNull();
    await expect(headerChips(page).getByText("Không còn yêu cầu tồn")).toBeVisible();
  });

  test("validate form: thiếu tên / email sai không tạo yêu cầu; 'Quay lại' không tạo", async ({ page }) => {
    await page.getByRole("button", { name: "+ Tạo yêu cầu khách hàng" }).click();
    await page.locator("#dsar-email").fill("x@example.vn");
    await page.getByRole("button", { name: "Gửi yêu cầu DSAR" }).click();
    await expect(page.locator("#dsar-name")).toBeVisible(); // still on the form
    await page.locator("#dsar-name").fill("Người A");
    await page.locator("#dsar-email").fill("not-an-email");
    await page.getByRole("button", { name: "Gửi yêu cầu DSAR" }).click();
    await expect(page.locator("#dsar-name")).toBeVisible();
    await page.locator("#dsar-email").fill("a@example.vn");
    await page.getByRole("button", { name: "Quay lại" }).click();
    await expect(page.getByRole("button", { name: "Bàn điều hành DPO (1)" })).toBeVisible();
    expect(await sidebarBadge(page, NAV.dsar)).toBe("1");
  });

  test("Xuất Biên bản mở cửa sổ in có mã hồ sơ & doanh nghiệp", async ({ page }) => {
    const card = page.locator("div.rounded-2xl").filter({ hasText: "DSAR-2026-100" }).last();
    const popupPromise = page.waitForEvent("popup");
    await card.getByRole("button", { name: "Xuất Biên bản" }).click();
    const popup = await popupPromise;
    await expect(popup.locator("h1")).toContainText("BIÊN BẢN XÁC NHẬN HOÀN TẤT YÊU CẦU QUYỀN DỮ LIỆU");
    await expect(popup.locator("body")).toContainText("DSAR-2026-100");
    await expect(popup.locator("body")).toContainText("Nguyễn Thảo Vy");
    const company = (await page.locator("aside").getByText(/MST/).first().textContent())!.replace("MST", "").trim();
    await expect(popup.locator("body")).toContainText(company);
  });

  test("Biên bản phải escape dữ liệu người dùng (không chèn HTML/script)", async ({ page }) => {
    const payload = `<img src=x onerror="window.__xss=1"><b id="inj">X</b>`;
    await createTicket(page, payload, "xss@example.vn");
    const card = page.locator("div.rounded-2xl").filter({ hasText: "xss@example.vn" }).last();
    await card.getByRole("button", { name: "Hoàn tất" }).click();
    const popupPromise = page.waitForEvent("popup");
    await card.getByRole("button", { name: "Xuất Biên bản" }).click();
    const popup = await popupPromise;
    await expect(popup.locator("body")).toContainText("xss@example.vn");
    expect(await popup.locator("#inj").count(), "injected element rendered").toBe(0);
    expect(await popup.evaluate(() => (window as unknown as { __xss?: number }).__xss ?? 0)).toBe(0);
  });
});

/* ================================================================== */
/* PII Shield                                                           */
/* ================================================================== */

test.describe("PII Shield cho AI", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await gotoModule(page, NAV.pii);
  });

  const payload = (page: Page) => page.locator("pre");
  const piiInput = (page: Page) => page.locator("textarea");

  test("dữ liệu mẫu: che CCCD, email, STK, thẻ, API key; bảng token hiển thị giá trị gốc", async ({ page, issues }) => {
    const out = payload(page);
    for (const raw of ["079092018452", "tuan.nguyen@gmail.com", "19038868912025", "4532-8910-2231-9044", "sk-proj-9a8b7c6d5e4f3g2h1i0j9k8l7m6n5o4p"]) {
      await expect(out).not.toContainText(raw);
    }
    for (const tok of ["[VN_CCCD_01]", "[EMAIL_01]", "[BANK_ACC_01]", "[BANK_ACC_02]", "[DEV_SECRET_01]"]) {
      await expect(out).toContainText(tok);
      await expect(page.locator("table td").getByText(tok, { exact: true })).toBeVisible();
    }
    await expect(page.locator("table td").getByText("079092018452", { exact: true })).toBeVisible();
    expect(issues.consoleErrors).toEqual([]);
  });

  test("payload '0 PII rò rỉ': SĐT mẫu dạng 0908 412 890 phải bị che", async ({ page }) => {
    await expect(payload(page)).not.toContainText("0908 412 890");
    await expect(payload(page)).toContainText("[VN_PHONE_01]");
  });

  test("SĐT định dạng 4-3-3 có khoảng trắng / dấu chấm được che", async ({ page }) => {
    await piiInput(page).fill("Gọi 0912 345 678 hoặc 0987.654.321");
    await expect(payload(page)).toHaveText("Gọi [VN_PHONE_01] hoặc [VN_PHONE_02]");
  });

  test("MST 10 số không bị nhận nhầm là số điện thoại", async ({ page }) => {
    await piiInput(page).fill("MST: 0312345678");
    await expect(payload(page)).toHaveText("MST: [VN_MST_01]");
    await piiInput(page).fill("MST xuất hóa đơn: 0318456291");
    await expect(payload(page)).not.toContainText("VN_PHONE");
  });

  test("MST có nhãn được che đúng loại (VN_MST), giữ tiền tố 'MST:'", async ({ page }) => {
    await piiInput(page).fill("MST: 0101234567-001");
    await expect(payload(page)).toHaveText("MST: [VN_MST_01]");
    await expect(page.locator("table td").getByText("Mã số thuế")).toBeVisible();
  });

  test("giá trị lặp lại dùng chung 1 token; bộ đếm PII đúng", async ({ page }) => {
    await piiInput(page).fill("CCCD 001203004567, nhắc lại 001203004567. Gọi 0912345678.");
    await expect(payload(page)).toHaveText("CCCD [VN_CCCD_01], nhắc lại [VN_CCCD_01]. Gọi [VN_PHONE_01].");
    await expect(page.getByText("3 PII phát hiện (0 nhạy cảm)")).toBeVisible();
    await expect(page.locator("table tbody tr")).toHaveCount(2);
  });

  test("khôi phục ngược (rehydration) round-trip và chuyển về dạng token", async ({ page }) => {
    await piiInput(page).fill("Khách CCCD 079092018452, SĐT 0912345678, STK 19031234567890 cần hoàn tiền.");
    const reply = page.locator("div.whitespace-pre-wrap").filter({ hasText: "Kính gửi Quý khách" });
    await expect(reply).toContainText("[VN_CCCD_01]");
    await expect(reply).toContainText("[BANK_ACC_01]");
    await expect(reply).toContainText("[VN_PHONE_01]");
    await page.getByRole("button", { name: "Khôi phục PII gốc" }).click();
    await expect(reply).toContainText("079092018452");
    await expect(reply).toContainText("19031234567890");
    await expect(reply).toContainText("0912345678");
    await expect(reply).not.toContainText("[");
    await page.getByRole("button", { name: "Xem dạng Token" }).click();
    await expect(reply).toContainText("[VN_CCCD_01]");
  });

  test("văn bản rỗng / không có PII", async ({ page }) => {
    await piiInput(page).fill("");
    await expect(page.getByText("0 PII phát hiện (0 nhạy cảm)")).toBeVisible();
    await expect(page.getByText("Không phát hiện thực thể PII trong văn bản.")).toBeVisible();
    await expect(page.getByText("Chưa phát hiện PII cần che mờ trong văn bản đầu vào.")).toBeVisible();
    await piiInput(page).fill("Xin chào, đơn hàng số 12345 đã giao.");
    await expect(payload(page)).toHaveText("Xin chào, đơn hàng số 12345 đã giao.");
    await page.getByRole("button", { name: "Dữ liệu mẫu" }).click();
    await expect(piiInput(page)).toHaveValue(/Nguyễn Minh Tuấn/);
  });

  test("sao chép payload đã che → clipboard đúng nội dung, có toast", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await piiInput(page).fill("Email a.b@example.com");
    await page.locator("div").filter({ hasText: /^2\. Payload an toàn/ }).getByRole("button", { name: "Sao chép" }).click()
      .catch(async () => page.getByRole("button", { name: "Sao chép" }).first().click());
    await expect(toast(page, "Đã sao chép văn bản đã che mờ PII an toàn")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Email [EMAIL_01]");
  });

  test("Ghi nhận vào Mẫu 02 DPIA → toast, chip header đổi trạng thái, có trong DPIA", async ({ page }) => {
    await expect(headerChips(page).getByText("Chưa ghi nhận vào hồ sơ")).toBeVisible();
    await page.getByRole("button", { name: "Ghi nhận vào Mẫu 02 DPIA" }).click();
    await expect(toast(page, "Đã đồng bộ biện pháp bảo vệ vào Mẫu 02 DPIA")).toBeVisible();
    await expect(headerChips(page).getByText("Đã ghi nhận vào hồ sơ")).toBeVisible();
    await expectMeasureInDpia(
      page,
      "Ẩn danh hóa/che mờ PII (CCCD, SĐT, tài khoản ngân hàng) qua PII Shield Proxy trước khi gửi tới AI API và bật chế độ không dùng dữ liệu huấn luyện (Zero Data Retention)."
    );
  });
});
