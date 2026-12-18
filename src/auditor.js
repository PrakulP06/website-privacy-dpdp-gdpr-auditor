/**
 * Known tracker signatures matched against intercepted network request URLs.
 */
export const TRACKER_SIGNATURES = [
    {
        name: 'Google Analytics / GTM',
        category: 'Analytics & Tag Management',
        patterns: [
            /(^|\.)google-analytics\.com/i,
            /(^|\.)analytics\.google\.com/i,
            /(^|\.)googletagmanager\.com/i,
            /\/gtag\/js(\?|$)/i,
            /\/g\/collect(\?|$)/i,
        ],
    },
    {
        name: 'Google Ads Conversion',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)googleadservices\.com/i,
            /(^|\.)googlesyndication\.com/i,
            /\/pagead\/conversion/i,
        ],
    },
    {
        name: 'Meta Pixel',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)connect\.facebook\.net/i,
            /facebook\.com\/tr(\/|\?|$)/i,
            /fbevents\.js/i,
        ],
    },
    {
        name: 'Microsoft Clarity',
        category: 'Session Replay & Behavior Analytics',
        patterns: [
            /(^|\.)clarity\.ms/i,
        ],
    },
    {
        name: 'Hotjar',
        category: 'Session Replay & Behavior Analytics',
        patterns: [
            /(^|\.)hotjar\.com/i,
            /(^|\.)hotjar\.io/i,
        ],
    },
    {
        name: 'TikTok Pixel',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)analytics\.tiktok\.com/i,
            /tiktok\.com\/i18n\/pixel/i,
        ],
    },
    {
        name: 'LinkedIn Insight',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)snap\.licdn\.com/i,
            /(^|\.)px\.ads\.linkedin\.com/i,
            /linkedin\.com\/px/i,
        ],
    },
    {
        name: 'Pinterest Tag',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)ct\.pinterest\.com/i,
            /s\.pinimg\.com\/ct\/core\.js/i,
        ],
    },
    {
        name: 'X (Twitter) Pixel',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)static\.ads-twitter\.com/i,
            /(^|\.)analytics\.twitter\.com/i,
            /t\.co\/i\/adsct/i,
        ],
    },
    {
        name: 'Snapchat Pixel',
        category: 'Advertising & Conversion Tracking',
        patterns: [
            /(^|\.)sc-static\.net/i,
            /(^|\.)tr\.snapchat\.com/i,
        ],
    },
    {
        name: 'Mixpanel',
        category: 'Product Analytics',
        patterns: [
            /(^|\.)cdn\.mxpnl\.com/i,
            /(^|\.)api-js\.mixpanel\.com/i,
            /mixpanel\.com\/track/i,
        ],
    },
    {
        name: 'Segment',
        category: 'Customer Data Platform',
        patterns: [
            /(^|\.)cdn\.segment\.com/i,
            /(^|\.)api\.segment\.io/i,
            /segment\.io\/v1/i,
        ],
    },
    {
        name: 'Amplitude',
        category: 'Product Analytics',
        patterns: [
            /(^|\.)cdn\.amplitude\.com/i,
            /(^|\.)api2?\.amplitude\.com/i,
        ],
    },
    {
        name: 'PostHog',
        category: 'Product Analytics & Session Replay',
        patterns: [
            /(^|\.)app\.posthog\.com/i,
            /(^|\.)(us|eu)\.i\.posthog\.com/i,
            /(^|\.)(us|eu)-assets\.i\.posthog\.com/i,
        ],
    },
    {
        name: 'Heap Analytics',
        category: 'Product Analytics',
        patterns: [
            /(^|\.)heapanalytics\.com/i,
            /(^|\.)cdn\.heapanalytics\.com/i,
        ],
    },
    {
        name: 'FullStory',
        category: 'Session Replay & Behavior Analytics',
        patterns: [
            /(^|\.)fullstory\.com/i,
            /(^|\.)rs\.fullstory\.com/i,
        ],
    },
    {
        name: 'HubSpot Tracking',
        category: 'Marketing Automation & Analytics',
        patterns: [
            /(^|\.)js\.hs-scripts\.com/i,
            /(^|\.)js\.hs-analytics\.net/i,
            /(^|\.)track\.hubspot\.com/i,
        ],
    },
    {
        name: 'DoubleClick',
        category: 'Advertising & Retargeting',
        patterns: [
            /(^|\.)doubleclick\.net/i,
        ],
    },
];

