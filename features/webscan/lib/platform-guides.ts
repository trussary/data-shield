import type { TrackerHop } from "@/features/webscan/types/scanner";

export type VnPlatformId =
  | "wordpress"
  | "haravan"
  | "sapo"
  | "ladipage"
  | "gtm"
  | "nextjs";

export interface PlatformPlaybookStep {
  title: string;
  detail: string;
}

export interface PlatformPlaybookSnippet {
  id: string;
  title: string;
  filename: string;
  language: string;
  description: string;
  code: string;
}

export interface PlatformPlaybook {
  id: VnPlatformId;
  name: string;
  shortName: string;
  tagline: string;
  estimatedMinutes: number;
  difficulty: "Không cần Dev" | "Cơ bản" | "Developer";
  steps: PlatformPlaybookStep[];
  snippets: PlatformPlaybookSnippet[];
}

export interface PlatformPlaybookContext {
  domain: string;
  companyName: string;
  dpoEmail: string;
  trackers: TrackerHop[];
  cookieSnippet: string;
}

export const VN_PLATFORM_LIST: {
  id: VnPlatformId;
  label: string;
  shortBadge: string;
}[] = [
  { id: "wordpress", label: "WordPress / Woo", shortBadge: "WP + PHP" },
  { id: "haravan", label: "Haravan", shortBadge: "Liquid" },
  { id: "sapo", label: "Sapo Web", shortBadge: "No-Code" },
  { id: "ladipage", label: "LadiPage", shortBadge: "Landing" },
  { id: "gtm", label: "Google Tag Manager", shortBadge: "GCM v2" },
  { id: "nextjs", label: "Next.js / React", shortBadge: "TSX" },
];

