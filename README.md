# Website Privacy, Cookie & DPDP/GDPR Tracker Auditor

**Check if any website sets cookies or fires third-party trackers before user consent.** Run an automated, vendor-neutral **GDPR cookie compliance checker** and **India DPDP Act website privacy audit** powered by a real headless Chromium browser (`PlaywrightCrawler`)—not a static HTML scraper.

Unlike Consent Management Platform (CMP) vendor scanners designed to upsell their own banners, this **Website Privacy, Cookie & DPDP/GDPR Tracker Auditor** gives developers, agencies, and privacy teams an independent runtime inspection of what actually loads in the browser *before* a visitor clicks **Accept** or **Reject**.

---

## Why Use a Headless Browser Privacy & Cookie Audit Tool?

Static scanners miss JavaScript-injected pixels, deferred tag managers, and Shadow DOM cookie banners. By launching real headless Chromium and intercepting live network requests from the start of navigation (`DOMContentLoaded` + configurable `waitSeconds`), this **pre-consent tracker detector** catches:

- **Pre-consent tracking leaks** firing before any user interaction
- **Third-party cookies** dropped on cold page load (with accurate subdomain and multi-part suffix handling such as `.co.uk` and `.co.in`)
- **Hidden or broken CMP banners** across the live DOM, open Shadow DOMs, and child iframes
- **Missing Privacy Policy / Privacy Notice disclosures** required under **India's DPDP Act (2023) & DPDP Rules** (Sections 5 & 6) and **EU GDPR / ePrivacy Directive**

---

## Who Is This For? (Use Cases)

- **Marketing & Web Agencies:** Audit client websites before launch or run automated compliance checks via API/Make/Zapier without paying per-domain CMP scanner lock-in fees.
- **Indian Startups & Data Fiduciaries (DPDP Act Readiness):** Verify that analytics and ad pixels are suppressed until explicit opt-in consent is given, ahead of full DPDP enforcement timelines.
- **EU/UK Businesses & DPOs (GDPR / ePrivacy Audits):** Generate clean, timestamped technical evidence of pre-consent cookies, unblocked tracking requests, and missing privacy notices.
- **Privacy & SEO Consultants (Lead Generation):** Run structured audits across prospect websites, export JSON/CSV/Excel reports, and pinpoint exact pre-consent violations.
- **Developers & QA Engineers:** Integrate the Actor into scheduled monitoring or CI workflows to catch accidental tag-manager leaks after website deployments.

---

## What This GDPR & DPDP Cookie Scanner Detects

### 1. Pre-Consent Network Trackers (9 Major Categories & Vendors)
Intercepts outbound HTTP/HTTPS requests on initial load to detect scripts, beacons, and pixels from:
- **Analytics & Tag Management:** Google Analytics / Google Tag Manager (`google-analytics.com`, `analytics.google.com`, `googletagmanager.com`, `/gtag/js`, `/g/collect`)
- **Advertising & Conversion Pixels:** Meta Pixel (`connect.facebook.net`, `facebook.com/tr`, `fbevents.js`), TikTok Pixel (`analytics.tiktok.com`), LinkedIn Insight (`snap.licdn.com`, `px.ads.linkedin.com`), DoubleClick (`doubleclick.net`)
- **Session Replay & Product Analytics:** Microsoft Clarity (`clarity.ms`), Hotjar (`hotjar.com`, `hotjar.io`), Mixpanel (`cdn.mxpnl.com`, `api-js.mixpanel.com`), Segment (`cdn.segment.com`, `api.segment.io`)

### 2. Cookie Consent Banners & CMPs (Pre-Click)
Checks visible DOM containers, open Shadow DOM elements, and child iframes prior to any click for:
- **OneTrust**, **Cookiebot**, **CookieYes**, **Didomi**, and **Quantcast**
- Generic visible cookie/consent banners containing consent/accept/reject controls

### 3. First-Party vs. Third-Party Cookies & Privacy Policy Links
- Captures browser cookies via Playwright's context (`totalCookies` and `thirdPartyCookiesCount`) and compares registrable domains against both initial and redirected hostnames.
- Scans anchor links (`a[href]`) for **Privacy Policy**, **Privacy Notice**, **Data Protection**, and **Your Privacy Choices** disclosures.

---

## Input Parameters

Configure each run with simple JSON or the Apify Console form:

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| **`targetUrl`** | `string` | Yes | — | Full `http://` or `https://` URL of the webpage to audit on initial load. |
| **`waitSeconds`** | `integer` | No | `3` | Seconds (`0`–`60`) to wait after `DOMContentLoaded` so deferred analytics scripts, ad pixels, and CMP banners finish loading. |