const STORAGE_TRACKER_PATTERNS = [
    { pattern: /^_ga($|_)/i, vendor: 'Google Analytics' },
    { pattern: /^_gid$/i, vendor: 'Google Analytics' },
    { pattern: /^_fbp$|^_fbc$/i, vendor: 'Meta Pixel' },
    { pattern: /^_clck$|^_clsk$/i, vendor: 'Microsoft Clarity' },
    { pattern: /^_hj|^hj/i, vendor: 'Hotjar' },
    { pattern: /^mp_/i, vendor: 'Mixpanel' },
    { pattern: /^ajs_/i, vendor: 'Segment' },
    { pattern: /^AMP_|^amplitude_/i, vendor: 'Amplitude' },
    { pattern: /^ph_/i, vendor: 'PostHog' },
    { pattern: /^_ttp$|^ttclid$/i, vendor: 'TikTok Pixel' },
    { pattern: /^li_fat_id$/i, vendor: 'LinkedIn Insight' },
    { pattern: /^__hstc$|^hubspotutk$/i, vendor: 'HubSpot' },
];

const MULTI_PART_PUBLIC_SUFFIXES = new Set([
    'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'net.uk',
    'co.in', 'net.in', 'org.in', 'firm.in', 'gen.in', 'ind.in', 'ac.in', 'gov.in',
    'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au',
    'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'go.jp',
    'com.br', 'net.br', 'org.br',
    'com.sg', 'org.sg', 'edu.sg', 'gov.sg',
    'co.nz', 'org.nz', 'co.za', 'com.mx', 'com.cn', 'com.hk', 'com.tw',
]);

/**
 * Extract the normalized registrable domain (eTLD+1) from a hostname or cookie domain.
 * @param {string} rawDomain
 * @returns {string}
 */
export function getRegistrableDomain(rawDomain) {
    if (!rawDomain) return '';
    const cleaned = rawDomain.trim().toLowerCase().replace(/^\.+/, '').replace(/\.+$/, '');
    if (!cleaned) return '';

    if (cleaned === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(cleaned) || cleaned.includes(':')) {
        return cleaned;
    }

    const parts = cleaned.split('.').filter(Boolean);
    if (parts.length <= 2) {
        return parts.join('.');
    }

    const lastTwo = parts.slice(-2).join('.');
    if (MULTI_PART_PUBLIC_SUFFIXES.has(lastTwo) && parts.length >= 3) {
        return parts.slice(-3).join('.');
    }

    return lastTwo;
}

/**
 * Determine whether a cookie belongs to the scanned site (first-party) or an external domain (third-party).
 * @param {string} cookieDomain
 * @param {string[]} firstPartyHosts
 * @returns {boolean}
 */
export function isThirdPartyCookie(cookieDomain, firstPartyHosts) {
    const cookieBase = getRegistrableDomain(cookieDomain);
    if (!cookieBase) return true;

    return !firstPartyHosts.some((host) => {
        const hostBase = getRegistrableDomain(host);
        return hostBase && cookieBase === hostBase;
    });
}

/**
 * Analyze Playwright cookies for third-party status, security flags, and excessive lifetimes (> 365 days).
 * @param {Array<import('playwright').Cookie>} cookies
 * @param {string[]} firstPartyHosts
 * @param {number} [nowMs]
 */
export function analyzeCookies(cookies, firstPartyHosts, nowMs = Date.now()) {
    const nowSeconds = nowMs / 1000;
    const maxRecommendedDays = 365;

    const details = cookies.map((cookie) => {
        const thirdParty = isThirdPartyCookie(cookie.domain, firstPartyHosts);
        const isSession = !cookie.expires || cookie.expires <= 0;
        const expiresDays = isSession ? 0 : Math.max(0, Math.round((cookie.expires - nowSeconds) / 86400));
        const excessiveLifetime = !isSession && expiresDays > maxRecommendedDays;

        return {
            name: cookie.name,
            domain: cookie.domain,
            isThirdParty: thirdParty,
            secure: Boolean(cookie.secure),
            httpOnly: Boolean(cookie.httpOnly),
            sameSite: cookie.sameSite || 'None',
            expiresDays,
            excessiveLifetime,
        };
    });

    return {
        totalCookies: details.length,
        firstPartyCookiesCount: details.filter((c) => !c.isThirdParty).length,
        thirdPartyCookiesCount: details.filter((c) => c.isThirdParty).length,
        excessiveLifetimeCookiesCount: details.filter((c) => c.excessiveLifetime).length,
        insecureCookiesCount: details.filter((c) => !c.secure).length,
        cookies: details,
    };
}

