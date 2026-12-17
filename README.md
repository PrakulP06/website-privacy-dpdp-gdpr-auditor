# Website Privacy, Cookie & DPDP/GDPR Tracker Auditor

Audit any public website on initial page load (before any user click) for **pre-consent trackers**, **first-party vs. third-party cookies**, **Consent Management Platform (CMP) banners**, and **Privacy Policy links**, with actionable compliance findings tailored to **India's DPDP Act (2023)** and **EU GDPR / ePrivacy Directive**.

---

## What this Actor checks

1. **Pre-Consent Network Tracker Interception**
   Intercepts outbound network requests from the very start of navigation (`DOMContentLoaded` + configurable `waitSeconds`) to detect scripts and beacons from:
   - **Analytics & Tag Management**: Google Analytics / Google Tag Manager (`gtag`, `ga`, `gtm`)
   - **Advertising & Conversion Pixels**: Meta Pixel (`fbevents.js`, `facebook.com/tr`), TikTok Pixel, LinkedIn Insight Tag, DoubleClick
   - **Session Replay & Product Analytics**: Microsoft Clarity, Hotjar, Mixpanel, Segment
2. **First-Party vs. Third-Party Cookie Classification**
   Captures all cookies set on initial load and compares cookie domains (handling subdomains and common multi-part public suffixes such as `.co.uk` and `.co.in`) against the scanned site's domain.
3. **Cookie Consent Banner / CMP Detection**
   Inspects the live DOM, open shadow DOMs, and child iframes prior to user interaction for major CMPs (**OneTrust**, **Cookiebot**, **CookieYes**, **Didomi**, **Quantcast**) as well as visible generic cookie-consent dialogs.
4. **Privacy Policy Link Discovery**
   Scans anchor links (`a[href]`) for Privacy Policy, Privacy Notice, Data Protection, and Privacy Choices disclosures.
5. **DPDP / GDPR Compliance Risk Scoring**
   Calculates a deterministic `complianceRiskLevel` (`Low`, `Medium`, or `High`) and outputs an actionable `findings` array explaining exact pre-consent violations or missing transparency notices.

---

## Input

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `targetUrl` | `string` | Yes | — | Full HTTP/HTTPS URL of the page to audit (e.g. `https://example.com`). |
| `waitSeconds` | `integer` | No | `3` | Seconds to wait after `DOMContentLoaded` for deferred scripts, CMP banners, and cookies (`0`–`60`). |

### Example Input

```json
{
  "targetUrl": "https://example.com",
  "waitSeconds": 3
}
```

---

## Output

Each run pushes a single structured JSON record to the default Apify Dataset:

```json
{
  "scannedUrl": "https://example.com/",
  "timestamp": "2026-12-17T05:31:31.660Z",
  "hasConsentBanner": false,
  "hasPrivacyPolicyLink": false,
  "totalCookies": 0,
  "thirdPartyCookiesCount": 0,
  "detectedTrackers": [],
  "complianceRiskLevel": "Medium",
  "findings": [
    "Missing Privacy Policy link: No link to a Privacy Policy or Privacy Notice was found on the page. Notice and transparency disclosures are mandatory under GDPR Art. 13 and India DPDP Act Sec. 5."
  ]
}
```

### Risk Levels

- **`High`**: Pre-consent trackers fired on initial load (with or without a CMP banner), third-party cookies were dropped before consent, or cookies/trackers are active without a Privacy Policy link.
- **`Medium`**: No pre-consent trackers or third-party cookies were observed, but either a Privacy Policy link is missing or first-party cookies were set without a visible consent banner.
- **`Low`**: No pre-consent trackers or third-party cookies were detected, and a Privacy Policy link is present.

---

## Local Development & Testing

```bash
npm install
npx playwright install chromium
npm test
```

To run locally using Apify's default storage input (`storage/key_value_stores/default/INPUT.json`):

```bash
npm start
```

Or pass a URL directly for quick local checks:

```bash
node src/main.js --url=https://example.com
```

---

## Deploying via GitHub to Apify Store

1. Push this repository to GitHub (make sure `node_modules/` and `storage/` remain ignored via `.gitignore`).
2. In **Apify Console**, choose **Actors → Create new → Link Git repository**, select your repository, and let Apify build using `.actor/actor.json` and `Dockerfile` (`apify/actor-node-playwright-chrome:20`).
3. Test the built Actor in Apify Console and publish to **Apify Store**.

---

## Disclaimer

This Actor provides an automated technical snapshot of initial-load network requests, cookies, and visible DOM disclosures. It is designed for engineering and privacy-ops diagnostics and does not constitute formal legal advice.
