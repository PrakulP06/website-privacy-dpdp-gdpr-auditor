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
        name: 'DoubleClick',
        category: 'Advertising & Retargeting',
        patterns: [
            /(^|\.)doubleclick\.net/i,
        ],
    },
];

/**
 * Common two-label public suffixes for accurate registrable domain extraction
 * without requiring an external PSL database dependency.
 */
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

    // IPv4/IPv6 addresses or localhost should be compared verbatim.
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
 * Evaluate compliance risk level and generate actionable DPDP/GDPR findings.
 * @param {object} audit
 * @param {boolean} audit.hasConsentBanner
 * @param {string | null} audit.detectedCmp
 * @param {boolean} audit.hasPrivacyPolicyLink
 * @param {number} audit.totalCookies
 * @param {number} audit.thirdPartyCookiesCount
 * @param {Array<{ name: string, category: string, requestCount: number, domains: string[] }>} audit.detectedTrackers
 * @returns {{ complianceRiskLevel: 'Low' | 'Medium' | 'High', findings: string[] }}
 */
export function evaluateCompliance({
    hasConsentBanner,
    detectedCmp,
    hasPrivacyPolicyLink,
    totalCookies,
    thirdPartyCookiesCount,
    detectedTrackers,
}) {
    const findings = [];
    let riskScore = 0;

    if (detectedTrackers.length > 0) {
        const trackerNames = detectedTrackers.map((t) => t.name).join(', ');
        if (hasConsentBanner) {
            findings.push(
                `Pre-consent tracking violation: ${detectedTrackers.length} tracker(s) (${trackerNames}) fired network requests before any user consent interaction, even though a consent banner (${detectedCmp}) is present. Under GDPR (Art. 6/7 & ePrivacy) and India's DPDP Act (Sec. 6), non-essential trackers must be blocked until affirmative consent is given.`
            );
        } else {
            findings.push(
                `Unconsented third-party tracking: ${detectedTrackers.length} tracker(s) (${trackerNames}) fired network requests on initial load without a visible cookie consent banner. This violates prior-consent obligations under GDPR/ePrivacy and affirmative consent requirements under India's DPDP Act.`
            );
        }
        riskScore += 3;
    }

    if (thirdPartyCookiesCount > 0) {
        findings.push(
            `Pre-consent third-party cookies: ${thirdPartyCookiesCount} third-party cookie(s) were set on initial page load prior to user consent, creating cross-site tracking exposure under GDPR and DPDP rules.`
        );
        riskScore += 2;
    }

    if (!hasConsentBanner && (totalCookies > 0 || detectedTrackers.length > 0)) {
        findings.push(
            'Missing Consent Management Platform (CMP): No visible cookie consent banner was detected prior to user interaction while cookies or trackers were active.'
        );
        riskScore += 2;
    }

    if (!hasPrivacyPolicyLink) {
        findings.push(
            'Missing Privacy Policy link: No link to a Privacy Policy or Privacy Notice was found on the page. Notice and transparency disclosures are mandatory under GDPR Art. 13 and India DPDP Act Sec. 5.'
        );
        riskScore += totalCookies > 0 || detectedTrackers.length > 0 ? 2 : 1;
    }

    if (findings.length === 0) {
        findings.push(
            'No pre-consent third-party trackers or third-party cookies were detected on initial load, and a Privacy Policy link is present.'
        );
    }

    let complianceRiskLevel = 'Low';
    if (riskScore >= 3) {
        complianceRiskLevel = 'High';
    } else if (riskScore >= 1) {
        complianceRiskLevel = 'Medium';
    }

    return { complianceRiskLevel, findings };
}
