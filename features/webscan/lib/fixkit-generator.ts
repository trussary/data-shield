import { escapeHtml } from "@/features/webscan/lib/formatters";

export interface CookieBannerTrackerItem {
  id: string;
  vendor: string;
  category: string;
  enabled: boolean;
}

export interface CookieBannerConfig {
  domain: string;
  companyName: string;
  policyUrl: string;
  position: "bottom-bar" | "bottom-right";
  theme: "obsidian" | "emerald" | "slate";
  enableGcmV2: boolean;
  enableAutoBlock: boolean;
  trackers: CookieBannerTrackerItem[];
}

export interface ConsentLogEntry {
  consentId: string;
  timestampUtc: string;
  domain: string;
  policyVersion: string;
  action: "Chỉ giữ thiết yếu" | "Lưu tùy chọn" | "Đồng ý tất cả";
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  proofHash: string;
}

export interface DsarPortalConfig {
  domain: string;
  companyName: string;
  dpoEmail: string;
  dpoPhone: string;
  slaHours: 48 | 72;
  webhookUrl: string;
}

const THEME_PALETTE: Record<
  CookieBannerConfig["theme"],
  { bg: string; accent: string; accentText: string; border: string }
> = {
  obsidian: {
    bg: "#121316",
    accent: "#121316",
    accentText: "#FFFFFF",
    border: "#2A2D34",
  },
  emerald: {
    bg: "#064E3B",
    accent: "#059669",
    accentText: "#FFFFFF",
    border: "#047857",
  },
  slate: {
    bg: "#1E293B",
    accent: "#334155",
    accentText: "#FFFFFF",
    border: "#475569",
  },
};

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/<\//g, "<\\/");
}

function computeProofHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h1 >>> 5) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${p1}${p2}`.slice(0, 12).toUpperCase();
}

export function createSandboxConsentLogEntry(params: {
  domain: string;
  action: ConsentLogEntry["action"];
  analytics: boolean;
  marketing: boolean;
  sequence: number;
}): ConsentLogEntry {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const timestampUtc = now.toISOString();
  const policyVersion = "ND356-2026.1";
  const domain = params.domain.trim() || "website.vn";
  const suffixSeed = `${domain}|${timestampUtc}|${params.action}|${params.sequence}`;
  const suffix = computeProofHashHex(suffixSeed).slice(0, 6);
  const consentId = `WS-${y}${m}${d}-${suffix}`;
  const proofHash = computeProofHashHex(
    `${consentId}|${timestampUtc}|${domain}|${policyVersion}|${params.analytics}|${params.marketing}`
  );

  return {
    consentId,
    timestampUtc,
    domain,
    policyVersion,
    action: params.action,
    necessary: true,
    analytics: params.analytics,
    marketing: params.marketing,
    proofHash,
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\r\n]/.test(safe) ? `"${safe}"` : safe;
}

export function exportConsentLogToCsv(entries: ConsentLogEntry[]): string {
  const header = [
    "Consent ID",
    "Thời gian (UTC)",
    "Tên miền",
    "Phiên bản Chính sách",
    "Hành động",
    "Thiết yếu",
    "Phân tích",
    "Quảng cáo",
    "Mã băm Bằng chứng",
  ];
  const rows = entries.map((e) => [
    e.consentId,
    e.timestampUtc,
    e.domain,
    e.policyVersion,
    e.action,
    e.necessary ? "Có" : "Không",
    e.analytics ? "Đồng ý" : "Từ chối",
    e.marketing ? "Đồng ý" : "Từ chối",
    e.proofHash,
  ]);
  const csvBody = [header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(","))
    .join("\r\n");
  return `\uFEFF${csvBody}`;
}

export function generateCookieConsentSnippet(config: CookieBannerConfig): string {
  const palette = THEME_PALETTE[config.theme] ?? THEME_PALETTE.obsidian;
  const domain = config.domain.trim() || "website.vn";
  const companyName = config.companyName.trim() || domain;
  const policyUrl = config.policyUrl.trim() || "/bao-ve-du-lieu-ca-nhan";
  const activeTrackers = config.trackers.filter((t) => t.enabled);
  const autoBlockEnabled = config.enableAutoBlock !== false;

  const gcmBlock = config.enableGcmV2
    ? `  // 1. Google Consent Mode v2: mặc định chặn toàn bộ lưu trữ quảng cáo & phân tích trước opt-in
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag("consent", "default", {
    ad_storage: "denied",
    analytics_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    wait_for_update: 500
  });`
    : `  // Google Consent Mode v2 đang tắt trong cấu hình`;

  const gcmUpdateBlock = config.enableGcmV2
    ? `      if (typeof window.gtag === "function") {
        window.gtag("consent", "update", {
          ad_storage: state.marketing ? "granted" : "denied",
          ad_user_data: state.marketing ? "granted" : "denied",
          ad_personalization: state.marketing ? "granted" : "denied",
          analytics_storage: state.analytics ? "granted" : "denied"
        });
      }`
    : "";

  const autoBlockBlock = autoBlockEnabled
    ? `  // 2. Auto-Blocking Script Gate v2 (Deferred text/plain + MutationObserver chặn tracker chưa opt-in)
  var TRACKER_RULES = [
    { category: "marketing", pattern: /connect\\.facebook\\.net|analytics\\.tiktok\\.com|googleadservices\\.com|doubleclick\\.net/i },
    { category: "analytics", pattern: /static\\.hotjar\\.com|clarity\\.ms/i }
  ];
  var pendingBlockedScripts = [];

  function isCategoryGranted(cat, state) {
    if (!state) return false;
    if (cat === "marketing") return Boolean(state.marketing);
    if (cat === "analytics") return Boolean(state.analytics);
    return true;
  }

  function detectTrackerCategory(src) {
    if (!src) return null;
    for (var i = 0; i < TRACKER_RULES.length; i++) {
      if (TRACKER_RULES[i].pattern.test(src)) return TRACKER_RULES[i].category;
    }
    return null;
  }

  function activateDeferredScripts(state) {
    var nodes = document.querySelectorAll('script[type="text/plain"][data-ws-category]');
    for (var i = 0; i < nodes.length; i++) {
      var orig = nodes[i];
      var cat = (orig.getAttribute("data-ws-category") || "").toLowerCase();
      if (orig.getAttribute("data-ws-loaded") === "1" || !isCategoryGranted(cat, state)) continue;
      orig.setAttribute("data-ws-loaded", "1");
      var exec = document.createElement("script");
      exec.type = "text/javascript";
      exec.setAttribute("data-ws-allowed", "1");
      if (orig.id) exec.id = orig.id;
      if (orig.src) {
        exec.src = orig.src;
        exec.async = orig.async;
        exec.defer = orig.defer;
      } else {
        exec.textContent = orig.textContent || "";
      }
      if (orig.parentNode) {
        orig.parentNode.insertBefore(exec, orig.nextSibling);
      } else {
        document.head.appendChild(exec);
      }
    }

    var remaining = [];
    for (var j = 0; j < pendingBlockedScripts.length; j++) {
      var item = pendingBlockedScripts[j];
      if (isCategoryGranted(item.category, state)) {
        var replay = document.createElement("script");
        replay.type = "text/javascript";
        replay.setAttribute("data-ws-allowed", "1");
        replay.src = item.src;
        replay.async = item.async;
        replay.defer = item.defer;
        document.head.appendChild(replay);
      } else {
        remaining.push(item);
      }
    }
    pendingBlockedScripts = remaining;
  }

  if (typeof MutationObserver === "function") {
    var wsObserver = new MutationObserver(function (mutations) {
      var currentConsent = readConsent();
      for (var m = 0; m < mutations.length; m++) {
        var added = mutations[m].addedNodes;
        for (var n = 0; n < added.length; n++) {
          var node = added[n];
          if (!node || node.tagName !== "SCRIPT") continue;
          if (node.getAttribute("data-ws-allowed") === "1" || node.type === "text/plain" || node.type === "javascript/blocked") continue;
          var cat = detectTrackerCategory(node.src || "");
          if (cat && !isCategoryGranted(cat, currentConsent)) {
            node.type = "javascript/blocked";
            node.setAttribute("data-ws-blocked-category", cat);
            pendingBlockedScripts.push({
              src: node.src,
              category: cat,
              async: Boolean(node.async),
              defer: Boolean(node.defer)
            });
            if (node.parentNode) node.parentNode.removeChild(node);
          }
        }
      }
    });
    wsObserver.observe(document.documentElement || document, { childList: true, subtree: true });
  }`
    : `  // Auto-Blocking Script Gate đang tắt trong cấu hình
  function activateDeferredScripts() {}`;

  const posCss =
    config.position === "bottom-right"
      ? "position:fixed;right:16px;bottom:16px;max-width:420px;width:calc(100vw - 32px);border-radius:12px;"
      : "position:fixed;left:0;right:0;bottom:0;border-top:1px solid #E5E5E2;";

  return `<!-- WebScan 330 Cookie Consent Banner & Auto-Blocking Script Gate v2 (Chuẩn Luật 91/2025 & NĐ 356/2025) -->
<script>
(function () {
  var STORAGE_KEY = "ws330_consent_v1";
  var LOG_STORAGE_KEY = "ws330_consent_log_v1";
  var MAX_LOG_ENTRIES = 50;
  var CONFIG = ${safeJsonForScript({
    domain,
    companyName,
    policyUrl,
    position: config.position,
    theme: config.theme,
    autoBlock: autoBlockEnabled,
    trackers: activeTrackers.map((t) => ({
      id: t.id,
      vendor: t.vendor,
      category: t.category,
    })),
  })};

${gcmBlock}

  var listeners = [];

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function readConsentLog() {
    try {
      var raw = window.localStorage.getItem(LOG_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function hashProof(str) {
    var h1 = 0x811c9dc5;
    var h2 = 0x9e3779b9;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + ((h1 >>> 5) & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0")).slice(0, 12).toUpperCase();
  }

  function genConsentId(tsIso) {
    var d = new Date(tsIso);
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1).padStart(2, "0");
    var day = String(d.getUTCDate()).padStart(2, "0");
    var rand = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, "X");
    return "WS-" + y + m + day + "-" + rand;
  }

${autoBlockBlock}

  function appendConsentLog(state) {
    try {
      var list = readConsentLog();
      list.unshift({
        consentId: state.consentId,
        timestampUtc: state.timestamp,
        domain: state.domain,
        policyVersion: state.version,
        action: state.action || "Lưu tùy chọn",
        necessary: true,
        analytics: Boolean(state.analytics),
        marketing: Boolean(state.marketing),
        proofHash: state.proofHash
      });
      window.localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_LOG_ENTRIES)));
    } catch (e) {}
  }

  function applyConsent(state, persistToLog) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
    if (persistToLog) {
      appendConsentLog(state);
    }
${gcmUpdateBlock}
    if (typeof window.fbq === "function") {
      window.fbq("consent", state.marketing ? "grant" : "revoke");
    }
    activateDeferredScripts(state);
    listeners.forEach(function (cb) {
      try { cb(state); } catch (e) {}
    });
    window.dispatchEvent(new CustomEvent("ws330:consent", { detail: state }));
  }

  function buildRecord(analytics, marketing, actionLabel) {
    var ts = new Date().toISOString();
    var consentId = genConsentId(ts);
    var version = "ND356-2026.1";
    var proofHash = hashProof(consentId + "|" + ts + "|" + CONFIG.domain + "|" + version + "|" + Boolean(analytics) + "|" + Boolean(marketing));
    return {
      consentId: consentId,
      version: version,
      domain: CONFIG.domain,
      timestamp: ts,
      action: actionLabel,
      necessary: true,
      analytics: Boolean(analytics),
      marketing: Boolean(marketing),
      proofHash: proofHash,
      trackers: CONFIG.trackers.map(function (t) {
        var isAds = /quảng cáo/i.test(t.category);
        return {
          vendor: t.vendor,
          category: t.category,
          status: isAds ? (marketing ? "granted" : "blocked") : (analytics ? "granted" : "blocked")
        };
      })
    };
  }

  function removeBanner() {
    var existing = document.getElementById("ws330-cookie-banner");
    if (existing) existing.remove();
  }

  function renderBanner() {
    removeBanner();
    var current = readConsent() || { analytics: false, marketing: false };
    var wrap = document.createElement("aside");
    wrap.id = "ws330-cookie-banner";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-label", "Tùy chọn Cookie và Dữ liệu cá nhân");
    wrap.setAttribute("style", "${posCss}z-index:2147483640;background:#FFFFFF;color:#121316;box-shadow:0 16px 40px rgba(18,19,22,0.16);border:1px solid #E5E5E2;font-family:system-ui,-apple-system,sans-serif;padding:18px 20px;line-height:1.5;");

    var inner = document.createElement("div");
    inner.setAttribute("style", "max-width:1120px;margin:0 auto;");

    var title = document.createElement("div");
    title.setAttribute("style", "font-size:14px;font-weight:700;margin-bottom:4px;");
    title.textContent = "Quản lý Cookie & Dữ liệu Cá nhân — " + CONFIG.companyName;

    var desc = document.createElement("p");
    desc.setAttribute("style", "font-size:12px;color:#4B5059;margin:0 0 12px;");
    desc.textContent = "Theo Luật 91/2025/QH15 & NĐ 356/2025, các kịch bản phân tích và quảng cáo chỉ được kích hoạt khi bạn chủ động đồng ý. ";
    var link = document.createElement("a");
    link.href = CONFIG.policyUrl;
    link.textContent = "Xem Thông báo BVDLCN";
    link.setAttribute("style", "color:${palette.accent};font-weight:600;text-decoration:underline;");
    desc.appendChild(link);

    var prefsBox = document.createElement("div");
    prefsBox.id = "ws330-prefs";
    prefsBox.setAttribute("style", "display:none;background:#F6F6F4;border:1px solid #E5E5E2;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12px;");
    prefsBox.innerHTML =
      '<label style="display:flex;align-items:center;gap:8px;margin-bottom:6px;opacity:0.75;"><input type="checkbox" checked disabled /> <strong>Cookie thiết yếu</strong> (Luôn bật để duy trì phiên)</label>' +
      '<label style="display:flex;align-items:center;gap:8px;margin-bottom:6px;cursor:pointer;"><input id="ws330-opt-analytics" type="checkbox" ' + (current.analytics ? "checked" : "") + ' /> <strong>Phân tích & Đo lường</strong> (GA4, Clarity, Hotjar...)</label>' +
      '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="ws330-opt-marketing" type="checkbox" ' + (current.marketing ? "checked" : "") + ' /> <strong>Quảng cáo & Tiếp thị lại</strong> (Meta Pixel, TikTok, Google Ads...)</label>';

    var actions = document.createElement("div");
    actions.setAttribute("style", "display:flex;flex-wrap:wrap;gap:8px;align-items:center;");

    function makeBtn(label, primary) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.setAttribute(
        "style",
        primary
          ? "background:${palette.accent};color:${palette.accentText};border:1px solid ${palette.border};border-radius:6px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;"
          : "background:#FFFFFF;color:#121316;border:1px solid #D4D4CE;border-radius:6px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;"
      );
      return btn;
    }

    var rejectBtn = makeBtn("Chỉ giữ thiết yếu", false);
    var customBtn = makeBtn("Tùy chỉnh", false);
    var saveBtn = makeBtn("Lưu tùy chọn", true);
    saveBtn.style.display = "none";
    var acceptBtn = makeBtn("Đồng ý tất cả", true);

    rejectBtn.onclick = function () {
      applyConsent(buildRecord(false, false, "Chỉ giữ thiết yếu"), true);
      removeBanner();
    };
    customBtn.onclick = function () {
      var open = prefsBox.style.display === "block";
      prefsBox.style.display = open ? "none" : "block";
      saveBtn.style.display = open ? "none" : "inline-block";
    };
    saveBtn.onclick = function () {
      var a = document.getElementById("ws330-opt-analytics");
      var m = document.getElementById("ws330-opt-marketing");
      applyConsent(buildRecord(a && a.checked, m && m.checked, "Lưu tùy chọn"), true);
      removeBanner();
    };
    acceptBtn.onclick = function () {
      applyConsent(buildRecord(true, true, "Đồng ý tất cả"), true);
      removeBanner();
    };

    actions.appendChild(rejectBtn);
    actions.appendChild(customBtn);
    actions.appendChild(saveBtn);
    actions.appendChild(acceptBtn);

    inner.appendChild(title);
    inner.appendChild(desc);
    inner.appendChild(prefsBox);
    inner.appendChild(actions);
    wrap.appendChild(inner);
    document.body.appendChild(wrap);
  }

  window.WebScanConsent = {
    getConsent: readConsent,
    getLog: readConsentLog,
    openPreferences: renderBanner,
    onConsent: function (cb) {
      if (typeof cb !== "function") return;
      listeners.push(cb);
      var existing = readConsent();
      if (existing) {
        try { cb(existing); } catch (e) {}
      }
    }
  };

  var existing = readConsent();
  if (existing) {
    applyConsent(existing, false);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderBanner);
  } else {
    renderBanner();
  }
})();
</script>`;
}

