# Website Privacy, Cookie & DPDP/GDPR Tracker Auditor

**Check if any website tracks visitors before consent—and verify whether clicking "Reject All" actually stops the trackers.**

This vendor-neutral **GDPR cookie compliance checker** and **India DPDP Act website privacy scanner** launches real headless Chromium (`PlaywrightCrawler`) in isolated incognito sessions to audit both **cold pre-consent page loads** and **post-rejection behavior**, outputting clean spreadsheets, JSON/API data, and a **print-ready Executive HTML Report (`REPORT.html`)**.

---

## Why This Beats Basic & Static Cookie Scanners

Most cheap scanners only fetch static HTML or stop after checking whether a cookie banner exists. Modern tag managers inject pixels dynamically—and many broken CMP banners keep firing trackers even after a visitor clicks **Reject All**.

- **Pre-Consent + "Reject All" Enforcement Testing:** Captures trackers and cookies before any click, then automatically clicks **Reject All / Decline**, reloads with preference cookies preserved, and verifies whether trackers actually stopped.
- **Banner Dark-Pattern Detection:** Checks whether a visible banner gives visitors an equal first-layer **Reject / Decline** button alongside Accept.
- **18 Major Ad, Analytics & Session-Replay Vendors:** Detects Google Analytics / GTM, Google Ads Conversion, Meta Pixel, Microsoft Clarity, Hotjar, TikTok Pixel, LinkedIn Insight, Pinterest Tag, X (Twitter) Pixel, Snapchat Pixel, Mixpanel, Segment, Amplitude, PostHog, Heap, FullStory, HubSpot, and DoubleClick.
- **Cookies, Lifetimes & Browser Storage Audit:** Classifies first-party vs. third-party cookies (supporting `.co.uk`, `.co.in`, etc.), flags cookies expiring beyond 365 days, and inspects `localStorage`/`sessionStorage` for tracking keys (`_ga`, `_fbp`, `_clck`, `_hj`, `mp_`, `ajs_`, etc.).
- **Google Consent Mode v2 Check:** Inspects `dataLayer` and inline `gtag('consent', 'default', ...)` configuration for `Default Denied` vs. `Default Granted`.
- **Batch URLs, Multi-Page Crawling & Proxy Support:** Audit one URL (`targetUrl`) or hundreds of websites (`startUrls`), optionally crawl high-value internal pages (`/pricing`, `/checkout`, `/privacy`, `/signup`, `/contact`), and enable Apify Proxy for WAF-protected sites.
- **Client-Ready Reports (No Ugly Spreadsheets):** Exports clean summary columns for Excel/CSV plus a styled **`REPORT.html`** you can open and save directly as a client PDF.

---

## Who Is This For?

- **Marketing & Web Agencies:** Audit client sites before launch, catch silent pixel leaks, and deliver polished `REPORT.html` / PDF compliance reports.
- **Indian Startups & Data Fiduciaries (DPDP Act Readiness):** Verify explicit opt-in compliance and privacy notice links under India's **DPDP Act (Sections 5 & 6)** and **DPDP Rules**.
- **EU / UK Businesses & DPOs (GDPR / ePrivacy):** Catch pre-consent cookies, Consent Mode v2 misconfigurations, excessive cookie lifetimes, and missing first-layer Reject buttons.
- **Privacy & SEO Consultants:** Run batch audits across prospect domains and generate structured, score-ranked compliance findings.
- **QA & DevOps Engineers:** Schedule recurring scans or trigger runs via REST API, Make, Zapier, or n8n after website deployments.

---

## Input Parameters

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| **`targetUrl`** | `string` | `https://example.com` | Single `http://` or `https://` URL to audit (use this or `startUrls`). |
| **`startUrls`** | `array` | `[]` | Batch list of URLs to audit in a single run. |
| **`maxPagesPerSite`** | `integer` | `1` | Pages to audit per site (`1` = landing page only; up to `50` crawls key internal routes). |
| **`testRejectConsent`** | `boolean` | `true` | Automatically clicks **Reject All / Decline** (when present) and verifies whether trackers stop. |
| **`waitSeconds`** | `integer` | `3` | Seconds (`0`–`60`) to wait after `DOMContentLoaded` for deferred tags and CMPs. |
| **`proxyConfiguration`** | `object` | Off | Optional Apify Proxy settings for bot-protected websites. |

### Example Input

```json
{
  "targetUrl": "https://example-shop.com",
  "maxPagesPerSite": 3,
  "testRejectConsent": true,
  "waitSeconds": 3
}
```

---

## Output & Reports

