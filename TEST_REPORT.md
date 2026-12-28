# Test Report — DormLedger v1.0.0 (2026-12-28)

## Actually verified
- Core logic: `node tests/ledger-core.test.js` — 26 checks passed, including a
  2000-case randomized fuzz proving weighted shares always sum exactly to the
  bill total, balances sum to 0, and greedy settlement zeroes everyone in ≤ n−1 transfers.
- Syntax: `node --check` on `ledger-core.js` and the extracted inline UI script.
- DOM contract: every `$('id')` reference in the UI script exists in the HTML; no duplicate static ids.
- Privacy scan: no external URLs in `index.html`; no secret/PII pattern hits in the repo.
- Responsive/touch by construction: viewport meta, single-column layout ≤860px,
  compact padding ≤380px, interactive targets ≥44px, `prefers-reduced-motion` support.
- Demo settlement amounts in README/preview image were produced by running the
  core on the fictional demo data (小林→小雨 ¥44.67, 大鹏→小雨 ¥0.68, 大鹏→阿哲 ¥11.83).

## Not verified (honest limits)
- No real-browser / real-device screenshots this cycle: the headless-browser
  install timed out in the build environment, so multi-width (320–1920) visual
  checks are CSS-review only, not rendered screenshots. The preview image is
  program-rendered artwork with fictional data, not a screenshot.
- Clipboard and PNG export use standard browser APIs but were not exercised in a real browser this cycle.
