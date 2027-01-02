# RustFS performance

Public reports for RustFS warp benchmarks and daily performance and functional test results.

## Run locally

```bash
npm test          # parse every report and reject lab hostnames, addresses, and credentials
npm run dev       # rebuild report data and serve http://localhost:3456
```

Node.js 22 or newer is enough locally. CI uses Node.js 24. The site includes Reports, Compare, Trends, and Test results views.

## Build and deploy

```bash
npm ci
npm test
npm run build     # reports/*.md and reports/{pf,ft,jespen,dst}/*.md → src/*.json
```

Deployment follows [rustfs/rustfs.com](https://github.com/rustfs/rustfs.com) `.github/workflows/deploy.yml`. Pull requests run `npm ci`, `npm test`, and `npm run build`. A push to `main`, or a manual run from the Actions tab on `main`, does that again, copies `src/` to `dist/`, checks `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, runs `npx wrangler whoami`, then `npx wrangler deploy`. Wrangler is the devDependency in this repo (`wrangler` 4.114.0), not `cloudflare/wrangler-action`.

The Worker is `rustfs-trust`. Unknown paths serve `404.html` (`not_found_handling: 404-page`). Interactive charts use hash links. Each benchmark also has a static HTML page.

Add the two names as GitHub Actions repository secrets. Do not commit the token or the account id. The generated sitemap lists the canonical HTML pages.

After the secrets exist, the workers.dev hostname is `https://rustfs-trust.<account-subdomain>.workers.dev`. Attach `trust.rustfs.com` in the Cloudflare dashboard under the Worker's **Domains & Routes** only when the `rustfs.com` zone is on the same account. Cloudflare then creates the proxied DNS record.

## AI evidence

- [Benchmark archive](https://trust.rustfs.com/benchmarks/) links to a static page per report, its source and measured rows in JSON. The [nightly tables](https://trust.rustfs.com/benchmarks/latest.md) use the latest nightly entry in the summary.
- [Agent view](https://trust.rustfs.com/agent/) previews the JSON summary and Markdown index in eight interface languages. The source links also work without JavaScript.
- [llms.txt](https://trust.rustfs.com/llms.txt) points to the summary, full datasets, release evidence and printable report.
- [Summary API](https://trust.rustfs.com/api/v1/summary.json) includes the latest nightly Warp measurements and the latest day for each test track. Match IDs to `reports.json` and `test-results.json`. The Jepsen source ID uses the repository spelling `jespen`.

`npm run build` regenerates the index and summary from the same parsed reports as the dashboard and PDF. These two outputs are ignored by Git and published as static assets. Dates refer to reports, not the build time. A missing track or nightly is `null`. Run verdicts count all attempts on that day. Case totals cover only the runs indicated by `runs_with_case_counts`, with `reported_cases: null` when no case data was supplied.

## Analytics

The Trust Center uses the [rustfs.com GA4 property](https://github.com/rustfs/rustfs.com/blob/main/components/business/cookie-consent.tsx) and PostHog on `trust.rustfs.com` only. The dashboard, static benchmark reports and 404 page all wait for opt-in. Visitors can change their choice in **Cookie settings** in the footer. The choice lasts 180 days on this origin. A prior Google-only opt-in does not authorize PostHog. Existing refusals remain in effect.

The local [PostHog client](src/posthog.js) sends explicit `$pageview` and `trust_report_view` events using the fixed paths and report categories below. It does not record sessions or capture interactions automatically. Participating RustFS sites use the same random visitor ID (180 days) and session ID (30 minutes), each only after its own opt-in. Revoking consent here clears both shared IDs and the Trust Center’s Google cookies. It leaves other sites’ consent choices intact.

After consent, a dedicated same-origin frame hosts the Google tag. Its [empty document](src/analytics/index.html) has no tracking code on direct visits and is excluded from indexing. Revoking consent closes the frame and drops pending analytics batches without overriding the dashboard’s network APIs. Requests already in flight cannot be recalled. If saving a withdrawal fails, a host-only denial cookie and tab storage help prevent an old grant from being restored. Scroll measurement uses the visible document’s 90% threshold.

Each opt-in starts with one explicit page view. The shared GA4 stream must have automatic history changes disabled. Only fixed page paths and HTTP(S) referrer origins are sent. HTML responses request `no-transform` to prevent automatic Cloudflare beacon injection. A separate `trust_report_view` event records the active report or tab as `report_name` on opt-in and when the view changes. Changing filters, dates or languages within a view does not fire another report event. Local and preview builds never load the Google tag.

## How reports get in

Root-level `reports/YYYY-MM-DD.md` files contain warp benchmark measurements for the Reports, Compare, and Trends views. Daily suite results are stored as `reports/{pf,ft,jespen,dst}/YYYY-MM-DD.md`. The Jepsen directory is spelled `jespen`. Performance and functional workflows publish `pf` and `ft`; the nightly Jepsen gate publishes `jespen`; mainline production DST publishes `dst`. Run `npm run build` to generate both `src/reports.json` and `src/test-results.json`. The deploy workflow rebuilds both data files from Markdown before publishing.

## SBOM and provenance

The SBOM tab lists stable RustFS releases (`x.y.z`) from 1.0.0 onward that publish `rustfs-<version>.sbom.cdx.json` and `rustfs-<version>.provenance.json` as GitHub Release assets, and links each version directly to those assets. `npm run sync:sbom` refreshes `src/sbom.json` from the GitHub Releases API (`GITHUB_TOKEN` or `GH_TOKEN` is used when set); the deploy workflow runs it before each build and on a daily schedule. Prerelease versions and releases before 1.0.0 are omitted.

The Reports page groups files with the Set selector:

- `YYYY-MM-DD.md` is **Nightly build**, and those points are the trend.
- Any other RustFS file is **Release**.
- A title that starts with `MinIO` is **MinIO Baseline**, drawn in Teal.

### Report shape

The builder reads the first GET, PUT, and MIXED table. Headings can be `## GET Results`, `## GET 结果`, or `### GET`. A dash means that cell was not measured.

````markdown
# RustFS nightly build performance testing report

- **Date**: 2026-08-28
- **Run**: https://github.com/rustfs/rustfs/actions/runs/123
- **Environment**: 4-node cluster, concurrency 64, round 5m
- **Concurrency**: 64
- **Duration**: 5m

## GET Results

| Object Size | Avg Throughput | Avg obj/s | Avg Latency | P50 | P90 | P99 | TTFB Avg | TTFB P99 | TTFB Worst |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1MiB | 5590.95 MiB/s | 5590.95 | 11.4ms | 11.2ms | 14.7ms | 18.1ms | 9ms | 15ms | 226ms |

## PUT Results

(same columns)

## MIXED Results

| Object Size | Total Avg Throughput | Total Avg obj/s | MIXED GET Avg | MIXED PUT Avg |
| --- | --- | --- | --- | --- |
| 1MiB | 396.93 MiB/s | 661.51 | 50.4ms | 323.5ms |

## Version info

```text
rustfs @759e104
build time   : 2026-08-29 16:27:30 +00:00
build profile: release
build os     : linux-x86_64
rust version : rustc 1.98.0 (88d9e12ae 2026-08-18)
rust channel : stable-x86_64-unknown-linux-gnu
git branch   : main
git commit   : 759e1041bd47d26b6e5f5d1a321ed076d15b7f33
git tag      :
git status   :
```
````

`## Version info` is optional. A numbered heading such as `## 1. Version info` is the same section. Put the command output in one or more fenced blocks (or as plain text) under that heading and stop at the next heading. The page copies that section into the Version info code block and does not keep a separate version table. `## RustFS version` is accepted as the same section. If the heading is missing, the page says "Version info not recorded for this run."

Every file in `reports/` must be English. `npm test` fails if a report contains CJK characters. Keep numbers, units, and the table layout unchanged when translating a report.

The nightly build workflow in `rustfs/rustfs` collects `rustfs --version` for root-level benchmark reports. Point its report upload at `repos/rustfs/performance/contents/reports/<date>.md` and place that output under `## Version info`.

Do not put hostnames, IP addresses, access keys, or jump-host paths in these files. `npm test` fails the build if it finds them outside `reports/`.

### Daily test report shape

Each `reports/{pf,ft,jespen,dst}/YYYY-MM-DD.md` file contains one marked section per suite run. Put the result and outcome-count table under `### Summary`, followed by run metadata and case details:

```markdown
<!-- daily-report-section suite=storage run=123 attempt=1 -->
## Storage - FAIL

### Summary

- **Result**: FAIL

| Case outcome | Cases |
| --- | ---: |
| Passed | 8 |
| Failed | 1 |
| Total | 9 |

### Run metadata

- **Run**: [rustfs/auto-testing run 123, attempt 1](https://github.com/rustfs/auto-testing/actions/runs/123/attempts/1)
- **Commit**: `0123456789abcdef0123456789abcdef01234567`
- **Trigger**: `workflow_dispatch`

### Case details

| Case | Status |
| --- | --- |
| FT-1 | PASS |
| FT-2 | FAIL |
<!-- /daily-report-section -->
```

Charts use one scale, start at zero, and draw RustFS in Signal Blue. MinIO is Teal. The numbers are whatever the report recorded. They are not normalized across hardware.

## Design

The rules that keep the site on-brand are in [`AGENTS.md`](AGENTS.md), and `npm test` enforces them through `scripts/check-design.js`. For UI changes, follow `.claude/skills/performance-ui/SKILL.md`: run `npm run fixture` for sample data, take screenshots in light, dark and at phone width, then run `npm run build` to restore the real index.

The site follows the RustFS Design System v1.0 ([design.rustfs.com](https://design.rustfs.com/en/), `DESIGN.md`). It uses Signal Blue `#0062FF`, Ink `#0B0E14` and Paper `#F4F6F9`, with square corners, 1px rules and no shadows. Light and dark themes come from the design system's semantic tokens. The header icon cycles through system, light and dark, and the choice is stored in `localStorage` (`rfs-theme`).

- Type: Archivo at 112% width for headlines, Geist for text, and Geist Mono for labels and **every number** (KPI tiles, tables, chart ticks, tooltips, deltas). Geist Mono's digits all have the same width, so columns line up. Fonts are variable WOFF2 files (Latin subset) in `src/fonts/`.
- Charts use one zero-based scale. Panel titles state the finding, and every chart carries a source line (tool, concurrency, date, report file). RustFS is Signal Blue and MinIO is Teal (`#00AEAE`, chart-3) in every view. The older RustFS run in Compare is a strong neutral grey. Latency percentiles use tints of the report's own colour (P50 dashed).
- Trends plot one slot per calendar day, so a night without a report shows as a gap in the line.
- Controls follow the guide: underline tabs for GET / PUT / MIXED, segmented controls with a foreground fill for exclusive options, and selects for long lists.
- The wordmark and favicon are the official SVG files. The footer stripe is the EC 4+2 mark (four Signal squares, two Oxide squares) and is the only Oxide on the page.
