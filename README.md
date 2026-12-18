# Website Privacy, Cookie, GDPR Auditor & DPDP Auditor

**An automated GDPR Auditor, DPDP Auditor, and website cookie scanner that checks if any site tracks visitors before consent—and compares Pre-Consent vs. "Reject All" vs. "Accept All" in one run.**

Whether you need a **GDPR cookie checker**, an **India DPDP compliance checker**, or a **website tracker detector**, this vendor-neutral privacy scanner launches real headless Chromium (`PlaywrightCrawler`) in isolated incognito sessions to run a **3-way consent audit**, verify **DPDP consent-withdrawal controls**, capture **visual proof screenshots**, and generate **clean styled Excel workbooks (`AUDIT_REPORT.xlsx`)** plus a **print/PDF-ready Executive HTML Report (`REPORT.html`)**.

---

## Why Choose This GDPR Auditor & DPDP Auditor?

Most cheap scanners dump ugly flattened spreadsheets, skip JavaScript-injected pixels, and never test what happens after clicking **Reject All** or **Accept All**.

- **3-Way Consent Enforcement Comparison:** Audits every page across three isolated states—**(1) Pre-Consent Cold Load**, **(2) After Clicking "Reject All"**, and **(3) After Clicking "Accept All"**—to prove whether your CMP actually blocks trackers on rejection and activates them on acceptance.
- **India DPDP Easy-Withdrawal Check:** Verifies whether a persistent **"Manage Cookies / Withdraw Consent"** icon or link remains visible after dismissing the banner (required under **India DPDP Act Sec. 6(4)**).
- **Visual Proof Screenshots (`SCREENSHOT_*.jpg` + Embedded in `REPORT.html`):** Captures a clean viewport screenshot of each site on cold load so agencies and consultants have instant visual proof of missing or dark-pattern banners.
- **Clean, Multi-Tab Styled Excel Workbook (`AUDIT_REPORT.xlsx`) + Flat Dataset Exports:** Eliminates messy `/0` `/1` spreadsheet columns! Both Apify's native Excel/CSV export and the downloadable **`AUDIT_REPORT.xlsx`** (with 4 tabs: *Executive Summary*, *Site Audits*, *Detected Trackers*, and *Cookie Inventory*) are clean and client-ready out of the box.
- **Banner Dark-Pattern Detection:** Flags banners missing an equal first-layer **Reject / Decline** button alongside Accept.
- **18 Major Ad, Analytics & Session-Replay Vendors:** Detects Google Analytics / GTM, Google Ads Conversion, Meta Pixel, Microsoft Clarity, Hotjar, TikTok Pixel, LinkedIn Insight, Pinterest Tag, X (Twitter) Pixel, Snapchat Pixel, Mixpanel, Segment, Amplitude, PostHog, Heap, FullStory, HubSpot, and DoubleClick.
- **Cookies, Lifetimes, Browser Storage & Consent Mode v2:** Classifies first-party vs. third-party cookies (supporting `.co.uk`, `.co.in`, etc.), flags cookies expiring beyond 365 days, inspects `localStorage`/`sessionStorage` tracking keys, and checks Google Consent Mode v2 (`Default Denied` vs. `Default Granted`).
- **Batch URLs, Multi-Page Crawling & Proxy Support:** Scan one URL (`targetUrl`) or hundreds of websites (`startUrls`), crawl key internal pages (`/pricing`, `/checkout`, `/privacy`, `/signup`, `/contact`), and enable Apify Proxy for WAF-protected sites.

---

## Who Is This For?

- **Marketing & Web Agencies:** Audit client sites before launch and deliver polished **Excel (`AUDIT_REPORT.xlsx`)** and **HTML/PDF (`REPORT.html`)** reports with visual screenshots.
- **Indian Startups & Data Fiduciaries (DPDP Act Readiness):** Verify explicit opt-in, privacy notice links, and easy consent withdrawal under India's **DPDP Act (Sections 5 & 6)**.
- **EU / UK Businesses & DPOs (GDPR / ePrivacy):** Catch pre-consent cookies, Reject-All failures, Consent Mode v2 misconfigurations, excessive cookie lifetimes, and dark patterns.
- **Privacy & SEO Consultants:** Run batch audits across prospect domains and generate clean, score-ranked client deliverables.
- **QA & DevOps Engineers:** Schedule recurring scans or automate checks via REST API, Make, Zapier, or n8n.

---

