---
paths:
  - "packages/*/src/**"
  - "packages/*/docs/**"
  - "docs/**"
---

# Comments and design documents

Full rule: `AGENTS.md`, section "Comments and design documents".

- Design decisions go to `docs/adr/` (cross-package, public API, costly to reverse) or `packages/*/docs/` (how one package's mechanism works). Usage goes to `docs/guides/`.
- Code links to the decision (`// see ADR 0025`, `@see {@link EraDispatch}`) and never restates it.
- Public JSDoc: one-sentence summary plus `@param` / `@returns` / `@throws` with every caller fact. Internal code: no JSDoc, only a one or two line local *why*.
- New comment blocks: at most 15 lines under `src/internal/` and `src/lib/`, 30 elsewhere. `scripts/check-comment-blocks.mjs` enforces it on pre-push.