function escapePhpSingleQuote(input: string): string {
  return input.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function buildGtmTrackerMatrix(domain: string, trackers: TrackerHop[]): string {
  const list =
    trackers.length > 0
      ? trackers
      : [
          {
            id: "ga4",
            vendor: "Google Tag / GA4",
            endpoint: "googletagmanager.com",
            region: "Singapore (SG)",
            countryCode: "SG",
            category: "Phân tích" as const,
            firedBeforeOptIn: true,
            requiresTia: true,
            detectedScript: "gtag.js",
          },
          {
            id: "meta",
            vendor: "Meta Pixel",
            endpoint: "connect.facebook.net",
            region: "Hoa Kỳ (US)",
            countryCode: "US",
            category: "Quảng cáo" as const,
            firedBeforeOptIn: true,
            requiresTia: true,
            detectedScript: "fbevents.js",
          },
        ];

  const rows = list
    .map((t, idx) => {
      const isAds = /quảng cáo/i.test(t.category);
      const checks = isAds
        ? "ad_storage, ad_user_data, ad_personalization"
        : "analytics_storage";
      const action = isAds
        ? "Require additional consent -> chọn ad_storage & ad_user_data"
        : "Built-in Consent / Require additional consent -> chọn analytics_storage";
      return `${idx + 1}. ${t.vendor} (${t.endpoint} · ${t.countryCode})
   - Nhóm dữ liệu : ${t.category}${t.requiresTia ? " [Cần kê khai Hồ sơ TIA]" : ""}
   - Consent Check: ${checks}
   - Cấu hình GTM : ${action}`;
    })
    .join("\n\n");

  return `# Ma trận cấu hình Google Tag Manager (Built-in & Additional Consent Checks)
# Tên miền áp dụng: ${domain}
# Tiêu chuẩn: Luật 91/2025/QH15 & NĐ 356/2025 (Default Denied trước opt-in)

[BƯỚC BẮT BUỘC TRONG GTM]
- Vào Admin > Container Settings > tích chọn "Enable consent overview".
- Đảm bảo Tag Custom HTML "WebScan 330 Cookie Gate" dùng Trigger: "Consent Initialization - All Pages".

[CẤU HÌNH TỪNG TRACKER PHÁT HIỆN TRÊN ${domain.toUpperCase()}]
${rows}

[KIỂM CHỨNG NHANH TRONG GTM PREVIEW]
1. Mở Tag Assistant (Preview) ở chế độ ẩn danh (Incognito).
2. Tại sự kiện "Consent Initialization": kiểm tra tab Consent -> toàn bộ ad_storage & analytics_storage phải là "Denied".
3. Kiểm tra không có Meta Pixel / TikTok Pixel nào nằm trong mục "Tags Fired" trước khi bấm "Đồng ý tất cả".`;
}

export function getPlatformPlaybook(
  platformId: VnPlatformId,
  ctx: PlatformPlaybookContext
): PlatformPlaybook {
  const domain = ctx.domain.trim() || "website.vn";
  const companyName = ctx.companyName.trim() || domain;
  const dpoEmail = ctx.dpoEmail.trim() || `dpo@${domain}`;
  const safeCompanyPhp = escapePhpSingleQuote(companyName);

  switch (platformId) {
    case "wordpress":
      return {
        id: "wordpress",
        name: "WordPress & WooCommerce",
        shortName: "WordPress / Woo",
        tagline:
          "Chặn tracker trước opt-in qua WPCode và lưu bằng chứng đồng ý NĐ 356 vào từng đơn hàng WooCommerce.",
        estimatedMinutes: 5,
        difficulty: "Cơ bản",
        steps: [
          {
            title: "Cài plugin WPCode (Insert Headers and Footers)",
            detail:
              "Trong WP Admin > Plugins > Add New, cài và kích hoạt 'WPCode'. Sau đó vào Code Snippets > Header & Footer.",
          },
          {
            title: "Dán mã Cookie Consent & Auto-Block vào mục Header",
            detail:
              "Sao chép Đoạn mã 1 bên dưới và dán vào ô Header (để nạp trước mọi script Meta Pixel / GA4), sau đó bấm Save Changes.",
          },
          {
            title: "Thêm checkbox NĐ 356 không tích sẵn vào Checkout WooCommerce",
            detail:
              "Vào WPCode > Add Snippet > PHP Snippet (hoặc Appearance > Theme File Editor > functions.php của Child Theme) và dán Đoạn mã 2 để lưu pdpd_consent_timestamp vào mỗi đơn hàng.",
          },
          {
            title: "Xuất bản trang Chính sách NĐ 356 & Cổng DSAR 48h",
            detail:
              "Tạo 2 trang tĩnh /bao-ve-du-lieu-ca-nhan và /yeu-cau-du-lieu-ca-nhan, rồi gắn liên kết ở Appearance > Menus (Footer Menu).",
          },
        ],
        snippets: [
          {
            id: "wp-cookie-gate",
            title: "1. Mã Cookie Gate & Auto-Block (WPCode > Header)",
            filename: "wpcode-header-cookie-gate.html",
            language: "html",
            description:
              "Dán nguyên văn vào WPCode > Header & Footer > Header để chặn script bên thứ ba trước khi khách hàng đồng ý.",
            code: ctx.cookieSnippet,
          },
          {
            id: "wp-woo-checkout-php",
            title: "2. WooCommerce Checkout Consent Hook & Order Meta (functions.php)",
            filename: "woocommerce-nd356-consent.php",
            language: "php",
            description:
              "Thêm 2 checkbox không tích sẵn chuẩn Điều 9 Luật 91/2025 tại trang Thanh toán và lưu bằng chứng pdpd_consent_timestamp vào từng đơn hàng phục vụ thanh tra A05.",
            code: `<?php
/**
 * WebScan 330 — WooCommerce Checkout Consent Hook (Chuẩn Luật 91/2025 & NĐ 356/2025)
 * Thêm vào functions.php (Child Theme) hoặc WPCode (PHP Snippet - Run Everywhere)
 */

// 1. Hiển thị 2 ô checkbox KHÔNG tích sẵn ngay trước nút Đặt hàng
add_action('woocommerce_review_order_before_submit', function () {
    echo '<div id="ws330-pdpd-checkout" style="margin:12px 0;padding:12px;border:1px solid #E5E5E2;border-radius:8px;background:#F6F6F4;font-size:13px;">';

    woocommerce_form_field('pdpd_consent_order', array(
        'type'        => 'checkbox',
        'class'       => array('form-row-wide'),
        'label'       => 'Tôi chủ động đồng ý để <strong>${safeCompanyPhp}</strong> xử lý họ tên, SĐT và địa chỉ nhằm thực hiện đơn hàng theo <a href="/bao-ve-du-lieu-ca-nhan" target="_blank" rel="noopener">Thông báo BVDLCN (NĐ 356)</a>.',
        'required'    => true,
        'default'     => 0, // Bắt buộc KHÔNG tích sẵn
    ), 0);

    woocommerce_form_field('pdpd_consent_marketing', array(
        'type'        => 'checkbox',
        'class'       => array('form-row-wide'),
        'label'       => '(Tùy chọn) Tôi đồng ý nhận ưu đãi, tin khuyến mãi qua Zalo/Email và có thể rút đồng ý bất cứ lúc nào tại /yeu-cau-du-lieu-ca-nhan.',
        'required'    => false,
        'default'     => 0,
    ), 0);

    echo '</div>';
}, 9);

// 2. Xác thực bắt buộc chủ thể dữ liệu đã chủ động tích chọn mục đích xử lý đơn hàng
add_action('woocommerce_checkout_process', function () {
    if (empty($_POST['pdpd_consent_order'])) {
        wc_add_notice(
            'Vui lòng xác nhận đồng ý xử lý dữ liệu cá nhân cho mục đích giao nhận đơn hàng (theo Luật 91/2025/QH15).',
            'error'
        );
    }
});

// 3. Lưu dấu thời gian & trạng thái đồng ý làm bằng chứng vào Order Meta (Hỗ trợ HPOS)
add_action('woocommerce_checkout_update_order_meta', function ($order_id) {
    $order = wc_get_order($order_id);
    if (!$order) return;

    $timestamp = gmdate('c'); // ISO-8601 UTC
    $order->update_meta_data('_pdpd_consent_order', !empty($_POST['pdpd_consent_order']) ? 'yes' : 'no');
    $order->update_meta_data('_pdpd_consent_marketing', !empty($_POST['pdpd_consent_marketing']) ? 'yes' : 'no');
    $order->update_meta_data('pdpd_consent_timestamp', $timestamp);
    $order->update_meta_data('_pdpd_policy_version', 'ND356-2026.1');
    $order->save();
});

// 4. Hiển thị bằng chứng đồng ý ngay trong trang chi tiết Đơn hàng (WP Admin)
add_action('woocommerce_admin_order_data_after_billing_address', function ($order) {
    $ts = $order->get_meta('pdpd_consent_timestamp');
    if ($ts) {
        $mkt = $order->get_meta('_pdpd_consent_marketing') === 'yes' ? 'Có' : 'Không';
        echo '<p><strong>Bằng chứng NĐ 356:</strong> Đã đồng ý lúc <code>' . esc_html($ts) . '</code> · Tiếp thị: <strong>' . esc_html($mkt) . '</strong></p>';
    }
});`,
          },
        ],
      };

    case "haravan":
      return {
        id: "haravan",
        name: "Haravan (TMĐT Việt Nam)",
        shortName: "Haravan",
        tagline:
          "Nhúng trực tiếp vào layout/theme.liquid và bổ sung checkbox tách bạch NĐ 356 ngay trên giỏ hàng Haravan.",
        estimatedMinutes: 5,
        difficulty: "Cơ bản",
        steps: [
          {
            title: "Mở trình Hiệu chỉnh mã nguồn Giao diện Haravan",
            detail:
              "Đăng nhập trang quản trị Haravan > Website > Giao diện > bấm nút 'Thao tác' ở giao diện đang kích hoạt > chọn 'Hiệu chỉnh code'.",
          },
          {
            title: "Gắn Cookie Consent Gate vào layout/theme.liquid",
            detail:
              "Mở tệp layout/theme.liquid, tìm thẻ </head> và dán Đoạn mã 1 ngay phía trên </head>, ưu tiên đặt trước thẻ {{ content_for_header }} nếu có pixel gắn thủ công.",
          },
          {
            title: "Gắn ô đồng ý không tích sẵn vào templates/cart.liquid",
            detail:
              "Mở templates/cart.liquid (hoặc snippets/cart-drawer.liquid), dán Đoạn mã 2 ngay phía trên nút Thanh toán để ghi nhận đồng ý vào Cart Attributes đơn hàng Haravan.",
          },
          {
            title: "Gắn trang Chính sách & Cổng DSAR 48h vào Menu Chân trang",
            detail:
              "Vào Website > Trang nội dung để tạo trang /pages/bao-ve-du-lieu-ca-nhan, sau đó thêm vào Website > Menu > Footer.",
          },
        ],
        snippets: [
          {
            id: "haravan-theme-liquid",
            title: "1. Cookie Consent Gate cho layout/theme.liquid",
            filename: "layout/theme.liquid",
            language: "html",
            description:
              "Dán ngay trước thẻ đóng </head> trong tệp layout/theme.liquid trên quản trị Haravan.",
            code: `{% comment %} WebScan 330 Cookie Consent & Auto-Block (Đặt trước </head> trong layout/theme.liquid) {% endcomment %}
${ctx.cookieSnippet}`,
          },
          {
            id: "haravan-cart-liquid",
            title: "2. Checkbox NĐ 356 không tích sẵn (templates/cart.liquid)",
            filename: "templates/cart.liquid",
            language: "html",
            description:
              "Tách 2 mục đích (Xử lý đơn hàng vs. Khuyến mãi), lưu tự động vào ghi chú thuộc tính đơn hàng Haravan (attributes[pdpd_consent_timestamp]).",
            code: `<!-- WebScan 330: Đặt ngay phía trên nút <button name="checkout"> trong templates/cart.liquid -->
<div id="ws330-haravan-consent" style="margin:12px 0;padding:12px;border:1px solid #E5E5E2;border-radius:8px;background:#F6F6F4;font-size:13px;line-height:1.5;">
  <label style="display:flex;align-items:flex-start;gap:8px;margin-bottom:8px;cursor:pointer;">
    <input type="checkbox" id="hrv-pdpd-order" name="attributes[pdpd_consent_order]" value="Dong_Y" required style="margin-top:3px;" />
    <span>
      Tôi đồng ý để <strong>${companyName}</strong> xử lý họ tên, SĐT và địa chỉ giao hàng theo
      <a href="/pages/bao-ve-du-lieu-ca-nhan" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:600;">
        Thông báo Bảo vệ Dữ liệu Cá nhân (NĐ 356)
      </a>.
    </span>
  </label>

  <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;">
    <input type="checkbox" id="hrv-pdpd-marketing" name="attributes[pdpd_consent_marketing]" value="Dong_Y" style="margin-top:3px;" />
    <span>(Tùy chọn) Tôi đồng ý nhận ưu đãi, tin khuyến mãi qua Zalo/Email từ ${domain}.</span>
  </label>

  <input type="hidden" id="hrv-pdpd-ts" name="attributes[pdpd_consent_timestamp]" value="" />
  <input type="hidden" name="attributes[pdpd_policy_version]" value="ND356-2026.1" />
</div>

<script>
  (function () {
    var orderBox = document.getElementById("hrv-pdpd-order");
    var tsInput = document.getElementById("hrv-pdpd-ts");
    if (orderBox && tsInput) {
      orderBox.addEventListener("change", function () {
        tsInput.value = orderBox.checked ? new Date().toISOString() : "";
      });
    }
  })();
</script>`,
          },
        ],
      };

    case "sapo":
      return {
        id: "sapo",
        name: "Sapo Web / Sapo Omni",
        shortName: "Sapo Web",
        tagline:
          "Triển khai không cần lập trình viên thông qua mục Cấu hình Mã theo dõi và khối HTML Chân trang Sapo.",
        estimatedMinutes: 5,
        difficulty: "Không cần Dev",
        steps: [
          {
            title: "Mở Cấu hình Mã theo dõi trong quản trị Sapo",
            detail:
              "Tại trang quản trị Sapo Web, chọn Cấu hình > Google Analytics / Mã theo dõi (hoặc Website > Giao diện > Chỉnh sửa HTML/CSS > theme.bwt).",
          },
          {
            title: "Dán mã Cookie Consent & Auto-Block",
            detail:
              "Sao chép Đoạn mã 1 và dán vào mục Mã theo dõi Header (hoặc ngay trước </head> trong theme.bwt), sau đó bấm Lưu.",
          },
          {
            title: "Tạo trang Chính sách NĐ 356 và Cổng DSAR 48h",
            detail:
              "Vào Website > Trang nội dung > Thêm mới trang 'Thông báo Bảo vệ Dữ liệu Cá nhân' (/bao-ve-du-lieu-ca-nhan) và trang 'Yêu cầu Quyền Dữ liệu' (/yeu-cau-du-lieu-ca-nhan).",
          },
          {
            title: "Gắn khối liên kết Pháp lý & Nút mở lại Tùy chỉnh Cookie tại Footer",
            detail:
              "Vào Website > Giao diện > Thiết lập giao diện > Chân trang (Footer), dán Đoạn mã 2 để khách hàng luôn rút lại đồng ý được trong 1 cú nhấp chuột.",
          },
        ],
        snippets: [
          {
            id: "sapo-header-gate",
            title: "1. Mã Cookie Gate (Cấu hình > Mã theo dõi / theme.bwt)",
            filename: "sapo-header-cookie-gate.html",
            language: "html",
            description:
              "Dán vào mục Mã theo dõi trong Cấu hình Sapo Web hoặc ngay trước thẻ </head> của giao diện.",
            code: ctx.cookieSnippet,
          },
          {
            id: "sapo-footer-links",
            title: "2. Khối Footer Pháp lý NĐ 356 & Cổng DSAR 48h cho Sapo",
            filename: "sapo-footer-nd356.html",
            language: "html",
            description:
              "Bổ sung đủ 3 thành phần bắt buộc tại Chân trang Sapo: Thông báo BVDLCN, Cổng DSAR 48h, và nút mở lại bảng Tùy chỉnh Cookie.",
            code: `<!-- WebScan 330: Gắn vào Chân trang (Footer) trên quản trị Sapo Web -->
<div class="ws330-sapo-legal" style="margin-top:16px;padding-top:12px;border-top:1px solid #E5E5E2;font-size:12px;line-height:1.6;">
  <div style="font-weight:700;margin-bottom:4px;">
    Bảo vệ Dữ liệu Cá nhân (Luật 91/2025 &amp; NĐ 356/2025) — ${companyName}
  </div>
  <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;">
    <a href="/bao-ve-du-lieu-ca-nhan" style="text-decoration:underline;">
      Thông báo Xử lý Dữ liệu Cá nhân
    </a>
    <a href="/yeu-cau-du-lieu-ca-nhan" style="text-decoration:underline;">
      Rút đồng ý / Xóa dữ liệu (SLA 48h)
    </a>
    <a href="mailto:${dpoEmail}" style="text-decoration:underline;">
      Đầu mối DPO: ${dpoEmail}
    </a>
    <button
      type="button"
      onclick="window.WebScanConsent && window.WebScanConsent.openPreferences()"
      style="background:none;border:1px solid currentColor;border-radius:4px;padding:2px 8px;font-size:11px;cursor:pointer;"
    >
      Tùy chỉnh Cookie
    </button>
  </div>
</div>`,
          },
        ],
      };

    case "ladipage":
      return {
        id: "ladipage",
        name: "LadiPage (Landing Page Chạy Ads)",
        shortName: "LadiPage",
        tagline:
          "Khóa Meta/TikTok Pixel trước opt-in và chuẩn hóa Form đăng ký tư vấn LadiPage không bị phạt NĐ 330.",
        estimatedMinutes: 4,
        difficulty: "Không cần Dev",
        steps: [
          {
            title: "Mở Thiết lập Mã JavaScript/CSS trên LadiPage Builder",
            detail:
              "Trong giao diện chỉnh sửa Landing Page, bấm Thiết lập (góc trên phải) > chọn mục 'Mã JavaScript/CSS'.",
          },
          {
            title: "Dán Cookie Consent & Auto-Block vào ô Trước thẻ </head>",
            detail:
              "Sao chép Đoạn mã 1 và dán vào tab 'Trước thẻ </head>'. Mọi Pixel Meta/TikTok gắn qua ID sẽ bị kiểm soát theo trạng thái đồng ý.",
          },
          {
            title: "Chỉnh Form thu thập Lead: Bỏ chọn sẵn & Tách 2 mục đích",
            detail:
              "Chọn phần tử Form trên LadiPage > thêm 2 trường Checkbox riêng biệt (1: Đồng ý tư vấn [Bắt buộc, KHÔNG chọn sẵn]; 2: Nhận tin khuyến mãi [Tùy chọn]) hoặc nhúng HTML Widget ở Đoạn mã 2.",
          },
          {
            title: "Xuất bản lại Landing Page & Kiểm tra trên trình duyệt ẩn danh",
            detail:
              "Bấm Xuất bản (Publish), mở URL Landing Page ở chế độ Ẩn danh để xác nhận Banner Cookie hiển thị ngay và không có checkbox nào bị tích sẵn.",
          },
        ],
        snippets: [
          {
            id: "ladipage-head-gate",
            title: "1. Mã Cookie Gate (Thiết lập > Mã JS/CSS > Trước thẻ </head>)",
            filename: "ladipage-head-gate.html",
            language: "html",
            description:
              "Dán vào mục Thiết lập > Mã JavaScript/CSS > Trước thẻ </head> của LadiPage.",
            code: ctx.cookieSnippet,
          },
          {
            id: "ladipage-form-guard",
            title: "2. Khối 2 Checkbox Chuẩn NĐ 356 cho Form LadiPage (HTML Widget)",
            filename: "ladipage-form-consent.html",
            language: "html",
            description:
              "Mẫu nội dung tách 2 checkbox độc lập và script bảo vệ đảm bảo mọi checkbox trên Landing Page không bao giờ bị tích sẵn mặc định.",
            code: `<!-- WebScan 330: Khối xác nhận đồng ý chuẩn NĐ 356 cho Form LadiPage -->
<div class="ws330-ladi-consent" style="font-family:inherit;font-size:12px;line-height:1.5;color:#121316;background:#F6F6F4;border:1px solid #E5E5E2;border-radius:6px;padding:10px 12px;">
  <label style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;cursor:pointer;">
    <input type="checkbox" name="consent_consult" required style="margin-top:2px;" />
    <span>
      <strong>[Bắt buộc]</strong> Tôi đồng ý để <strong>${companyName}</strong> liên hệ tư vấn qua SĐT/Email theo
      <a href="/bao-ve-du-lieu-ca-nhan" target="_blank" rel="noopener" style="text-decoration:underline;">Thông báo BVDLCN</a>.
    </span>
  </label>
  <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;">
    <input type="checkbox" name="consent_promo" style="margin-top:2px;" />
    <span>
      <strong>[Tùy chọn]</strong> Tôi đồng ý nhận ưu đãi &amp; chương trình khuyến mãi định kỳ (hủy bất cứ lúc nào qua ${dpoEmail}).
    </span>
  </label>
</div>

<script>
  // Đảm bảo không có ô checkbox đồng ý nào bị trình duyệt/template LadiPage tích sẵn
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('.ladi-form input[type="checkbox"]').forEach(function (cb) {
      cb.checked = false;
      cb.removeAttribute("checked");
    });
  });
</script>`,
          },
        ],
      };

    case "gtm":
      return {
        id: "gtm",
        name: "Google Tag Manager (Consent Mode v2)",
        shortName: "Google Tag Manager",
        tagline:
          "Kích hoạt Default Denied tại Consent Initialization và áp dụng Consent Checks cho toàn bộ tracker trên " +
          domain +
          ".",
        estimatedMinutes: 6,
        difficulty: "Cơ bản",
        steps: [
          {
            title: "Bật Consent Overview trong Google Tag Manager",
            detail:
              "Vào GTM > Admin > Container Settings > tích chọn 'Enable consent overview' rồi bấm Save.",
          },
          {
            title: "Tạo Custom HTML Tag 'WebScan 330 Cookie Gate'",
            detail:
              "Vào Tags > New > Custom HTML, dán Đoạn mã 1. Ở mục Triggering, BẮT BUỘC chọn 'Consent Initialization - All Pages' (không chọn All Pages thường).",
          },
          {
            title: "Thiết lập Consent Checks cho từng Tag quảng cáo & phân tích",
            detail:
              "Mở từng Tag (Meta Pixel, TikTok Pixel, GA4, Hotjar...) > Advanced Settings > Consent Settings > cấu hình theo Ma trận ở Đoạn mã 2.",
          },
          {
            title: "Kiểm thử bằng GTM Preview (Tag Assistant) & Publish",
            detail:
              "Mở Preview, xác nhận ad_storage & analytics_storage = 'Denied' trước khi bấm nút Đồng ý, sau đó bấm Submit để xuất bản Container.",
          },
        ],
        snippets: [
          {
            id: "gtm-consent-init",
            title: "1. Custom HTML Tag (Trigger: Consent Initialization - All Pages)",
            filename: "gtm-consent-init-tag.html",
            language: "html",
            description:
              "Dán vào Custom HTML Tag mới trong GTM và gắn Trigger 'Consent Initialization - All Pages' để thực thi trước toàn bộ tag khác.",
            code: ctx.cookieSnippet,
          },
          {
            id: "gtm-consent-matrix",
            title: `2. Ma trận Built-in Consent Checks cho ${domain}`,
            filename: "gtm-consent-checks-matrix.txt",
            language: "text",
            description:
              "Danh sách cấu hình ad_storage / analytics_storage cụ thể tương ứng với các tracker phát hiện được trên website của bạn.",
            code: buildGtmTrackerMatrix(domain, ctx.trackers),
          },
        ],
      };

    case "nextjs":
    default:
      return {
        id: "nextjs",
        name: "Next.js (App Router) & React",
        shortName: "Next.js / React",
        tagline:
          "Nạp Cookie Gate bằng next/script strategy='beforeInteractive' và điều khiển tracker trong React qua hook useWebScanConsent().",
        estimatedMinutes: 5,
        difficulty: "Developer",
        steps: [
          {
            title: "Lưu mã Cookie Gate thành tệp tĩnh public/ws330-consent.js (hoặc nhúng inline)",
            detail:
              "Bỏ thẻ <script> bao ngoài nếu tách ra tệp .js, hoặc đặt script inline trong app/layout.tsx với strategy='beforeInteractive'.",
          },
          {
            title: "Nhúng <Script id='ws330-consent' strategy='beforeInteractive'> trong app/layout.tsx",
            detail:
              "Sao chép Đoạn mã 1 vào RootLayout để Google Consent Mode v2 (Default Denied) và MutationObserver chạy trước khi React hydrate.",
          },
          {
            title: "Tạo hook hooks/useWebScanConsent.ts lắng nghe sự kiện ws330:consent",
            detail:
              "Sao chép Đoạn mã 2 để kiểm soát có điều kiện các component Meta Pixel, TikTok Pixel, GA4, hoặc nút 'Tùy chỉnh Cookie' ở Footer mà không gây Hydration Mismatch.",
          },
        ],
        snippets: [
          {
            id: "nextjs-layout-script",
            title: "1. Nhúng vào app/layout.tsx (Next.js App Router)",
            filename: "app/layout.tsx",
            language: "tsx",
            description:
              "Sử dụng strategy='beforeInteractive' giúp Cookie Gate & Auto-Blocker kích hoạt trước toàn bộ script bên thứ ba.",
            code: `import Script from "next/script";

// Gợi ý: Lưu phần thân JS của mã Cookie Gate vào public/ws330-consent.js
// (hoặc dùng dangerouslySetInnerHTML nếu nhúng inline)
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <Script
          id="ws330-consent"
          src="/ws330-consent.js"
          strategy="beforeInteractive"
        />
        {children}

        {/* Ví dụ gắn tracker ở chế độ chờ (chỉ chạy sau khi khách bấm Đồng ý) */}
        <script
          type="text/plain"
          data-ws-category="marketing"
          src="https://connect.facebook.net/en_US/fbevents.js"
          async
        />
      </body>
    </html>
  );
}`,
          },
          {
            id: "nextjs-consent-hook",
            title: "2. React Hook useWebScanConsent() (Hydration-Safe)",
            filename: "hooks/useWebScanConsent.ts",
            language: "typescript",
            description:
              "Hook an toàn với SSR/Hydration lắng nghe trạng thái đồng ý hiện tại và sự kiện CustomEvent 'ws330:consent' theo thời gian thực.",
            code: `"use client";

import { useEffect, useState } from "react";

export interface WebScanConsentState {
  consentId?: string;
  version: string;
  domain: string;
  timestamp: string;
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  proofHash?: string;
}

declare global {
  interface Window {
    WebScanConsent?: {
      getConsent: () => WebScanConsentState | null;
      getLog: () => unknown[];
      openPreferences: () => void;
      onConsent: (cb: (state: WebScanConsentState) => void) => void;
    };
  }
}

export function useWebScanConsent() {
  const [consent, setConsent] = useState<WebScanConsentState | null>(null);

  useEffect(() => {
    const sync = (next: WebScanConsentState | null) => setConsent(next);
    if (window.WebScanConsent) {
      sync(window.WebScanConsent.getConsent());
    }

    const handleEvent = (ev: Event) => {
      const custom = ev as CustomEvent<WebScanConsentState>;
      if (custom.detail) sync(custom.detail);
    };

    window.addEventListener("ws330:consent", handleEvent);
    return () => window.removeEventListener("ws330:consent", handleEvent);
  }, []);

  return {
    consent,
    analyticsGranted: Boolean(consent?.analytics),
    marketingGranted: Boolean(consent?.marketing),
    openPreferences: () => window.WebScanConsent?.openPreferences(),
    getConsentLog: () => window.WebScanConsent?.getLog() ?? [],
  };
}`,
          },
        ],
      };
  }
}
