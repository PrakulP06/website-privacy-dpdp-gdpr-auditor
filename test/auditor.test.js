import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    classifyRequestForTrackers,
    evaluateCompliance,
    getRegistrableDomain,
    isThirdPartyCookie,
} from '../src/auditor.js';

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

describe('isThirdPartyCookie', () => {
    it('identifies first-party subdomain and apex cookies correctly', () => {
        assert.equal(isThirdPartyCookie('.example.com', ['www.example.com']), false);
        assert.equal(isThirdPartyCookie('app.example.co.in', ['www.example.co.in']), false);
    });

    it('flags external domain cookies as third-party', () => {
        assert.equal(isThirdPartyCookie('.doubleclick.net', ['www.example.com']), true);
        assert.equal(isThirdPartyCookie('facebook.com', ['example.com']), true);
    });
});

describe('classifyRequestForTrackers', () => {
    it('detects known analytics, ads, and session-replay requests and deduplicates counts', () => {
        const hits = new Map();

        classifyRequestForTrackers('https://www.googletagmanager.com/gtag/js?id=G-12345', hits);
        classifyRequestForTrackers('https://www.google-analytics.com/g/collect?v=2', hits);
        classifyRequestForTrackers('https://connect.facebook.net/en_US/fbevents.js', hits);
        classifyRequestForTrackers('https://www.clarity.ms/tag/abc123', hits);
        classifyRequestForTrackers('https://static.hotjar.com/c/hotjar-123.js', hits);
        classifyRequestForTrackers('https://analytics.tiktok.com/i18n/pixel/events.js', hits);
        classifyRequestForTrackers('https://snap.licdn.com/li.lms-analytics/insight.min.js', hits);
        classifyRequestForTrackers('https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js', hits);
        classifyRequestForTrackers('https://cdn.segment.com/analytics.js/v1/key/analytics.min.js', hits);
        classifyRequestForTrackers('https://stats.g.doubleclick.net/j/collect', hits);
        classifyRequestForTrackers('https://example.com/assets/app.js', hits);

        assert.equal(hits.size, 9);
        assert.equal(hits.get('Google Analytics / GTM')?.requestCount, 2);
        assert.equal(hits.get('Meta Pixel')?.requestCount, 1);
        assert.equal(hits.get('DoubleClick')?.requestCount, 1);
    });

    it('ignores non-HTTP URLs and invalid URLs safely', () => {
        const hits = new Map();
        classifyRequestForTrackers('data:text/plain;base64,SGVsbG8=', hits);
        classifyRequestForTrackers('not-a-valid-url', hits);
        assert.equal(hits.size, 0);
    });
});

describe('evaluateCompliance', () => {
    it('returns Low when no trackers or third-party cookies exist and privacy policy is present', () => {
        const result = evaluateCompliance({
            hasConsentBanner: false,
            detectedCmp: null,
            hasPrivacyPolicyLink: true,
            totalCookies: 0,
            thirdPartyCookiesCount: 0,
            detectedTrackers: [],
        });

        assert.equal(result.complianceRiskLevel, 'Low');
        assert.equal(result.findings.length, 1);
    });

    it('returns Medium when only the privacy policy link is missing on an otherwise clean page', () => {
        const result = evaluateCompliance({
            hasConsentBanner: false,
            detectedCmp: null,
            hasPrivacyPolicyLink: false,
            totalCookies: 0,
            thirdPartyCookiesCount: 0,
            detectedTrackers: [],
        });

        assert.equal(result.complianceRiskLevel, 'Medium');
        assert.match(result.findings[0], /Missing Privacy Policy link/);
    });

    it('returns High when trackers fire pre-consent even with a CMP banner present', () => {
        const result = evaluateCompliance({
            hasConsentBanner: true,
            detectedCmp: 'OneTrust',
            hasPrivacyPolicyLink: true,
            totalCookies: 4,
            thirdPartyCookiesCount: 2,
            detectedTrackers: [
                {
                    name: 'Google Analytics / GTM',
                    category: 'Analytics & Tag Management',
                    requestCount: 2,
                    domains: ['www.googletagmanager.com'],
                },
            ],
        });

        assert.equal(result.complianceRiskLevel, 'High');
        assert.equal(result.findings.length, 2);
        assert.match(result.findings[0], /OneTrust/);
    });
});