/**
 * Classify localStorage/sessionStorage keys against known tracking identifier patterns.
 * @param {string[]} keys
 * @returns {Array<{ key: string, vendor: string }>}
 */
export function detectStorageTrackers(keys) {
    const matched = [];
    const seen = new Set();

    for (const key of keys) {
        if (!key || seen.has(key)) continue;
        for (const rule of STORAGE_TRACKER_PATTERNS) {
            if (rule.pattern.test(key)) {
                seen.add(key);
                matched.push({ key, vendor: rule.vendor });
                break;
            }
        }
    }

    return matched;
}

/**
 * Match a request URL against known tracker signatures and record hit details.
 * @param {string} requestUrl
 * @param {Map<string, { name: string, category: string, requestCount: number, domains: Set<string> }>} trackerHits
 */
export function classifyRequestForTrackers(requestUrl, trackerHits) {
    let parsedUrl;
    try {
        parsedUrl = new URL(requestUrl);
    } catch {
        return;
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return;
    }

    const hostAndPath = `${parsedUrl.hostname}${parsedUrl.pathname}${parsedUrl.search}`;

    for (const signature of TRACKER_SIGNATURES) {
        const matched = signature.patterns.some((regex) => regex.test(hostAndPath) || regex.test(parsedUrl.hostname));
        if (!matched) continue;

        const existing = trackerHits.get(signature.name) ?? {
            name: signature.name,
            category: signature.category,
            requestCount: 0,
            domains: new Set(),
        };

        existing.requestCount += 1;
        existing.domains.add(parsedUrl.hostname.toLowerCase());
        trackerHits.set(signature.name, existing);
    }
}

/**
 * Convert a tracker Map into a clean serializable array.
 * @param {Map<string, { name: string, category: string, requestCount: number, domains: Set<string> }>} trackerHits
 */
export function serializeTrackers(trackerHits) {
    return Array.from(trackerHits.values()).map((hit) => ({
        name: hit.name,
        category: hit.category,
        requestCount: hit.requestCount,
        domains: Array.from(hit.domains),
    }));
}

/**
 * Build a concise 3-way comparison summary across Pre-Consent, After-Reject, and After-Accept states.
 * @param {object} params
 */
export function formatThreeWayComparison({
    preConsentCount,
    postRejectCount,
    rejectConsentStatus,
    postAcceptCount,
    acceptConsentStatus,
}) {
    const rejectPart =
        rejectConsentStatus === 'No Banner' || rejectConsentStatus === 'Not Tested'
            ? `Reject: ${rejectConsentStatus}`
            : `Reject: ${postRejectCount} (${rejectConsentStatus})`;

    const acceptPart =
        acceptConsentStatus === 'No Banner' || acceptConsentStatus === 'Not Tested'
            ? `Accept: ${acceptConsentStatus}`
            : `Accept: ${postAcceptCount} (${acceptConsentStatus})`;

    return `Pre-Consent: ${preConsentCount} | ${rejectPart} | ${acceptPart}`;
}

/**
 * Evaluate compliance risk level, 0-100 health score, and actionable DPDP/GDPR findings.
 * @param {object} audit
 * @returns {{ complianceRiskLevel: 'Low' | 'Medium' | 'High', complianceScore: number, findings: string[] }}
 */
