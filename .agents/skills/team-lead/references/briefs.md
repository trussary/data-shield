# Brief Templates: Implementer & Scout

Write each brief to `round-N/briefs/<id>.md`. Keep the `invoke_subagent` prompt to 2 lines:

```text
You are <role> <id> in round N of a team-lead run. Read and follow <path to brief>.
Answer in under 150 words when done.
```

Shared rules live once per run in `<run>/RULES.md` (implementers) and `<run>/SIM-RULES.md` (simulators). To steer a running agent mid-round, call `send_message` with its `conversationId` AND append a dated note under `## Lead notes` in its brief.

---

## Implementer brief template

```markdown
# Round N · Track <id>: <one-line goal>

You are an implementer on DataShield VN. The team lead made the product decisions in this brief; implement them as written.
Read first: `<run>/VISION.md`, `<run>/PLAYBOOK.md`, `<run>/RULES.md`.

## Items
| Backlog ID | Kind | What | Decision & Acceptance (user-visible) | Source (report / screenshot) |
|---|---|---|---|---|
| DS-001 | bug / feature / polish / refactor | … | … | … |

## Owned paths
- `<module paths>`, `<e2e spec paths>` (you may read anything in the repo)
- Hotspots owned by other tracks: `<file → track>`. If you need a change there, log a `REQUEST` row in your ledger and continue with other items.
- Do not edit outside your owned paths unless unavoidable; list any such edit in your final answer.

## Required tests
- Unit test for pure logic/compliance/security rules changed (if applicable)
- Targeted Playwright E2E assertions (text/role/bounding-box) for your module at `1440×900` and `390×844`

## Ledger
`<run>/round-N/ledgers/<id>.md` — update after EVERY item:
| item | status | commit | test | notes |

## Lead notes
(empty; the lead appends dated steering notes here)
```

---

## RULES.md template (copy into `<run>/RULES.md` in Round 0)

```markdown
# How Implementers Work on DataShield VN

- **Reproduce first.** Replicate the reporter's exact path (preset, viewport, input) before fixing. "VERIFIED-OK" requires concrete evidence (test output or screenshot path).
- **Fix the class, not the instance.** Search for the same bug pattern across all 8 modules and fix sibling occurrences within your owned paths (or log a `REQUEST` if in another track's paths).
- **DataShield VN Security & Legal Gates (mandatory):**
  1. **SSRF / URL input:** Normalize hostnames (strip trailing dots, lowercase, check scheme `http:`/`https:` before prepending, block private/loopback IPs). Return `400` on invalid client input/JSON, never `502`/`500`.
  2. **Generated code & exports (Cookie Banner, A4 HTML, DOCX):** Always escape HTML/JS (`JSON.stringify` + HTML escaping) when interpolating user input (e.g. company names with `'` or `<script>`).
  3. **PII & Crypto:** Never leak raw CCCD/phone/email/bank numbers past PII Shield maskers. Preserve SHA-256 hash chain integrity in Consent Vault.
  4. **Dynamic Dates & Legal Accuracy:** Never hardcode "today" dates for A05 60-day deadlines or DSAR 48h SLAs; use one shared date source.
  5. **Post-merge Brand Hygiene:** Use unified **DataShield VN** branding and `datashield_*` keys; never leave legacy names (`WebScan 330`, `dpia_vn_consent_v1`) or dead buttons.
  6. **No live paid APIs in tests:** Never call live Gemini (`@google/genai`), live Telegram, or live SePay in automated tests; use deterministic fallback/mock paths.
- **Responsive check:** Every UI change must work cleanly on Desktop (`1440×900`) and Mobile (`390×844`) with zero horizontal overflow or clipped dialogs.
- **Targeted tests only:** Run `npx tsc --noEmit` (noting only errors in your paths) and targeted Playwright specs (`E2E_PORT=3300 npx playwright test <your-spec>`). The lead runs the full build + full E2E suite at integration.
- **Path-scoped Git commits:** Commit ONLY your owned paths: `git commit -m "<module>: <summary>" -- <paths>`. Never `git add -A`, never stash/reset/rebase, never touch `BASELINE.md` files, and never push.
- **Product decisions belong to the lead:** Log missing decisions as `QUESTION` and ideas as `PROPOSAL` in your ledger; keep working on other items.
- **Don't spin:** If the same approach fails 3 times or an external/shared blocker hits you, log `BLOCKED` with what you tried and move on.
- **Ledger statuses:** `DONE` | `VERIFIED-OK` | `BLOCKED` | `WON'T FIX` | `REQUEST` | `QUESTION` | `PROPOSAL`.
- **Final answer (≤ 150 words):** status counts, blocked items, any out-of-scope edits, commit SHAs, and decisions needed.
```

---

## Scout brief template

```markdown
# Round N · Scout <id>: <question or subsystem>

You are a read-only research scout on DataShield VN. Do NOT edit application code or commit. Write only your report to `<run>/round-N/scout-<id>.md`.

## Question
<what to investigate: root cause of repeat bug DS-..., security audit of module X, or HARDEN refactor plan>

## What to deliver
1. Root cause backed by exact `file:line` references and command output.
2. All places in the codebase that share the same pattern or duplicate the rule.
3. Concrete fix or refactor plan in safe order (characterization tests → change → cleanup → invariant tests), listing every file touched and any hotspot conflicts.
```
