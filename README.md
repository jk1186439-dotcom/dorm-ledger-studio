# DormLedger · 寝账清

**Dorm expense splitting and duty rotation, exact to the cent.** Who paid, who shares, who transfers how much — computed locally in your browser. No account, no upload, works offline.

**▶ Live demo:** https://jk1186439-dotcom.github.io/dorm-ledger-studio/

![DormLedger social preview (fictional demo data)](assets/social-preview.png)

## Why

Dorm bills (water, electricity, takeout, broadband) end up in chat scrollback and mental math. The two hard parts are the **rounding tail** (¥100 split 3 ways) and **who transfers to whom** without a dozen tiny payments. DormLedger does both exactly:

- **Integer-cent math** — money is never a float; weighted shares use largest-remainder allocation, so shares always sum exactly to the bill.
- **Weighted shares** — someone away for half the month can take 0.5 share; weights from 0.5 to 99.
- **Minimum-transfer settlement** — greedy debtor/creditor pairing settles everyone in at most *n−1* transfers.
- **Shareable settlement** — one tap copies a plain-text settlement for the group chat, or exports a PNG card.
- **Duty rotation** — daily chores assigned by date, check off when done, reshuffle when needed.
- **Local-first** — everything lives in `localStorage`; export/import JSON backup; demo data is clearly fictional.

## Features

Members (up to 12) · expenses with payer/amount/category/date/note/participants · live per-person split preview · edit & delete with undo · search & category filter · totals (all-time / this month / per capita) · balance bars · copy settlement text · export settlement PNG · JSON backup import/export · light / dark / follow-system liquid-glass UI · reduced-motion support · touch targets ≥ 44px · responsive 320–1920px.

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
node tests/ledger-core.test.js  # core logic tests (28 checks incl. 2000-case fuzz)
```

No build step, no dependencies. `ledger-core.js` is pure logic (also loadable in Node); `index.html` is the UI.

## Privacy

No network requests, no analytics, no account. Your ledger never leaves the device unless you export it yourself. This tool only calculates — it does not process real payments; always double-check before transferring.

## Roadmap

- [x] Recurring bills (monthly broadband / water)
- [ ] Per-member statement export
- [ ] Real-device screenshot verification in CI

## License

MIT. Original work; demo names and amounts are fictional.