export function evaluateCompliance({
    hasConsentBanner,
    detectedCmp,
    hasFirstLayerRejectButton = null,
    consentRespectStatus = 'Not Tested',
    postRejectTrackers = [],
    postRejectThirdPartyCookiesCount = 0,
    acceptConsentStatus = 'Not Tested',
    hasConsentWithdrawalControl = null,
    hasPrivacyPolicyLink,
    totalCookies,
    thirdPartyCookiesCount,
    excessiveLifetimeCookiesCount = 0,
    storageTrackingKeysCount = 0,
    consentModeV2 = 'Not Detected',
    detectedTrackers,
}) {
    const findings = [];
    let penalty = 0;

    if (detectedTrackers.length > 0) {
        const trackerNames = detectedTrackers.map((t) => t.name).join(', ');
        if (hasConsentBanner) {
            findings.push(
                `Pre-consent tracking violation: ${detectedTrackers.length} tracker(s) (${trackerNames}) fired network requests before any user consent interaction, even though a consent banner (${detectedCmp || 'CMP'}) is present. Under GDPR (Art. 6/7 & ePrivacy) and India's DPDP Act (Sec. 6), non-essential trackers must be blocked until affirmative consent is given.`
            );
        } else {
            findings.push(
                `Unconsented third-party tracking: ${detectedTrackers.length} tracker(s) (${trackerNames}) fired network requests on initial load without a visible cookie consent banner. This violates prior-consent obligations under GDPR/ePrivacy and affirmative consent requirements under India's DPDP Act.`
            );
        }
        penalty += 35 + Math.min(15, (detectedTrackers.length - 1) * 5);
    }

    if (consentRespectStatus === 'Violated') {
        const postNames = postRejectTrackers.map((t) => t.name).join(', ');
        findings.push(
            `Consent rejection ignored ("Reject All" failure): After clicking the banner's reject/decline control, ${postRejectTrackers.length} tracker(s) (${postNames || 'third-party cookies'}) and ${postRejectThirdPartyCookiesCount} third-party cookie(s) remained active.`
        );
        penalty += 25;
    } else if (hasConsentBanner && hasFirstLayerRejectButton === false) {
        findings.push(
            `Dark pattern risk: The visible consent banner (${detectedCmp || 'CMP'}) presents an accept option without an equally accessible first-layer "Reject All" / "Decline" button, which regulators under GDPR/EDPB flag as coercive design.`
        );
        penalty += 15;
    }

    if (hasConsentBanner && hasConsentWithdrawalControl === false) {
        findings.push(
            'Missing DPDP consent withdrawal control: After dismissing the consent banner, no persistent "Manage Cookies / Withdraw Consent" button or link was found. India DPDP Act Sec. 6(4) requires withdrawing consent to be as easy as giving it.'
        );
        penalty += 12;
    }

    if (hasConsentBanner && acceptConsentStatus === 'No Accept Button') {
        findings.push(
            `Consent banner usability issue: A banner (${detectedCmp || 'CMP'}) appeared, but no visible "Accept" control could be verified.`
        );
        penalty += 5;
    }

    if (thirdPartyCookiesCount > 0) {
        findings.push(
            `Pre-consent third-party cookies: ${thirdPartyCookiesCount} third-party cookie(s) were set on initial page load prior to user consent, creating cross-site tracking exposure under GDPR and DPDP rules.`
        );
        penalty += 20;
    }

    if (!hasConsentBanner && (totalCookies > 0 || detectedTrackers.length > 0 || storageTrackingKeysCount > 0)) {
        findings.push(
            'Missing Consent Management Platform (CMP): No visible cookie consent banner was detected prior to user interaction while cookies, storage identifiers, or trackers were active.'
        );
        penalty += 20;
    }

    if (storageTrackingKeysCount > 0) {
        findings.push(
            `Pre-consent browser storage identifiers: ${storageTrackingKeysCount} known tracking key(s) were written to localStorage/sessionStorage on initial load before user consent.`
        );
        penalty += 10;
    }

    if (excessiveLifetimeCookiesCount > 0) {
        findings.push(
            `Excessive cookie lifetime: ${excessiveLifetimeCookiesCount} cookie(s) have an expiration exceeding 365 days, above typical GDPR/ePrivacy retention guidance.`
        );
        penalty += 8;
    }

    if (consentModeV2 === 'Default Granted') {
        findings.push(
            'Google Consent Mode v2 misconfiguration: Consent defaults appear set to "granted" prior to user choice instead of "denied".'
        );
        penalty += 15;
    }

    if (!hasPrivacyPolicyLink) {
        findings.push(
            'Missing Privacy Policy link: No link to a Privacy Policy or Privacy Notice was found on the page. Notice and transparency disclosures are mandatory under GDPR Art. 13 and India DPDP Act Sec. 5.'
        );
        penalty += totalCookies > 0 || detectedTrackers.length > 0 ? 15 : 10;
    }

    if (findings.length === 0) {
        findings.push(
            'No pre-consent third-party trackers, storage identifiers, or third-party cookies were detected on initial load, and a Privacy Policy link is present.'
        );
    }

    const complianceScore = Math.max(0, Math.min(100, 100 - penalty));

    let complianceRiskLevel = 'Low';
    if (
        detectedTrackers.length > 0 ||
        thirdPartyCookiesCount > 0 ||
        consentRespectStatus === 'Violated' ||
        complianceScore < 65
    ) {
        complianceRiskLevel = 'High';
    } else if (findings.length > 1 || !hasPrivacyPolicyLink || complianceScore < 95) {
        complianceRiskLevel = 'Medium';
    }

    return { complianceRiskLevel, complianceScore, findings };
}
