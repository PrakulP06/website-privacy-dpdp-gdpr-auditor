import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    analyzeCookies,
    classifyRequestForTrackers,
    detectStorageTrackers,
    evaluateCompliance,
    formatThreeWayComparison,
    getRegistrableDomain,
    isThirdPartyCookie,
    serializeTrackers,
} from '../src/auditor.js';
import { generateExcelWorkbook } from '../src/excelReport.js';
import { generateHtmlReport } from '../src/report.js';

describe('getRegistrableDomain', () => {
    it('normalizes leading dots and subdomains for standard TLDs', () => {
        assert.equal(getRegistrableDomain('.example.com'), 'example.com');
        assert.equal(getRegistrableDomain('www.example.com'), 'example.com');
        assert.equal(getRegistrableDomain('sub.api.example.com'), 'example.com');
    });

    it('preserves multi-part public suffixes such as co.uk and co.in', () => {
        assert.equal(getRegistrableDomain('shop.brand.co.uk'), 'brand.co.uk');
        assert.equal(getRegistrableDomain('.payments.startup.co.in'), 'startup.co.in');
    });

    it('handles localhost and IPv4 addresses verbatim', () => {
        assert.equal(getRegistrableDomain('localhost'), 'localhost');
        assert.equal(getRegistrableDomain('127.0.0.1'), '127.0.0.1');
    });
});

describe('isThirdPartyCookie & analyzeCookies', () => {
    it('identifies first-party vs third-party cookies accurately', () => {
        assert.equal(isThirdPartyCookie('.example.com', ['www.example.com']), false);
        assert.equal(isThirdPartyCookie('app.example.co.in', ['www.example.co.in']), false);
        assert.equal(isThirdPartyCookie('.doubleclick.net', ['www.example.com']), true);
    });

    it('calculates cookie lifetimes and flags >365-day cookies', () => {
        const nowMs = 1_700_000_000_000;
        const nowSec = nowMs / 1000;
        const result = analyzeCookies(
            [
                { name: 'sid', domain: 'example.com', expires: -1, secure: true, httpOnly: true, sameSite: 'Lax' },
                { name: '_ga', domain: '.example.com', expires: nowSec + 730 * 86400, secure: false, httpOnly: false, sameSite: 'None' },
                { name: 'IDE', domain: '.doubleclick.net', expires: nowSec + 390 * 86400, secure: true, httpOnly: true, sameSite: 'None' },
            ],
            ['www.example.com'],
            nowMs
        );

        assert.equal(result.totalCookies, 3);
        assert.equal(result.firstPartyCookiesCount, 2);
        assert.equal(result.thirdPartyCookiesCount, 1);
        assert.equal(result.excessiveLifetimeCookiesCount, 2);
        assert.equal(result.insecureCookiesCount, 1);
    });
});

describe('detectStorageTrackers', () => {
    it('identifies known tracking keys in localStorage/sessionStorage', () => {
        const detected = detectStorageTrackers(['theme', '_ga_ABC123', '_fbp', 'mp_12345_mixpanel', 'user_cart']);
        assert.equal(detected.length, 3);
        assert.deepEqual(
            detected.map((d) => d.vendor),
            ['Google Analytics', 'Meta Pixel', 'Mixpanel']
        );
    });
});

describe('classifyRequestForTrackers', () => {
    it('detects all 18 supported tracker families and deduplicates counts', () => {
        const hits = new Map();

        const urls = [
            'https://www.googletagmanager.com/gtag/js?id=G-12345',
            'https://www.google-analytics.com/g/collect?v=2',
            'https://www.googleadservices.com/pagead/conversion/123',
            'https://connect.facebook.net/en_US/fbevents.js',
            'https://www.clarity.ms/tag/abc123',
            'https://static.hotjar.com/c/hotjar-123.js',
            'https://analytics.tiktok.com/i18n/pixel/events.js',
            'https://snap.licdn.com/li.lms-analytics/insight.min.js',
            'https://ct.pinterest.com/v3/?tid=123',
            'https://static.ads-twitter.com/uwt.js',
            'https://sc-static.net/scevent.min.js',
            'https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js',
            'https://cdn.segment.com/analytics.js/v1/key/analytics.min.js',
            'https://cdn.amplitude.com/libs/analytics-browser-2.0.0-min.js.gz',
            'https://us.i.posthog.com/e/',
            'https://cdn.heapanalytics.com/js/heap-123.js',
            'https://edge.fullstory.com/s/fs.js',
            'https://js.hs-scripts.com/12345.js',
            'https://stats.g.doubleclick.net/j/collect',
            'https://example.com/assets/app.js',
        ];

        for (const url of urls) {
            classifyRequestForTrackers(url, hits);
        }

        const serialized = serializeTrackers(hits);
        assert.equal(serialized.length, 18);
        assert.equal(hits.get('Google Analytics / GTM')?.requestCount, 2);
    });

    it('ignores non-HTTP URLs and invalid URLs safely', () => {
        const hits = new Map();
        classifyRequestForTrackers('data:text/plain;base64,SGVsbG8=', hits);
        classifyRequestForTrackers('not-a-valid-url', hits);
        assert.equal(hits.size, 0);
    });
});

