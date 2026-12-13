# Triage: Decisions & Local Backlog

Triage turns simulator evidence into the next round's tracks.

## TRIAGE.md template

```markdown
# Triage · round N · commit <sha> · reports: <list>

## Health
| Signal | Last round | This round |
|---|---|---|
| Journeys (`NOT BUILT` / `BLOCKED` / `DEGRADED` / `PASS`) | … | J2 BLOCKED (bh-1 #2, confirmed) |
| `B` (confirmed blockers) / `M` (majors) | | |
| `New` / `Rate` (`New ÷ items shipped`) | | |
| `R` (repeats) / `G` (regressions) | | |
| `Concentration` (largest cluster share) | | |
| `Friction` | | |

→ **Health: BROKEN | SHAKY | HEALTHY.** Next round: implement `<mode>`, simulate `<mode>`. <1 line reasoning>

## Clusters (by root cause)
### C1 <root cause in plain words> · <module> · max severity · journeys
| Backlog ID | From | Severity | Repeat? | Decision | Note |
|---|---|---|---|---|---|
| DS-012 | bh-1 #2, p2 #4 | blocker | R (r2) | FIX | Date hardcode still in 2nd component |
→ Track T1, owned paths: `lib/compliance-engine.ts`, …

## Feature & UX proposals
| Backlog ID | Item | From | Decision | Reason (VISION principle) |
|---|---|---|---|---|
| DS-015 | Quick scan sample button | p1 #W1 | ADD | Zero-friction SME onboarding |
| DS-016 | Custom PDF watermark | p2 #W2 | LATER | Revisit after core J1–J6 pass |

## Closed without change
| Item | Why (evidence) |

## Process notes for Retro
- <e.g., 2 simulators hit live Gemini fallback warning; document mock response in PLAYBOOK.md>
```

## Local BACKLOG.md format

Maintain `.team-lead/<slug>/BACKLOG.md` as the single source of truth (no GitHub Issues overhead):

```markdown
# Backlog · <slug>

| ID | Kind | Module | Journey | Severity | Decision | Status | Seen in | Summary & Repro / Source |
|---|---|---|---|---|---|---|---|---|
| DS-001 | bug | WebScan | J2 | blocker | FIX | OPEN | r0 | SSRF bypass via trailing dot `localhost.` (`round-0/sim/bh-1.md#1`) |
| DS-002 | enhancement | DPIA | J3 | medium | ADD | DONE (r1) | r0 | Unified dynamic date helper (`tl/slug/r1`) |
| DS-003 | enhancement | Shell | J1 | low | LATER | OPEN | r1 | Dark mode toggle |
```

**Status lifecycle:**
- `OPEN` → `IN_PROGRESS (rN)` → `DONE (rN)` (only after fix is in a frozen tag `tl/<slug>/r<N>` that passed verification/bug-hunt).
- `NO` / `WON'T FIX` → `CLOSED (rN)` with 1-line reason in `DECISIONS.md`.
- `LATER` → stays `OPEN` until core journeys pass.

## Clustering heuristics

Group by **why it broke**, not where it appeared:
- Same legal/compliance rule computed in two places (e.g., A05 60-day deadline, score calculation).
- Same input sanitization gap (SSRF, XSS in generated embed snippet, unescaped CSV/DOCX export).
- Same post-merge leftover (old repo names, dead buttons, mismatched `localStorage` keys).
- Same responsive breakpoint issue (`390×844` mobile overflow / clipped modal).
- Same API error-handling pattern (returning `502` on client `400` invalid JSON).

## Closure bar

An item closes as `DONE` only with a commit SHA and a passing test, or `VERIFIED-OK` with evidence on the frozen build. Never close without proof.