export const DSAR_REQUEST_TYPES = [
  {
    id: "withdraw_marketing",
    label: "Rút lại sự đồng ý nhận tin quảng cáo / tiếp thị",
    legalRef: "Điều 10 Luật 91/2025",
  },
  {
    id: "erase_data",
    label: "Yêu cầu xóa vĩnh viễn dữ liệu cá nhân",
    legalRef: "Điều 10 & Điều 12 NĐ 356",
  },
  {
    id: "access_copy",
    label: "Truy cập & nhận bản sao dữ liệu cá nhân đang lưu trữ",
    legalRef: "Điều 4 Luật 91/2025",
  },
  {
    id: "rectify_data",
    label: "Chỉnh sửa / cập nhật dữ liệu cá nhân chưa chính xác",
    legalRef: "Điều 4 Luật 91/2025",
  },
  {
    id: "object_ai",
    label: "Phản đối xử lý tự động / phân tích bằng AI",
    legalRef: "Điều 21 Luật 91/2025 & Điều 10 NĐ 356",
  },
] as const;

export function generateDsarPortalHtml(config: DsarPortalConfig): string {
  const domain = config.domain.trim() || "website.vn";
  const company = config.companyName.trim() || domain;
  const dpoEmail = config.dpoEmail.trim() || `dpo@${domain}`;
  const dpoPhone = config.dpoPhone.trim() || "1900-xxxx";
  const slaHours = config.slaHours;
  const webhookUrl = config.webhookUrl.trim();

  const optionsHtml = DSAR_REQUEST_TYPES.map(
    (t) =>
      `        <label class="option-row"><input type="radio" name="requestType" value="${escapeHtml(
        t.label
      )}" required /><span><strong>${escapeHtml(
        t.label
      )}</strong> <small>(${escapeHtml(t.legalRef)})</small></span></label>`
  ).join("\n");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cổng Yêu cầu Quyền Dữ liệu Cá nhân (${slaHours}h) — ${escapeHtml(company)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px 16px; background: #F6F6F4; color: #121316; font-family: "Be Vietnam Pro", system-ui, -apple-system, sans-serif; line-height: 1.55; }
    .card { max-width: 680px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E2; border-radius: 12px; overflow: hidden; box-shadow: 0 8px 24px rgba(18,19,22,0.05); }
    .head { background: #121316; color: #FFFFFF; padding: 24px 28px; }
    .tag { display: inline-block; font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.04em; background: rgba(255,255,255,0.12); padding: 3px 8px; border-radius: 99px; margin-bottom: 10px; }
    h1 { margin: 0 0 6px; font-size: 20px; letter-spacing: -0.02em; }
    .sub { margin: 0; font-size: 13px; color: rgba(255,255,255,0.78); }
    form { padding: 24px 28px; }
    .field { margin-bottom: 16px; }
    label.lbl { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input[type="text"], input[type="email"], input[type="tel"], textarea { width: 100%; border: 1px solid #D4D4CE; border-radius: 8px; padding: 10px 12px; font-size: 14px; background: #FAFAF9; color: #121316; }
    input:focus, textarea:focus { outline: 2px solid #121316; background: #FFFFFF; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    @media (max-width: 600px) { .grid2 { grid-template-columns: 1fr; } }
    .option-row { display: flex; align-items: flex-start; gap: 10px; border: 1px solid #E5E5E2; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; cursor: pointer; font-size: 13px; background: #FAFAF9; }
    .option-row:hover { border-color: #121316; }
    .option-row small { color: #737882; font-family: ui-monospace, monospace; font-size: 11px; }
    .btn { width: 100%; background: #121316; color: #FFFFFF; border: none; border-radius: 8px; padding: 12px 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .btn:hover { background: #23262C; }
    .receipt { display: none; margin: 24px 28px; border: 1px solid rgba(5,150,105,0.35); background: #ECFDF5; border-radius: 10px; padding: 18px; }
    .receipt h2 { margin: 0 0 8px; font-size: 16px; color: #059669; }
    .receipt code { font-family: ui-monospace, monospace; font-weight: 700; background: #FFFFFF; padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(5,150,105,0.25); }
    .foot { border-top: 1px solid #E5E5E2; padding: 14px 28px; background: #FAFAF9; font-size: 12px; color: #4B5059; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
  </style>
</head>
<body>
  <main class="card">
    <header class="head">
      <div class="tag">CỔNG DSAR · CAM KẾT XỬ LÝ TRONG ${slaHours} GIỜ · NĐ 356/2025</div>
      <h1>Yêu cầu Thực hiện Quyền Dữ liệu Cá nhân</h1>
      <p class="sub">${escapeHtml(company)} (${escapeHtml(domain)}) — Tiếp nhận &amp; phản hồi theo Luật 91/2025/QH15.</p>
    </header>

    <div id="dsar-receipt" class="receipt" role="status" aria-live="polite">
      <h2>Đã ghi nhận yêu cầu quyền dữ liệu cá nhân</h2>
      <p style="margin:0 0 8px;font-size:13px;">Mã biên nhận của bạn: <code id="receipt-code"></code></p>
      <p id="receipt-detail" style="margin:0;font-size:12px;color:#121316;"></p>
    </div>

    <form id="dsar-form">
      <fieldset style="border:none;padding:0;margin:0 0 16px;">
        <legend class="lbl">1. Chọn loại yêu cầu theo Luật 91/2025/QH15</legend>
${optionsHtml}
      </fieldset>

      <div class="grid2">
        <div class="field">
          <label class="lbl" for="dsar-name">Họ và tên Chủ thể dữ liệu *</label>
          <input id="dsar-name" name="fullName" type="text" required placeholder="Nguyễn Văn A" />
        </div>
        <div class="field">
          <label class="lbl" for="dsar-phone">Số điện thoại đã đăng ký *</label>
          <input id="dsar-phone" name="phone" type="tel" required placeholder="09xx xxx xxx" />
        </div>
      </div>

      <div class="field">
        <label class="lbl" for="dsar-email">Email nhận kết quả xử lý *</label>
        <input id="dsar-email" name="email" type="email" required placeholder="ten@domain.vn" />
      </div>

      <div class="field">
        <label class="lbl" for="dsar-note">Thông tin bổ sung (Mã đơn hàng, tài khoản hoặc phạm vi cần xóa)</label>
        <textarea id="dsar-note" name="note" rows="3" placeholder="Mô tả ngắn gọn yêu cầu của bạn..."></textarea>
      </div>

      <div class="field">
        <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:#4B5059;cursor:pointer;">
          <input type="checkbox" required style="margin-top:3px;" />
          <span>Tôi xác nhận mình là chủ thể dữ liệu (hoặc người đại diện hợp pháp) và chịu trách nhiệm về tính xác thực của yêu cầu này.</span>
        </label>
      </div>

      <button class="btn" type="submit">Gửi Yêu cầu Quyền Dữ liệu (Cam kết ${slaHours}h)</button>
    </form>

    <footer class="foot">
      <span>Đầu mối DPO: <strong>${escapeHtml(dpoEmail)}</strong> · Hotline: <strong>${escapeHtml(dpoPhone)}</strong></span>
      <span>SLA pháp định: tối đa ${slaHours} giờ làm việc</span>
    </footer>
  </main>

  <script>
    (function () {
      var WEBHOOK_URL = ${safeJsonForScript(webhookUrl)};
      var DPO_EMAIL = ${safeJsonForScript(dpoEmail)};
      var DOMAIN = ${safeJsonForScript(domain)};
      var SLA_HOURS = ${slaHours};

      function genReceiptId() {
        var now = new Date();
        var y = now.getFullYear();
        var m = String(now.getMonth() + 1).padStart(2, "0");
        var d = String(now.getDate()).padStart(2, "0");
        var rand = Math.random().toString(36).slice(2, 6).toUpperCase();
        return "DSAR-" + y + m + d + "-" + rand;
      }

      document.getElementById("dsar-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var receiptId = genReceiptId();
        var payload = {
          receiptId: receiptId,
          domain: DOMAIN,
          slaHours: SLA_HOURS,
          submittedAt: new Date().toISOString(),
          requestType: String(fd.get("requestType") || ""),
          fullName: String(fd.get("fullName") || ""),
          phone: String(fd.get("phone") || ""),
          email: String(fd.get("email") || ""),
          note: String(fd.get("note") || "")
        };

        document.getElementById("receipt-code").textContent = receiptId;
        document.getElementById("receipt-detail").textContent =
          "Bộ phận DPO (" + DPO_EMAIL + ") sẽ hoàn tất xử lý yêu cầu '" + payload.requestType + "' trong vòng " + SLA_HOURS + " giờ kể từ " + new Date().toLocaleString("vi-VN") + ".";
        document.getElementById("dsar-receipt").style.display = "block";

        if (WEBHOOK_URL) {
          fetch(WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          }).catch(function () {});
        } else {
          var subject = encodeURIComponent("[" + receiptId + "] Yêu cầu DSAR (" + SLA_HOURS + "h) - " + DOMAIN);
          var body = encodeURIComponent(
            "Mã biên nhận: " + receiptId + "\\n" +
            "Loại yêu cầu: " + payload.requestType + "\\n" +
            "Họ tên: " + payload.fullName + "\\n" +
            "SĐT: " + payload.phone + "\\n" +
            "Email: " + payload.email + "\\n" +
            "Ghi chú: " + payload.note
          );
          window.location.href = "mailto:" + DPO_EMAIL + "?subject=" + subject + "&body=" + body;
        }
      });
    })();
  </script>
</body>
</html>`;
}
