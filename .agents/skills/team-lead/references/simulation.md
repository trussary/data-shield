# Simulation: Harness, Briefs & Reports (DataShield VN)

Simulators catch semantic bugs, UX dead-ends, security edge cases, and legal copy mismatches that automated specs miss.

## Harness (`scripts/sim/browse.mjs`)

All simulators drive the frozen production build (`http://localhost:3300`, started once by the lead via `npx next start -p 3300`) through `node scripts/sim/browse.mjs`. Each `open` creates an isolated session with its own `localStorage`, cookies, and viewport (`desktop` `1440×900` or `mobile` `390×844`), and captures console errors + failed HTTP responses (`>= 400`).

```bash
B="node scripts/sim/browse.mjs"
$B --help
SID=$($B open --device desktop --base http://localhost:3300)
$B goto $SID /
$B text $SID
$B click $SID "Quét website"
$B screenshot $SID .team-lead/<slug>/artifacts/round-N/<sim-id>/step1.png
$B errors $SID
$B close $SID
```

- **Evidence directory:** `.team-lead/<slug>/artifacts/round-N/<sim-id>/` (gitignored).
- **Prefer `text` over `screenshot`** for navigation & state inspection (saves tokens); take screenshots when verifying layout/visuals or capturing proof of a bug/completed scenario.
- **Clean up:** Always call `$B close <sid>` when done.

## SIM-RULES.md template (copy into `<run>/SIM-RULES.md` in Round 0)

```markdown
# Shared Simulator Rules (DataShield VN)

- You test frozen commit `<sha>` (tag `tl/<slug>/r<N>`) at `http://localhost:3300`. Put the commit SHA at the top of your report.
- **Read-only:** Never edit code, commit, rebuild, or restart the server. Write only your report under `.team-lead/<slug>/round-N/sim/`.
- **External API & Side-Effect Guardrail:** Do NOT trigger live paid Gemini bulk calls, real Telegram notifications (`/api/notify-telegram`), or real SePay payments. Test API validation, error handling, and deterministic/fallback flows only.
- **Isolation:** Use only your own `browse.mjs` session ID. Close your session when done.
- **Evidence or it didn't happen:** Every completed scenario and every defect MUST cite a screenshot path or exact `browse.mjs` / `curl` command output.
- **Verify actions:** Check `$B text <sid>` or `$B errors <sid>` (and read screenshots you capture) before assuming a click or form submit worked.
- **Harness failure:** If the server is down or `browse.mjs` crashes, write that at the top of your report and stop immediately.
- **Final answer (≤ 100 words):** verdict, issue counts by severity, and your report path.
```

## Bug-hunt brief template

```markdown
# Round N · Bug-hunter <id>: <modules / journeys>

You are an adversarial QA & security tester for DataShield VN. Focus on defects, security gaps, legal-math bugs, and broken flows (ignore subjective taste unless it blocks a task).

Read `<run>/SIM-RULES.md` and `<run>/PLAYBOOK.md`.

## Coverage (in order)
1. Core journeys `<J…>` end-to-end on Desktop (`1440×900`) and Mobile (`390×844`).
2. Changes shipped this round: `<list from ledgers>`.
3. **DataShield VN Edge & Security Checklist:**
   - Empty, very long, and special-character inputs (`CÔNG TY TNHH L'AMOUR`, `<img src=x onerror=alert(1)>`).
   - API robustness: malformed JSON body, non-HTTP schemes (`ftp://`), trailing-dot SSRF (`http://localhost.:3300/`), double-submit, refresh & `localStorage` persistence.
   - Privacy & Compliance: PII masking completeness (CCCD 12 digits, VN phone, email, bank), SHA-256 hash chain verification, dynamic A05 60-day / DSAR 48h countdown dates.
   - Post-merge hygiene: legacy brand strings (`WebScan 330`, `dpia_vn_*`), dead links/buttons, Paywall toggle on/off behavior.
4. Repeat items to re-verify: `<Backlog IDs + original repro>`.

## Report
Write `<run>/round-N/sim/<id>.md` using the standard report format. Include exact console errors / failed HTTP status lines from `$B errors <sid>`.
```

## Real-user brief template

```markdown
# Round N · Persona <id>: <name>, <role>

You are <name>. <2–3 sentences: role in Vietnam SME/enterprise, tech comfort, device (`desktop` or `mobile`), patience, goal>. Stay strictly in character. You know nothing about the source code. If a task confuses you after 3 tries, stop and record why.

Read `<run>/SIM-RULES.md` and `<run>/PLAYBOOK.md`.

## Scenarios (goals, not step-by-step instructions)
1. <goal 1>
2. <goal 2>

## Report
Write `<run>/round-N/sim/<id>.md` using the standard report format, including scenario outcomes, UX friction, wishes ("why I need this"), and verdict (`SATISFIED` / `NOT SATISFIED` + top 3 changes).
```

## Standard report format

```markdown
# <sim-id> · round N · commit <sha> · mode BUG-HUNT|REAL-USER

## Verdict
`CLEAN` | `DEFECTS FOUND` (bug-hunt) or `SATISFIED` | `NOT SATISFIED` (real-user) — 1-line summary.

## Scenarios / Journeys
| ID | Scenario / Journey | Device | Result | Evidence | Notes |
|---|---|---|---|---|---|
| S1 | … | mobile 390×844 | PASS / DEGRADED / BLOCKED | `artifacts/.../s1.png` | … |

## Issues
| # | Severity | Module | Journey | Title & Repro (Expected vs Actual) | Evidence |
|---|---|---|---|---|---|
| 1 | blocker/major/minor | WebScan | J2 | … | `artifacts/...` or error log |

## UX Observations & Wishes (REAL-USER only)
- **W1:** <wish> — *Why I need this:* <reason>
- **Top 3 changes:** 1) … 2) … 3) …
```

## Default DataShield VN Personas (starter for `PERSONAS.md`)

1. **P1 — Minh (Chủ DN SME TMĐT, Mobile `390×844`, không rành luật):** Cần quét nhanh website bán hàng, hiểu doanh nghiệp đang vi phạm gì theo Nghị định 13, tạo nhanh hồ sơ DPIA và xuất DOCX.
2. **P2 — Lan (Pháp chế / DPO nội bộ, Desktop `1440×900`, kỹ tính):** Kiểm tra hạn nộp A05 60 ngày, rà soát rủi ro hợp đồng DPA, xử lý yêu cầu xóa dữ liệu DSAR 48h, kiểm chứng chứng chỉ Consent Vault SHA-256.
3. **P3 — Tuấn (CTO / Senior Dev, Desktop `1440×900`, thực dụng):** Tích hợp mã nhúng Cookie Banner (tên công ty có ký tự đặc biệt `'`), test PII Shield Proxy & File Sanitizer để chắc chắn không lọt CCCD/SĐT/email ra ngoài AI.
4. **P4 — Hùng (Luật sư vDPO / Vận hành, Desktop `1440×900`):** Kiểm tra luồng mở khóa Paywall / VietQR, xem link chia sẻ `/share/[id]`, và rà soát đơn hàng trên `/admin-queue`.