Every run produces:
1. **Structured Dataset (JSON, CSV, Excel, JSONL, API)** — including both detailed arrays and flat Excel-ready summary columns (`detectedTrackersSummary`, `findingsSummary`).
2. **Executive HTML Report (`REPORT.html`)** — open directly in Apify's Output/Storage tab and print to PDF for clients.
3. **Run Summary (`SUMMARY.json`)** — quick breakdown of audited pages by High / Medium / Low risk.

### Example Dataset Item

```json
{
  "scannedUrl": "https://example-shop.com/",
  "timestamp": "2026-12-18T02:30:00.000Z",
  "complianceRiskLevel": "High",
  "complianceScore": 45,
  "hasConsentBanner": true,
  "detectedCmp": "OneTrust",
  "hasFirstLayerRejectButton": true,
  "consentRespectStatus": "Violated",
  "postRejectTrackersCount": 1,
  "postRejectThirdPartyCookiesCount": 0,
  "hasPrivacyPolicyLink": true,
  "consentModeV2": "Default Denied",
  "totalCookies": 3,
  "firstPartyCookiesCount": 2,
  "thirdPartyCookiesCount": 1,
  "excessiveLifetimeCookiesCount": 1,
  "storageTrackingKeysCount": 2,
  "detectedTrackersSummary": "Google Analytics / GTM (3), Meta Pixel (2)",
  "findingsSummary": "Pre-consent tracking violation... | Consent rejection ignored..."
}
```

### Privacy Score (`0`–`100`) & Risk Levels
- **`High` Risk:** Pre-consent trackers fired, third-party cookies were set before consent, "Reject All" failed to block trackers, or overall score dropped below `65`.
- **`Medium` Risk:** No pre-consent trackers or third-party cookies, but a Privacy Policy link is missing, storage keys/first-party cookies lack a banner, or a first-layer Reject button is missing.
- **`Low` Risk:** Clean initial load with no pre-consent trackers, third-party cookies, or dark patterns, and a Privacy Policy link is present.

---

## Frequently Asked Questions (FAQ)

### Does this test both initial load AND clicking "Reject All"?
Yes. It inspects initial cold-load network requests, cookies, storage, and DOM banners first—and when `testRejectConsent` is enabled, it clicks **Reject All / Decline**, reloads with preference cookies intact, and checks whether trackers actually stopped.

### Does this work for both EU GDPR and India's DPDP Act?
Yes. Both **EU GDPR / ePrivacy** and **India's DPDP Act (Sections 5 & 6)** require clear prior notice and affirmative opt-in before non-essential tracking begins.

### Which CMPs and banners are detected?
OneTrust, Cookiebot, CookieYes, Didomi, Quantcast, open Shadow DOM CMPs, iframe banners, and visible generic cookie consent banners.

### How do I share clean reports with non-technical clients?
Open **`REPORT.html`** from the run's **Output / Storage** tab to view or print a clean client-ready PDF, or export the **Privacy Audit Overview** table to Excel/CSV (which now includes flat `detectedTrackersSummary` and `findingsSummary` columns).

---

## What's New in v0.2 (Upgraded from v0.1)

Compared to v0.1 (single-URL pre-consent check only), **v0.2** adds:
- **Interactive "Reject All" Verification:** Automatically clicks Reject/Decline and reloads to verify whether trackers actually stopped firing.
- **Dark-Pattern Audit:** Checks whether an equal first-layer Reject button exists alongside Accept.
- **Batch & Multi-Page Crawling:** Added `startUrls` (multiple domains) and `maxPagesPerSite` (up to 50 internal pages per site).
- **Doubled Tracker Coverage (9 → 18 Vendors):** Added Google Ads Conversion, HubSpot, Amplitude, PostHog, Heap, FullStory, Pinterest Tag, X/Twitter Pixel, and Snapchat Pixel.
- **Cookie Lifetime & Browser Storage Audit:** Flags cookies expiring >365 days and tracking keys written to `localStorage`/`sessionStorage`.
- **Google Consent Mode v2 Check:** Detects `Default Denied` vs. `Default Granted` configurations.
- **0–100 Privacy Health Score & Proxy Support:** Added numeric scoring plus optional `proxyConfiguration` (Apify Proxy).
- **Client-Ready Exports:** Added flat Excel summary columns (`detectedTrackersSummary`, `findingsSummary`), `SUMMARY.json`, and a printable **`REPORT.html`**.

---

## Get Started

Click **Try for free**, enter one URL in `targetUrl` (or a batch list in `startUrls`), and run your first **v0.2 DPDP & GDPR audit** in seconds.

---

## Disclaimer

This Actor provides an automated technical diagnostic of initial-load and post-reject network requests, cookies, storage keys, and visible DOM disclosures. It does not constitute formal legal advice.
