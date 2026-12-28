# ATOMIC TIME

Network-corrected time for setting watches, with a separate check of your computer clock. Hosted at [tikset.com](https://tikset.com).

Built by [SHAUGHV](https://shaughv.com) / [QubeTX](https://qubetx.com).

Missing pages return HTTP 404 with a pocket watch that uses local device time. Move the pointer or drag on the dial to steer its minute hand. Click, tap, or press Space on the watch to wind it. Motion can be paused and starts paused when reduced motion is preferred.

## What the clock measures

The page estimates the difference between a time server and the browser's elapsed-time clock. It advances that reference independently of operating-system clock corrections, then compares it with the device clock to report ahead/behind.

- A same-origin Vercel Node.js endpoint references time.cloudflare.com over NTP, then supplies corrected handler-entry and response-generation timestamps.
- Each minute, compare Cloudflare and NIST over NTP and verify the selected reference with a full eight-attempt burst. [Time.now](https://time.now/developer) and [UTCTime](https://utctime.app/api) provide additional periodic checks and HTTPS fallback.
- Conflicting sources or ambiguous samples are reported instead of silently publishing a new reference.
- The background watch follows the same corrected second as the digits. The small stopwatch turns throughout each check and settles when a result arrives.
- The visible tick is scheduled at corrected second boundaries using foreground animation frames.
- Open the computer clock card for a plain-language result, device-specific sync instructions, or details about time sources and accuracy. Use the arrow keys to move between tabs and Escape to close.
- Press **R** from the clock page or select **Check again** to resync the display. Both run a full time check without reloading the page or changing the system clock.
- The clock defaults to 12-hour time. The 24-hour switch saves either choice in this browser’s local storage. If storage is blocked, the switch still works for the current page.

The reported reference range includes the browser path, the selected provider’s NTP path, its reported root uncertainty, and elapsed drift allowance. Public HTTP fallback sources have unknown UTC error. Physical screen latency also affects the visible tick. See [METHODOLOGY.md](METHODOLOGY.md) for assumptions and [VALIDATION.md](VALIDATION.md) for measured results.

## Development

```sh
npm ci
npm run dev
npm test
npm run check
npm run build
```

Vite runs the same NTP-backed time handler locally, including the Cloudflare default and NIST comparison route. UDP port 123 must be reachable for these sources. Validate deployment behavior on a Vercel preview as well.

```sh
node scripts/compare-timing.mjs
node scripts/compare-timing.mjs https://YOUR-PREVIEW.vercel.app
```

The first comparison uses deterministic synthetic delays. The second replays the same live exchanges through the legacy and revised estimators; it requires an accessible preview and does not establish absolute UTC accuracy.

For a protected preview, set `TIKSET_PREVIEW_ORIGIN` to the exact HTTPS origin from your Vercel deployment dashboard and `TIKSET_PREVIEW_COOKIE` to its authentication cookie. The benchmark sends the cookie only to that origin. Other destinations and runs without both settings are anonymous.

## Deployment

Vercel hosts both the static Vite build and `/api/time`. The existing GitHub integration deploys `main` to production. Qualify changes on a preview first. CI runs the timing/recovery tests, formatting checks, and production build.

This HTTPS endpoint cannot replace the NTP server configured in Windows. The website does not change the operating system's clock.

## Stack

Vanilla JavaScript ES modules, Vite and Tailwind CSS with container queries for responsive text sizing. Both font families load through the hosted stylesheets from cdn.shaughv.com, following the [live CDN defaults](https://cdn.shaughv.com/tree.json). Makira is used for body text, the date, and time badges. Geist Mono is used for clock digits and status labels. System sans-serif and monospace stacks provide fallbacks.

The four-font comparison and decision to retain Geist Mono are recorded in [ADR 0001](docs/adr/0001-retain-geist-mono-for-clock-display.md).

See [CHANGELOG.md](CHANGELOG.md).

Among agreeing NTP sources, switch when another complete measurement range is at least 20% tighter. A noisy check can confirm a more precise recent measurement. The computer-clock panel shows the plausible fast/slow range, agreement between NTP readings, and when a repeat check or OS sync makes sense. The browser also qualifies a frequency correction after at least 12 spaced measurements over 11 minutes and three successful subsequent predictions. See [METHODOLOGY.md](METHODOLOGY.md).