### Example Input

```json
{
  "targetUrl": "https://example-shop.com",
  "waitSeconds": 4
}
```

---

## Output Example (Export as JSON, CSV, Excel, or API)

Every run of **Website Privacy, Cookie & DPDP/GDPR Tracker Auditor** saves a structured record to the default Apify Dataset, ready to download in **JSON, CSV, Excel, or JSONL** or consume via REST API:

```json
{
  "scannedUrl": "https://example-shop.com/",
  "timestamp": "2026-12-17T05:49:37.678Z",
  "hasConsentBanner": true,
  "hasPrivacyPolicyLink": true,
  "totalCookies": 1,
  "thirdPartyCookiesCount": 0,
  "detectedTrackers": [
    {
      "name": "Google Analytics / GTM",
      "category": "Analytics & Tag Management",
      "requestCount": 5,
      "domains": [
        "metrics.example-shop.com",
        "www.googletagmanager.com",
        "www.google-analytics.com"
      ]
    }
  ],
  "complianceRiskLevel": "High",
  "findings": [
    "Pre-consent tracking violation: 1 tracker(s) (Google Analytics / GTM) fired network requests before any user consent interaction, even though a consent banner (OneTrust) is present. Under GDPR (Art. 6/7 & ePrivacy) and India's DPDP Act (Sec. 6), non-essential trackers must be blocked until affirmative consent is given."
  ]
}
```

### How `complianceRiskLevel` Is Calculated
- **`High`**: Pre-consent trackers fired on initial load (with or without a consent banner), third-party cookies were dropped before consent, or cookies/trackers are active without a Privacy Policy link.
- **`Medium`**: No pre-consent trackers or third-party cookies were detected, but either a Privacy Policy link is missing or first-party cookies were set without a visible consent banner.
- **`Low`**: No pre-consent trackers or third-party cookies were detected on initial load, and a Privacy Policy link is present.

---

## Automations, API & No-Code Integrations

- **Scheduled Compliance Monitoring:** Schedule weekly or daily runs in Apify Console to detect new unauthorized marketing pixels immediately after site updates.
- **REST API & Webhooks:** Trigger scans programmatically from your SaaS backend, CI/CD checks, or internal compliance dashboards.
- **Make, Zapier & n8n:** Feed target URLs from Google Sheets or your CRM and route `complianceRiskLevel` and `findings` straight into Slack alerts or client reports.

---

## Frequently Asked Questions (FAQ)

### Does this check cookies and trackers *before* clicking "Accept"?
Yes. The auditor intentionally performs **zero clicks** before inspecting cookies, network requests, and the DOM. That lets you catch scripts that fire illegally prior to affirmative user consent.

### Does it work for both EU GDPR and India's DPDP Act?
Yes. Both **GDPR / ePrivacy Directive** and **India's Digital Personal Data Protection (DPDP) Act (Sections 5 & 6)** require clear notice and prior affirmative opt-in before non-essential tracking or personal data collection occurs. Findings explicitly map pre-consent violations and missing privacy notices to those obligations.

### Why use this instead of a free CMP vendor's cookie checker?
Commercial CMP scanners are built to sell their own paid banner subscriptions and often meter by pageviews or subpages. This Actor is **vendor-neutral**, runs in a real Playwright Chromium engine, outputs clean JSON/CSV/Excel datasets, and integrates directly into APIs and automated workflows.

### Does this detect Shadow DOM or iframe cookie banners?
Yes. In addition to standard DOM selectors for OneTrust, Cookiebot, CookieYes, Didomi, and Quantcast, it inspects open Shadow DOM roots and accessible child iframes for visible cookie consent banners.

### What if a website uses custom/first-party server-side tagging or blocks bots?
Standard first-party endpoints like `/gtag/js` and `/g/collect` are detected even when served through custom subdomains (e.g., server-side GTM). Note that sites using aggressive WAF/bot-blocking on datacenter IPs may require running from a suitable network environment, and completely custom non-standard tracker paths outside the 9 supported tracker families are not matched.

---

## Get Started

Click **Try for free** above, paste any `targetUrl`, and run your first **DPDP / GDPR website privacy & cookie audit** in seconds. Export clean JSON, CSV, or Excel reports directly from Apify Console or automate recurring weekly scans.

---

## Disclaimer

This Actor provides an automated technical snapshot of initial-load network requests, cookies, and visible DOM disclosures for engineering, QA, and privacy-ops diagnostics. It does not constitute formal legal advice.
