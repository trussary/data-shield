# Modes: Measuring Health and Switching

Modes keep the team solving the right class of problem. Building features on broken journeys multiplies defects; patching symptoms in a tangled subsystem creates repeat bugs. Measure first, then switch.

## Signals (compute at every triage)

| Signal | Definition |
|---|---|
| Journey status | Per journey in `VISION.md`: `NOT BUILT`, `PASS`, `DEGRADED` (workaround or major friction), or `BLOCKED`. A built journey takes the worst *confirmed* status. |
| `B` | Confirmed open blockers on built journeys (includes Critical security/PII/SSRF/XSS bugs). |
| `M` | Open majors on built journeys (includes High legal-accuracy or functional bugs). |
| `New` | Distinct new defects found in this round's simulation after dedup (excluding repeats). |
| `Rate` | `New ÷ items shipped` in the tested round (undefined for r0 baseline). |
| `R` | Repeats: items marked fixed in an earlier round and seen again. |
| `G` | Regressions: things that passed last round and broke now. |
| `Concentration` | Share of this round's defects in the largest subsystem or root-cause cluster. |
| `Friction` | Implementer ledgers/retros flagging the same file/module as hard to change or overrunning. |

- **`NOT BUILT` journeys never count as defects.** They are feature backlog.
- **Confirm every blocker before flipping mode.** One simulator fumbling a working UI must not trigger `STABILISE`. Verify unclear single-report blockers yourself first.

## Classification

- **BROKEN:** Any built journey is `BLOCKED`, or `B ≥ 1`.
- **SHAKY** (from round 2 onward):
  - `New` rose vs last round **and** `Rate` rose, with `New ≥ 5`; OR
  - `New` rose 2 rounds in a row; OR
  - `R ≥ 2` or `G ≥ 2`; OR
  - `Concentration ≥ 40%` with ≥ 5 defects, or ≥ 3 defects share one root-cause class (e.g. date calculation duplicated across modules, unescaped user input in generated code); OR
  - `Friction` reported in the same module twice.
- **HEALTHY:** No built journey `BLOCKED`, `B = 0`, `M ≤ 2`, zero repeat majors, and not `SHAKY`.

Whenever you deviate from thresholds due to context (e.g. 1 critical PII leak outweighs a low count), record one line explaining why.

## Health → Modes

| Health | Implement step | Simulate step |
|---|---|---|
| **BROKEN** only | **STABILISE** (blockers first; spare slots may build independent `NOT BUILT` journeys) | **BUG-HUNT** |
| **SHAKY** (with or without BROKEN) | **HARDEN** (+ STABILISE tracks for blockers; pause new features) | **BUG-HUNT** |
| **HEALTHY** | **FEATURE** (+ polish on touched modules) | **REAL-USER** |

**Mixed simulation:** Every newly shipped journey or major feature gets a `BUG-HUNT` simulator even during a `REAL-USER` round, and at least one bug-hunter checks the round's changed modules for regressions.

## Hysteresis (avoid flapping)

- Move a module from `BUG-HUNT` → `REAL-USER` only after a `BUG-HUNT` round finds zero confirmed blockers in it.
- Drop back to `BUG-HUNT` immediately on any confirmed blocker in a built journey.
- Leave `HARDEN` when a `BUG-HUNT` round shows `R = 0`, `G = 0` in the hardened area and refactor acceptance criteria pass. If stuck in `HARDEN` for 2 rounds, send a fresh `scout` to re-diagnose.

## STABILISE procedure

Select every confirmed blocker and major on built journeys, clustered by root cause. Every fix MUST ship with a regression test (unit or E2E) replaying the exact failure path.

## HARDEN procedure

1. **Research (`scout`, read-only):** Spawn 1–2 scouts on the hot subsystem to identify duplicated business/legal rules, unclear module ownership, missing security/validation guards, leftover multi-repo merge artifacts, or weak test coverage. Deliver a step-by-step refactor proposal with characterization tests first.
2. **Decide & Execute:** Run fewer, larger tracks (use `Workspace: "share"` if cross-cutting). Strict order: characterization tests → refactor → delete old paths → invariant tests (e.g., "DPIA and Policy Studio read the same date source").
3. **Verify:** Run `BUG-HUNT` focused on hardened modules and neighbors.
