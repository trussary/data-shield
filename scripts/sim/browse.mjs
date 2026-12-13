#!/usr/bin/env node
/**
 * DataShield VN — Lightweight isolated Playwright CLI for team-lead simulators.
 *
 * Each `open` spawns a detached local worker holding an isolated BrowserContext
 * (own localStorage, cookies, vi-VN locale, viewport) and records console/page/HTTP errors.
 *
 * Usage:
 *   B="node scripts/sim/browse.mjs"
 *   SID=$($B open --device desktop --base http://localhost:3300)
 *   $B goto $SID /
 *   $B text $SID
 *   $B click $SID "Quét website"
 *   $B fill $SID "input[placeholder*='domain']" "example.com"
 *   $B screenshot $SID .team-lead/demo/artifacts/round-0/bh-1/step1.png
 *   $B errors $SID
 *   $B close $SID
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const SESSION_DIR = path.resolve(process.cwd(), ".sim-sessions");
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};

function printHelp() {
  console.log(`DataShield VN Simulation CLI (scripts/sim/browse.mjs)

Commands:
  open [--device desktop|mobile] [--base http://localhost:3300]
      Start an isolated browser session and print its session id (<sid>).
  goto <sid> <path-or-url>
      Navigate to a path (relative to --base) or full URL.
  text <sid> [max-chars=6000]
      Print current URL, title, and visible text/interactive summary (token-efficient).
  click <sid> <text-or-selector> [--exact]
      Click a button/link/tab by visible text or CSS selector.
  fill <sid> <selector-or-placeholder> <value>
      Fill an input/textarea by CSS selector, label, or placeholder substring.
  press <sid> <key>
      Press a keyboard key (e.g. Enter, Escape, Tab).
  wait <sid> <ms>
      Wait for a short duration in milliseconds (max 15000).
  screenshot <sid> <output-path> [--full]
      Save a PNG screenshot and print its path.
  errors <sid>
      Print captured console errors, uncaught page errors, and HTTP >= 400 responses.
  clear-errors <sid>
      Clear captured error logs for the session.
  eval <sid> <js-expression>
      Evaluate a read-only JS expression in the page and print JSON result.
  list
      List active simulation sessions.
  close <sid>
      Close the browser session and clean up its worker.
  close-all
      Close every active simulation session.`);
}

function sessionFile(sid) {
  return path.join(SESSION_DIR, `${sid}.json`);
}

function readSession(sid) {
  const file = sessionFile(sid);
  if (!fs.existsSync(file)) {
    throw new Error(`Session "${sid}" not found. Run: node scripts/sim/browse.mjs list`);
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

async function sendCommand(port, payload) {
  const res = await fetch(`http://127.0.0.1:${port}/cmd`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Worker HTTP ${res.status}`);
  }
  return data;
}

async function runDaemon(sid, deviceName, base) {
  const { chromium } = await import("@playwright/test");
  const device = DEVICES[deviceName] || DEVICES.desktop;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: device.viewport,
    isMobile: device.isMobile,
    hasTouch: device.hasTouch,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);

  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`[console.error] ${msg.text()}`);
    }
  });
  page.on("pageerror", (err) => {
    errors.push(`[pageerror] ${err.message}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      errors.push(`[http ${res.status()}] ${res.request().method()} ${res.url()}`);
    }
  });

  let idleTimer = null;
  const shutdown = async () => {
    clearTimeout(idleTimer);
    try { await browser.close(); } catch {}
    try { fs.unlinkSync(sessionFile(sid)); } catch {}
    process.exit(0);
  };
  const bumpIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(shutdown, IDLE_TIMEOUT_MS);
  };
  bumpIdle();

  async function resolveTarget(query, exact = false) {
    const looksLikeSelector = /^[#.\[]|^(input|textarea|button|select|a|div|span|form|nav|main|section)\b|>>/.test(query);
    if (looksLikeSelector) {
      return page.locator(query).first();
    }
    const byRoleBtn = page.getByRole("button", { name: query, exact }).first();
    if (await byRoleBtn.count()) return byRoleBtn;
    const byRoleLink = page.getByRole("link", { name: query, exact }).first();
    if (await byRoleLink.count()) return byRoleLink;
    const byRoleTab = page.getByRole("tab", { name: query, exact }).first();
    if (await byRoleTab.count()) return byRoleTab;
    return page.getByText(query, { exact }).first();
  }

  async function resolveInput(query) {
    const looksLikeSelector = /^[#.\[]|^(input|textarea|select)\b|>>/.test(query);
    if (looksLikeSelector) return page.locator(query).first();
    const byLabel = page.getByLabel(query).first();
    if (await byLabel.count()) return byLabel;
    const byPlaceholder = page.getByPlaceholder(query).first();
    if (await byPlaceholder.count()) return byPlaceholder;
    return page.locator(`input[name="${query}"], textarea[name="${query}"]`).first();
  }

  const server = http.createServer(async (req, res) => {
    bumpIdle();
    if (req.method !== "POST" || req.url !== "/cmd") {
      res.writeHead(404);
      res.end();
      return;
    }

    let body = "";
    for await (const chunk of req) body += chunk;

    try {
      const cmd = JSON.parse(body);
      let out = "";

      switch (cmd.action) {
        case "goto": {
          const target = /^https?:\/\//i.test(cmd.url)
            ? cmd.url
            : new URL(cmd.url, base).toString();
          const resp = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 25_000 });
          await page.waitForTimeout(400);
          out = `OK ${resp ? resp.status() : 0} ${page.url()} | title: ${await page.title()}`;
          break;
        }
        case "text": {
          const maxChars = Math.min(Number(cmd.maxChars) || 6000, 20000);
          const info = await page.evaluate((limit) => {
            const text = (document.body?.innerText || "").replace(/\n{3,}/g, "\n\n").trim();
            const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
            const buttons = Array.from(document.querySelectorAll("button, a[href], [role='tab']"))
              .filter((el) => el.offsetParent !== null)
              .map((el) => (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " "))
              .filter(Boolean)
              .slice(0, 40);
            return {
              url: location.href,
              title: document.title,
              viewport: `${window.innerWidth}x${window.innerHeight}`,
              overflowX,
              buttons,
              text: text.slice(0, limit),
              truncated: text.length > limit,
            };
          }, maxChars);
          out = [
            `URL: ${info.url}`,
            `Title: ${info.title}`,
            `Viewport: ${info.viewport} | horizontalOverflow: ${info.overflowX}`,
            `Visible actions (${info.buttons.length}): ${info.buttons.join(" | ")}`,
            `--- PAGE TEXT${info.truncated ? " (truncated)" : ""} ---`,
            info.text,
          ].join("\n");
          break;
        }
        case "click": {
          const loc = await resolveTarget(cmd.target, Boolean(cmd.exact));
          await loc.scrollIntoViewIfNeeded();
          await loc.click({ timeout: 10_000 });
          await page.waitForTimeout(300);
          out = `CLICKED "${cmd.target}" -> ${page.url()}`;
          break;
        }
        case "fill": {
          const loc = await resolveInput(cmd.target);
          await loc.scrollIntoViewIfNeeded();
          await loc.fill(cmd.value, { timeout: 10_000 });
          out = `FILLED "${cmd.target}" (${cmd.value.length} chars)`;
          break;
        }
        case "press": {
          await page.keyboard.press(cmd.key);
          await page.waitForTimeout(200);
          out = `PRESSED "${cmd.key}"`;
          break;
        }
        case "wait": {
          const ms = Math.min(Math.max(Number(cmd.ms) || 500, 50), 15_000);
          await page.waitForTimeout(ms);
          out = `WAITED ${ms}ms`;
          break;
        }
        case "screenshot": {
          const outPath = path.resolve(process.cwd(), cmd.outPath);
          fs.mkdirSync(path.dirname(outPath), { recursive: true });
          await page.screenshot({ path: outPath, fullPage: Boolean(cmd.full) });
          out = `SCREENSHOT ${outPath}`;
          break;
        }
        case "errors": {
          out = errors.length ? errors.join("\n") : "(no console/page/http errors)";
          break;
        }
        case "clear-errors": {
          errors.length = 0;
          out = "CLEARED errors";
          break;
        }
        case "eval": {
          const result = await page.evaluate((expr) => {
            // eslint-disable-next-line no-eval
            return (0, eval)(`(${expr})`);
          }, cmd.expr);
          out = JSON.stringify(result, null, 2);
          break;
        }
        case "close": {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ ok: true, out: `CLOSED ${sid}` }));
          setImmediate(shutdown);
          return;
        }
        default:
          throw new Error(`Unknown action: ${cmd.action}`);
      }

      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, out }));
    } catch (err) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
    }
  });

  server.listen(0, "127.0.0.1", () => {
    const { port } = server.address();
    fs.mkdirSync(SESSION_DIR, { recursive: true });
    fs.writeFileSync(
      sessionFile(sid),
      JSON.stringify({ sid, pid: process.pid, port, device: deviceName, base, createdAt: new Date().toISOString() }, null, 2)
    );
  });

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args[0] === "--help" || args[0] === "-h") {
    printHelp();
    return;
  }

  if (args[0] === "--_daemon") {
    await runDaemon(args[1], args[2], args[3]);
    return;
  }

  const cmd = args[0];

  if (cmd === "open") {
    let device = "desktop";
    let base = `http://localhost:${process.env.E2E_PORT || 3300}`;
    for (let i = 1; i < args.length; i++) {
      if (args[i] === "--device" && args[i + 1]) device = args[++i];
      else if (args[i] === "--base" && args[i + 1]) base = args[++i];
    }
    if (!DEVICES[device]) {
      console.error(`Unknown device "${device}". Use "desktop" or "mobile".`);
      process.exit(1);
    }

    fs.mkdirSync(SESSION_DIR, { recursive: true });
    const sid = `s${crypto.randomBytes(3).toString("hex")}`;
    const child = spawn(process.execPath, [__filename, "--_daemon", sid, device, base], {
      detached: true,
      stdio: "ignore",
      cwd: process.cwd(),
      env: process.env,
    });
    child.unref();

    const file = sessionFile(sid);
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if (fs.existsSync(file)) {
        console.log(sid);
        return;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    console.error("Timed out starting browser session. Is Playwright Chromium installed?");
    process.exit(1);
  }

  if (cmd === "list") {
    if (!fs.existsSync(SESSION_DIR)) {
      console.log("(no active sessions)");
      return;
    }
    const files = fs.readdirSync(SESSION_DIR).filter((f) => f.endsWith(".json"));
    if (!files.length) {
      console.log("(no active sessions)");
      return;
    }
    for (const f of files) {
      const s = JSON.parse(fs.readFileSync(path.join(SESSION_DIR, f), "utf8"));
      console.log(`${s.sid}  ${s.device}  port=${s.port}  pid=${s.pid}  base=${s.base}  created=${s.createdAt}`);
    }
    return;
  }

  if (cmd === "close-all") {
    if (!fs.existsSync(SESSION_DIR)) return;
    const files = fs.readdirSync(SESSION_DIR).filter((f) => f.endsWith(".json"));
    for (const f of files) {
      const s = JSON.parse(fs.readFileSync(path.join(SESSION_DIR, f), "utf8"));
      try {
        await sendCommand(s.port, { action: "close" });
        console.log(`CLOSED ${s.sid}`);
      } catch {
        try { process.kill(s.pid); } catch {}
        try { fs.unlinkSync(path.join(SESSION_DIR, f)); } catch {}
        console.log(`CLEANED ${s.sid}`);
      }
    }
    return;
  }

  const sid = args[1];
  if (!sid) {
    console.error(`Missing <sid> for command "${cmd}". Run --help.`);
    process.exit(1);
  }

  const session = readSession(sid);
  let payload;
  switch (cmd) {
    case "goto":
      payload = { action: "goto", url: args[2] || "/" };
      break;
    case "text":
      payload = { action: "text", maxChars: args[2] };
      break;
    case "click":
      payload = { action: "click", target: args[2], exact: args.includes("--exact") };
      break;
    case "fill":
      payload = { action: "fill", target: args[2], value: args[3] ?? "" };
      break;
    case "press":
      payload = { action: "press", key: args[2] };
      break;
    case "wait":
      payload = { action: "wait", ms: args[2] };
      break;
    case "screenshot":
      payload = { action: "screenshot", outPath: args[2], full: args.includes("--full") };
      break;
    case "errors":
      payload = { action: "errors" };
      break;
    case "clear-errors":
      payload = { action: "clear-errors" };
      break;
    case "eval":
      payload = { action: "eval", expr: args.slice(2).join(" ") };
      break;
    case "close":
      payload = { action: "close" };
      break;
    default:
      console.error(`Unknown command "${cmd}". Run --help.`);
      process.exit(1);
  }

  const res = await sendCommand(session.port, payload);
  if (res.out) console.log(res.out);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