describe('formatThreeWayComparison & evaluateCompliance', () => {
    it('formats 3-way comparison summary clearly', () => {
        const text = formatThreeWayComparison({
            preConsentCount: 2,
            postRejectCount: 1,
            rejectConsentStatus: 'Violated',
            postAcceptCount: 3,
            acceptConsentStatus: 'Activated',
        });
        assert.equal(text, 'Pre-Consent: 2 | Reject: 1 (Violated) | Accept: 3 (Activated)');
    });

    it('returns Low and score 100 when clean and privacy policy is present', () => {
        const result = evaluateCompliance({
            hasConsentBanner: false,
            detectedCmp: null,
            hasPrivacyPolicyLink: true,
            totalCookies: 0,
            thirdPartyCookiesCount: 0,
            detectedTrackers: [],
        });

        assert.equal(result.complianceRiskLevel, 'Low');
        assert.equal(result.complianceScore, 100);
    });

    it('flags missing DPDP consent withdrawal control when banner is present', () => {
        const result = evaluateCompliance({
            hasConsentBanner: true,
            detectedCmp: 'CookieYes',
            hasFirstLayerRejectButton: true,
            consentRespectStatus: 'Respected',
            acceptConsentStatus: 'Activated',
            hasConsentWithdrawalControl: false,
            hasPrivacyPolicyLink: true,
            totalCookies: 0,
            thirdPartyCookiesCount: 0,
            detectedTrackers: [],
        });

        assert.equal(result.complianceRiskLevel, 'Medium');
        assert.equal(result.complianceScore, 88);
        assert.match(result.findings[0], /DPDP consent withdrawal/);
    });

    it('flags Reject-All violations and Consent Mode Default Granted as High risk', () => {
        const result = evaluateCompliance({
            hasConsentBanner: true,
            detectedCmp: 'Cookiebot',
            hasFirstLayerRejectButton: true,
            consentRespectStatus: 'Violated',
            postRejectTrackers: [{ name: 'Meta Pixel', requestCount: 1 }],
            postRejectThirdPartyCookiesCount: 1,
            acceptConsentStatus: 'Activated',
            hasConsentWithdrawalControl: true,
            hasPrivacyPolicyLink: true,
            consentModeV2: 'Default Granted',
            totalCookies: 3,
            thirdPartyCookiesCount: 1,
            excessiveLifetimeCookiesCount: 1,
            storageTrackingKeysCount: 2,
            detectedTrackers: [{ name: 'Meta Pixel', category: 'Advertising', requestCount: 2, domains: ['connect.facebook.net'] }],
        });

        assert.equal(result.complianceRiskLevel, 'High');
        assert.ok(result.complianceScore <= 20);
        assert.ok(result.findings.some((f) => /Reject All/i.test(f)));
        assert.ok(result.findings.some((f) => /Consent Mode v2/i.test(f)));
    });
});

describe('generateHtmlReport & generateExcelWorkbook', () => {
    const sampleResults = [
        {
            scannedUrl: 'https://example.com/?q=<script>alert(1)</script>',
            timestamp: '2026-12-18T00:00:00.000Z',
            complianceRiskLevel: 'High',
            complianceScore: 45,
            threeWayComparison: 'Pre-Consent: 1 | Reject: 1 (Violated) | Accept: 2 (Activated)',
            hasConsentBanner: true,
            detectedCmp: 'OneTrust',
            hasFirstLayerRejectButton: true,
            consentRespectStatus: 'Violated',
            acceptConsentStatus: 'Activated',
            hasConsentWithdrawalControl: false,
            hasPrivacyPolicyLink: true,
            consentModeV2: 'Default Denied',
            totalCookies: 2,
            thirdPartyCookiesCount: 1,
            storageTrackingKeysCount: 1,
            detectedTrackersSummary: 'Meta Pixel (2)',
            postRejectTrackersSummary: 'Meta Pixel (1)',
            postAcceptTrackersSummary: 'Meta Pixel (2), Google Analytics / GTM (1)',
            detectedTrackers: [
                { name: 'Meta Pixel', category: 'Advertising', requestCount: 2, domains: ['connect.facebook.net'] },
            ],
            postRejectTrackers: [
                { name: 'Meta Pixel', category: 'Advertising', requestCount: 1, domains: ['connect.facebook.net'] },
            ],
            postAcceptTrackers: [
                { name: 'Meta Pixel', category: 'Advertising', requestCount: 2, domains: ['connect.facebook.net'] },
            ],
            postRejectTrackersCount: 1,
            postRejectThirdPartyCookiesCount: 0,
            postAcceptTrackersCount: 1,
            postAcceptThirdPartyCookiesCount: 1,
            cookies: [
                { name: '_fbp', domain: '.example.com', isThirdParty: false, expiresDays: 90, excessiveLifetime: false, secure: true, httpOnly: false, sameSite: 'Lax' },
            ],
            findings: ['Test finding <img src=x>'],
            screenshotBase64: 'AAAA',
        },
    ];

    it('renders executive HTML report with 3-way comparison, embedded screenshot, and XSS escaping', () => {
        const html = generateHtmlReport(sampleResults);

        assert.match(html, /3-Way Consent Enforcement Comparison/);
        assert.ok(!html.includes('<script>alert(1)</script>'));
        assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
        assert.ok(html.includes('data:image/jpeg;base64,AAAA'));
    });

    it('builds a valid multi-tab XLSX Excel workbook buffer', async () => {
        const buffer = await generateExcelWorkbook(sampleResults);
        assert.ok(Buffer.isBuffer(buffer));
        assert.ok(buffer.length > 1000);
        // XLSX files are ZIP archives starting with "PK"
        assert.equal(buffer.subarray(0, 2).toString('utf8'), 'PK');
    });
});