## Input Parameters

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| **`targetUrl`** | `string` | `https://example.com` | Single `http://` or `https://` URL to audit (use this or `startUrls`). |
| **`startUrls`** | `array` | `[]` | Batch list of URLs to audit in a single run. |
| **`maxPagesPerSite`** | `integer` | `1` | Pages to audit per site (`1` = landing page only; up to `50` crawls key internal routes). |
| **`testRejectConsent`** | `boolean` | `true` | Runs the 3-way consent test (Reject All + Accept All + DPDP withdrawal check) when a banner is detected. |
| **`captureScreenshots`** | `boolean` | `true` | Saves cold-load screenshots and embeds them into `REPORT.html`. |
| **`waitSeconds`** | `integer` | `3` | Seconds (`0`–`60`) to wait after `DOMContentLoaded` for deferred tags and CMPs. |
| **`proxyConfiguration`** | `object` | Off | Optional Apify Proxy settings for bot-protected websites. |

---

## Output & Client-Ready Deliverables

Every run generates:
1. **Clean Table / CSV / Excel Dataset (`Privacy Audit Overview`)** — 100% flat columns with zero ugly `/0` array sprawl.
2. **Styled Excel Workbook (`AUDIT_REPORT.xlsx`)** — 4 formatted worksheets (*Executive Summary*, *Site Audits*, *Detected Trackers*, *Cookie Inventory*) with color-coded risk badges and frozen headers.
3. **Executive HTML Report (`REPORT.html`)** — includes the **3-Way Comparison Matrix** and **embedded visual screenshots** (ready to print/save as PDF).
4. **Developer JSON (`DETAILS.json` & `SUMMARY.json`)** — complete nested tracker, cookie, and storage arrays for API pipelines.

### Example Dataset Record

```json
{
  "scannedUrl": "https://example-shop.com/",
  "complianceRiskLevel": "High",
  "complianceScore": 35,
  "threeWayComparison": "Pre-Consent: 2 | Reject: 1 (Violated) | Accept: 3 (Activated)",
  "hasConsentBanner": true,
  "detectedCmp": "OneTrust",
  "hasFirstLayerRejectButton": true,
  "consentRespectStatus": "Violated",
  "acceptConsentStatus": "Activated",
  "hasConsentWithdrawalControl": false,
  "hasPrivacyPolicyLink": true,
  "consentModeV2": "Default Denied",
  "totalCookies": 3,
  "thirdPartyCookiesCount": 1,
  "detectedTrackersSummary": "Google Analytics / GTM (3), Meta Pixel (2)",
  "findingsSummary": "1. Pre-consent tracking violation... | 2. Consent rejection ignored...",
  "screenshotFile": "SCREENSHOT_1.jpg",
  "timestamp": "2026-12-18T03:00:00.000Z"
}
```

---

## Frequently Asked Questions (FAQ)

### How does this GDPR Auditor & DPDP Auditor test websites?
Each page is tested in clean incognito browser contexts across **(1) initial cold load**, **(2) after clicking Reject All**, and **(3) after clicking Accept All**—so this **GDPR cookie checker** and **DPDP scanner** shows exact tracker and cookie counts at every stage.

### Does this fix Apify's messy Excel export?
Yes. Both the main Dataset export (now 100% flat with zero `/0` array columns) and the dedicated multi-tab **`AUDIT_REPORT.xlsx`** file export cleanly to Microsoft Excel.

### What is the India DPDP consent withdrawal check?
After clicking Accept or Reject to dismiss the banner, the scanner checks whether a persistent **"Manage Cookies / Cookie Settings / Withdraw Consent"** icon or link remains accessible on the page, matching India DPDP Act Sec. 6(4).

---

## What's New in v0.3

- **Clean Styled Multi-Tab Excel Workbook (`AUDIT_REPORT.xlsx`) + Flat Dataset:** Eliminates nested `/0` column clutter in Excel exports and separates Trackers & Cookies into clean worksheets.
- **3-Way Consent Comparison:** Tests **Pre-Consent** vs. **After Reject All** vs. **After Accept All** in isolated contexts.
- **India DPDP Easy-Withdrawal Check:** Verifies whether a persistent preference/withdrawal control remains visible after dismissing the banner.
- **Visual Proof Screenshots:** Captures cold-load screenshots (`SCREENSHOT_*.jpg`) and embeds them directly inside `REPORT.html`.

---

## Get Started

Click **Try for free**, enter a URL in `targetUrl` (or a batch list in `startUrls`), and download your clean **Excel (`AUDIT_REPORT.xlsx`)** and **HTML/PDF (`REPORT.html`)** audit in seconds.

---

## Disclaimer

This Actor provides an automated technical diagnostic of network requests, cookies, storage keys, screenshots, and visible DOM disclosures. It does not constitute formal legal advice.
