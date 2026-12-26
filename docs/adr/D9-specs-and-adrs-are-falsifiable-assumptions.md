# D9: Treat All ADRs and Specs as Falsifiable Assumptions — Fix Them, Never Work Around Them

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Early architectural decisions and product specs are written with incomplete information—especially in a greenfield workspace built atop an actively evolving host platform (Pi Roam, Gondolin, Nix, and upstream community plugins). When humans or AI coding agents treat `Status: Accepted` ADRs or `spec/*.md` requirements as immutable mandates, they invent brittle shims, synthetic wrappers, and workarounds to satisfy flawed assumptions—manufacturing "early legacy" before the first version even ships.

## Decision

Every ADR (`docs/adr/D*.md`) and every specification (`spec/*.md`) in this project is explicitly a **falsifiable working assumption**, never permanent law:

1. **Fix the assumption, never work around it:** If implementing a slice reveals that an ADR or spec conflicts with real upstream behavior, creates awkward glue/shims, duplicates an existing Pi Roam primitive, or forces an unnatural design, **stop immediately**. Verify ground truth against live code/runtime, then update the spec and revise or supersede the ADR directly instead of building a workaround.
2. **`Accepted` means "currently adopted on verified evidence," not "frozen":** Any contributor or AI agent is expected to challenge and update an `Accepted` ADR or spec requirement whenever new evidence falsifies it (for unshipped greenfield decisions, edit or replace them cleanly rather than preserving dead compatibility layers; once shipped, record `Status: Superseded` and link the replacement ADR).
3. **Every ADR must declare its falsification triggers (`## Revisit When`):** Mechanically enforced by `ARCH-DOC-01` in `scripts/check-architecture.mjs`. Each ADR explicitly states the concrete signals that falsify its assumptions so future agents know *when* to reopen the decision instead of hacking around it.
4. **Keep fitness functions synchronized:** Whenever an assumption is revised or retired, update `scripts/check-architecture.mjs` and its negative fixtures in the same change so mechanical checks never defend stale assumptions (per `igouss/architecture` rule 3 & 4: *"Retire or relax rules deliberately... never silently bypass a check"*).

## Revisit When

- This project matures into a multi-team external platform with third-party binary/API compatibility commitments that require formal deprecation windows (`remove after YYYY-MM-DD`) in addition to direct greenfield revision.
- Frequent ungrounded ADR churn occurs without upstream verification evidence—in which case tighten the evidence requirement before modifying an ADR, never revert to "work around bad assumptions."

## Trade-offs

| Dimension | Falsifiable Assumptions + Fix-at-Source (Chosen) | Immutable Upfront Specs/ADRs (Work Around Mismatches) | No Written ADRs/Specs (Ad-Hoc Coding) |
| :--- | :--- | :--- | :--- |
| Early legacy & architectural cleanliness | Eliminates brittle shims and stale abstractions immediately when reality disagrees | Accumulates workarounds, synthetic adapters, and legacy debt on day 1 | No shared design intent; architecture fragments silently across agents |
| Agent & human alignment | Gives agents explicit permission and concrete `## Revisit When` triggers to fix bad premises | Agents obey stale text literally and rationalize ugly hacks to "comply" | Agents guess differently in every session |
| Mechanical enforcement | Fitness suite (`ARCH-DOC-01`) enforces `## Revisit When` and blocks `Accepted` ADRs with unresolved verification markers | Checks enforce outdated rules until bypassed | No mechanical guardrails |
