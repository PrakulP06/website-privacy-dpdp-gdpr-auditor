import { Actor, log } from 'apify';
import { PlaywrightCrawler } from 'crawlee';
import {
    analyzeCookies,
    classifyRequestForTrackers,
    detectStorageTrackers,
    evaluateCompliance,
    formatThreeWayComparison,
    getRegistrableDomain,
    serializeTrackers,
} from './auditor.js';
import { generateExcelWorkbook } from './excelReport.js';
import { generateHtmlReport } from './report.js';

const KNOWN_REJECT_SELECTORS = [
    '#onetrust-reject-all-handler',
    '.onetrust-close-btn-handler.banner-close-button',
    '#CybotCookiebotDialogBodyButtonDecline',
    '[data-cky-tag="reject-button"]',
    '.cky-btn-reject',
    '#didomi-notice-disagree-button',
    '.qc-cmp2-summary-buttons button[mode="secondary"]',
];

const KNOWN_ACCEPT_SELECTORS = [
    '#onetrust-accept-btn-handler',
    '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
    '#CybotCookiebotDialogBodyButtonAccept',
    '[data-cky-tag="accept-button"]',
    '.cky-btn-accept',
    '#didomi-notice-agree-button',
    '.qc-cmp2-summary-buttons button[mode="primary"]',
];

const KNOWN_WITHDRAWAL_SELECTORS = [
    '#ot-sdk-btn-floating',
    '.ot-sdk-show-settings',
    '#onetrust-pc-btn-handler',
    '#CookiebotWidget',
    '.CookiebotWidget-open',
    '.cky-btn-revisit',
    '[data-cky-tag="revisit-consent"]',
    '#didomi-popup-open-button',
    '.qc-cmp-persistent-link',
];

const HIGH_VALUE_PATH_PATTERN = /\/(privacy|cookie|cookies|pricing|plans|checkout|cart|signup|register|login|contact|about|terms)/i;

/**
 * Inspect the live DOM, open Shadow DOMs, and child frames for CMPs, generic cookie banners,
 * and whether a first-layer Reject / Decline choice is present alongside Accept.
 * @param {import('playwright').Page} page
 */
async function inspectConsentBanner(page) {
    const evaluateFrame = async (frameOrPage) => frameOrPage.evaluate(() => {
        const isElementVisible = (el) => {
            if (!el) return false;
            const style = window.getComputedStyle(el);
            if (
                style.display === 'none' ||
                style.visibility === 'hidden' ||
                parseFloat(style.opacity || '1') === 0
            ) {
                return false;
            }
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        };

        const acceptPattern = /\b(accept all|accept|agree|allow all|allow|got it|i agree|consent)\b/i;
        const rejectPattern = /\b(reject all|reject|decline all|decline|deny all|deny|refuse all|refuse|necessary only|essential only|only necessary|only essential|disagree|opt out|continue without accepting)\b/i;
        const managePattern = /\b(manage|preferences|settings|customize|customise|options|details)\b/i;

        const analyzeBannerControls = (root) => {
            const controls = Array.from(root.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'));
            let hasAcceptButton = false;
            let hasRejectButton = false;
            let hasManageButton = false;

            for (const ctrl of controls) {
                if (!isElementVisible(ctrl)) continue;
                const label = (
                    ctrl.innerText ||
                    ctrl.textContent ||
                    ctrl.getAttribute('aria-label') ||
                    ctrl.getAttribute('value') ||
                    ''
                ).replace(/\s+/g, ' ').trim();
                if (!label) continue;

                if (rejectPattern.test(label)) hasRejectButton = true;
                else if (acceptPattern.test(label)) hasAcceptButton = true;
                else if (managePattern.test(label)) hasManageButton = true;
            }

            return { hasAcceptButton, hasRejectButton, hasManageButton };
        };

        const knownCmpSelectors = [
            { name: 'OneTrust', selectors: ['#onetrust-banner-sdk', '#onetrust-consent-sdk', '.onetrust-pc-dark-filter'] },
            { name: 'Cookiebot', selectors: ['#CybotCookiebotDialog', '#CookiebotWidget', '[id^="CybotCookiebotDialogBody"]'] },
            { name: 'CookieYes', selectors: ['#cky-consent', '.cky-consent-container', '.cky-banner-element', '[data-cky-tag="notice"]'] },
            { name: 'Didomi', selectors: ['#didomi-host', '#didomi-notice', '.didomi-popup-container'] },
            { name: 'Quantcast', selectors: ['#qc-cmp2-container', '.qc-cmp2-container', '.qc-cmp-ui-container'] },
        ];

        for (const cmp of knownCmpSelectors) {
            for (const selector of cmp.selectors) {
                const el = document.querySelector(selector);
                if (el && isElementVisible(el)) {
                    const controls = analyzeBannerControls(el);
                    return {
                        hasConsentBanner: true,
                        detectedCmp: cmp.name,
                        hasFirstLayerRejectButton: controls.hasRejectButton,
                        hasAcceptButton: controls.hasAcceptButton,
                        hasManageButton: controls.hasManageButton,
                    };
                }
            }
        }

        const allNodes = document.querySelectorAll('*');
        for (const host of allNodes) {
            if (!host.shadowRoot) continue;
            const shadowText = (host.shadowRoot.textContent || '').trim();
            if (
                shadowText &&
                shadowText.length <= 3500 &&
                /\bcookie(s)?\b/i.test(shadowText) &&
                /\b(accept|agree|consent|allow|reject|decline|manage preferences|cookie settings)\b/i.test(shadowText)
            ) {
                const controls = analyzeBannerControls(host.shadowRoot);
                return {
                    hasConsentBanner: true,
                    detectedCmp: 'Shadow DOM Cookie Banner',
                    hasFirstLayerRejectButton: controls.hasRejectButton,
                    hasAcceptButton: controls.hasAcceptButton,
                    hasManageButton: controls.hasManageButton,
                };
            }
        }

        const candidateSelectors = [
            '[role="dialog"]',
            '[role="alertdialog"]',
            '[aria-label*="cookie" i]',
            '[aria-label*="consent" i]',
            '[id*="cookie" i]',
            '[class*="cookie" i]',
            '[id*="consent" i]',
            '[class*="consent" i]',
            'div',
            'section',
            'aside',
            'footer',
        ];

        const seen = new Set();
        const actionPattern = /\b(accept|agree|consent|allow|reject|decline|manage preferences|cookie settings)\b/i;

        for (const selector of candidateSelectors) {
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
                if (seen.has(el)) continue;
                seen.add(el);

                if (el.tagName === 'BODY' || el.tagName === 'HTML') continue;
                if (!isElementVisible(el)) continue;

                const text = (el.innerText || el.textContent || '').trim();
                if (!text || text.length > 2500) continue;

                if (/\bcookie(s)?\b/i.test(text) && actionPattern.test(text)) {
                    const controls = analyzeBannerControls(el);
                    return {
                        hasConsentBanner: true,
                        detectedCmp: 'Generic Cookie Banner',
                        hasFirstLayerRejectButton: controls.hasRejectButton,
                        hasAcceptButton: controls.hasAcceptButton,
                        hasManageButton: controls.hasManageButton,
                    };
                }
            }
        }

        return {
            hasConsentBanner: false,
            detectedCmp: null,
            hasFirstLayerRejectButton: null,
            hasAcceptButton: false,
            hasManageButton: false,
        };
    });

    const mainResult = await evaluateFrame(page);
    if (mainResult.hasConsentBanner) {
        return mainResult;
    }

    for (const frame of page.frames()) {
        if (frame === page.mainFrame()) continue;
        try {
            const frameResult = await evaluateFrame(frame);
            if (frameResult.hasConsentBanner) {
                return frameResult;
            }
        } catch {
            // Skip detached or restricted child frames.
        }
    }

    return mainResult;
}

/**
 * Click a consent action button (Reject or Accept) across main frame or child frames.
 * @param {import('playwright').Page} page
 * @param {string[]} selectors
 * @param {RegExp} textRegex
 * @returns {Promise<boolean>}
 */
async function clickConsentButton(page, selectors, textRegex) {
    const frames = [page.mainFrame(), ...page.frames().filter((f) => f !== page.mainFrame())];

    for (const frame of frames) {
        for (const selector of selectors) {
            try {
                const locator = frame.locator(selector).first();
                if (await locator.isVisible({ timeout: 400 })) {
                    await locator.click({ timeout: 2500 });
                    return true;
                }
            } catch {
                // Try next selector.
            }
        }
    }

    for (const frame of frames) {
        try {
            const buttonLocator = frame
                .locator('button, a[role="button"], [role="button"], input[type="button"], input[type="submit"]')
                .filter({ hasText: textRegex })
                .first();
            if (await buttonLocator.isVisible({ timeout: 400 })) {
                await buttonLocator.click({ timeout: 2500 });
                return true;
            }
        } catch {
            // Continue searching frames.
        }
    }

    return false;
}

/**
 * Check whether a persistent DPDP consent-withdrawal / preference-revisit widget or link is visible after banner dismissal.
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>}
 */
async function detectConsentWithdrawalControl(page) {
    return page.evaluate((knownSelectors) => {
        const isElementVisible = (el) => {
            if (!el) return false;
            const style = window.getComputedStyle(el);
            if (
                style.display === 'none' ||
                style.visibility === 'hidden' ||
                parseFloat(style.opacity || '1') === 0
            ) {
                return false;
            }
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        };

        for (const selector of knownSelectors) {
            const el = document.querySelector(selector);
            if (el && isElementVisible(el)) {
                return true;
            }
        }

        const withdrawalPattern = /\b(cookie settings|manage cookies|manage preferences|privacy preferences|consent preferences|withdraw consent|cookie preferences|your privacy choices|change consent|cookie choices)\b/i;
        const controls = document.querySelectorAll('button, a, [role="button"]');
        for (const ctrl of controls) {
            if (!isElementVisible(ctrl)) continue;
            const label = [
                ctrl.innerText || ctrl.textContent || '',
                ctrl.getAttribute('aria-label') || '',
                ctrl.getAttribute('title') || '',
            ]
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();

            if (withdrawalPattern.test(label)) {
                return true;
            }
        }

        return false;
    }, KNOWN_WITHDRAWAL_SELECTORS);
}

/**
 * Pass 2: Click Reject All, preserve first-party CMP cookies, reload, and verify tracker blocking + DPDP withdrawal control.
 */
async function verifyRejectConsentBehavior({ page, waitSeconds, firstPartyHosts }) {
    const rejectRegex = /^\s*(reject all|decline all|deny all|refuse all|reject|decline|only necessary|essential only|accept only essential|use necessary cookies only|continue without accepting)\s*$/i;
    const clicked = await clickConsentButton(page, KNOWN_REJECT_SELECTORS, rejectRegex);

    if (!clicked) {
        return {
            consentRespectStatus: 'No Reject Button',
            postRejectTrackers: [],
            postRejectThirdPartyCookiesCount: 0,
            withdrawalControlVisible: await detectConsentWithdrawalControl(page),
        };
    }

    await page.waitForTimeout(1000);

    const existingCookies = await page.context().cookies();
    const { cookies: classified } = analyzeCookies(existingCookies, firstPartyHosts);
    const firstPartyKeepList = existingCookies
        .filter((_, idx) => !classified[idx]?.isThirdParty)
        .map((c) => ({
            name: c.name,
            value: c.value,
            domain: c.domain,
            path: c.path || '/',
            expires: c.expires,
            httpOnly: c.httpOnly,
            secure: c.secure,
            sameSite: c.sameSite,
        }));

    await page.context().clearCookies();
    if (firstPartyKeepList.length > 0) {
        try {
            await page.context().addCookies(firstPartyKeepList);
        } catch {
            // Proceed safely even if a browser cookie attribute cannot be re-added.
        }
    }

    const postRejectHits = new Map();
    const listener = (req) => classifyRequestForTrackers(req.url(), postRejectHits);
    page.on('request', listener);

    try {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
        if (waitSeconds > 0) {
            await page.waitForTimeout(waitSeconds * 1000);
        }
    } catch {
        // Inspect captured activity even on reload timeout.
    } finally {
        page.off('request', listener);
    }

    const postCookies = await page.context().cookies();
    const postCookieStats = analyzeCookies(postCookies, firstPartyHosts);
    const postRejectTrackers = serializeTrackers(postRejectHits);
    const withdrawalControlVisible = await detectConsentWithdrawalControl(page);

    const violated = postRejectTrackers.length > 0 || postCookieStats.thirdPartyCookiesCount > 0;

    return {
        consentRespectStatus: violated ? 'Violated' : 'Respected',
        postRejectTrackers,
        postRejectThirdPartyCookiesCount: postCookieStats.thirdPartyCookiesCount,
        withdrawalControlVisible,
    };
}

/**
 * Pass 3: Open an isolated incognito context on the same browser, click Accept All,
 * and verify post-accept tracker activation + DPDP withdrawal control.
 */
async function verifyAcceptConsentBehavior({ browser, targetUrl, waitSeconds, firstPartyHosts }) {
    const acceptContext = await browser.newContext();
    const acceptPage = await acceptContext.newPage();
    const postAcceptHits = new Map();

    try {
        await acceptPage.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (waitSeconds > 0) {
            await acceptPage.waitForTimeout(Math.min(waitSeconds, 3) * 1000);
        }

        const acceptRegex = /^\s*(accept all|accept cookies|accept|agree|allow all|allow cookies|i agree|got it|allow)\s*$/i;
        acceptPage.on('request', (req) => classifyRequestForTrackers(req.url(), postAcceptHits));

        const clicked = await clickConsentButton(acceptPage, KNOWN_ACCEPT_SELECTORS, acceptRegex);
        if (!clicked) {
            return {
                acceptConsentStatus: 'No Accept Button',
                postAcceptTrackers: [],
                postAcceptThirdPartyCookiesCount: 0,
                withdrawalControlVisible: false,
            };
        }

        await acceptPage.waitForTimeout(Math.max(1500, waitSeconds * 1000));
        try {
            await acceptPage.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
            if (waitSeconds > 0) {
                await acceptPage.waitForTimeout(waitSeconds * 1000);
            }
        } catch {
            // Keep requests captured prior to reload timeout.
        }

        const postCookies = await acceptContext.cookies();
        const postCookieStats = analyzeCookies(postCookies, firstPartyHosts);
        const postAcceptTrackers = serializeTrackers(postAcceptHits);
        const withdrawalControlVisible = await detectConsentWithdrawalControl(acceptPage);

        return {
            acceptConsentStatus: postAcceptTrackers.length > 0 ? 'Activated' : 'No Trackers Triggered',
            postAcceptTrackers,
            postAcceptThirdPartyCookiesCount: postCookieStats.thirdPartyCookiesCount,
            withdrawalControlVisible,
        };
    } catch {
        return {
            acceptConsentStatus: 'Test Error',
            postAcceptTrackers: serializeTrackers(postAcceptHits),
            postAcceptThirdPartyCookiesCount: 0,
            withdrawalControlVisible: false,
        };
    } finally {
        await acceptContext.close();
    }
}

/**
 * Inspect anchor elements on the page for a privacy policy link.
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>}
 */
async function detectPrivacyPolicyLink(page) {
    return page.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll('a[href]'));
        const hrefPattern = /(privacy[-_]?policy|privacy[-_]?notice|\/privacy(\/|\?|$)|data[-_]?protection|datenschutz|your[-_]?privacy[-_]?choices)/i;
        const textPattern = /\b(privacy policy|privacy notice|privacy & cookies|privacy statement|data protection|your privacy choices|privacy)\b/i;

        return anchors.some((anchor) => {
            const href = (anchor.getAttribute('href') || '').trim();
            if (!href || href.startsWith('javascript:')) return false;

            const label = [
                anchor.textContent || '',
                anchor.getAttribute('aria-label') || '',
                anchor.getAttribute('title') || '',
            ]
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();

            return hrefPattern.test(href) || textPattern.test(label);
        });
    });
}

/**
 * Inspect dataLayer and inline scripts for Google Consent Mode v2 default configuration.
 * @param {import('playwright').Page} page
 * @returns {Promise<'Default Denied' | 'Default Granted' | 'Not Detected'>}
 */
async function detectConsentModeV2(page) {
    return page.evaluate(() => {
        const dl = Array.isArray(window.dataLayer) ? window.dataLayer : [];
        for (const entry of dl) {
            const serialized = JSON.stringify(entry || {});
            if (/consent/i.test(serialized) && /default/i.test(serialized) && /(ad_storage|analytics_storage)/i.test(serialized)) {
                if (/granted/i.test(serialized) && !/denied/i.test(serialized)) {
                    return 'Default Granted';
                }
                if (/denied/i.test(serialized)) {
                    return 'Default Denied';
                }
            }
        }

        const scriptsText = Array.from(document.querySelectorAll('script:not([src])'))
            .map((s) => s.textContent || '')
            .join('\n');

        const defaultConsentMatch = scriptsText.match(/gtag\s*\(\s*['"]consent['"]\s*,\s*['"]default['"]\s*,\s*\{([\s\S]*?)\}\s*\)/i);
        if (defaultConsentMatch) {
            const block = defaultConsentMatch[1];
            if (/(ad_storage|analytics_storage)\s*:\s*['"]granted['"]/i.test(block)) {
                return 'Default Granted';
            }
            if (/(ad_storage|analytics_storage)\s*:\s*['"]denied['"]/i.test(block)) {
                return 'Default Denied';
            }
        }

        return 'Not Detected';
    });
}

/**
 * Extract same-site internal URLs for optional multi-page crawling, prioritizing compliance & funnel routes.
 */
async function collectSameSiteLinks(page, currentUrl, siteRoot, limit) {
    if (limit <= 0) return [];

    const rawHrefs = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('a[href]'))
            .map((a) => a.getAttribute('href') || '')
            .filter(Boolean);
    });

    const uniqueUrls = new Set();
    for (const href of rawHrefs) {
        if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) {
            continue;
        }
        try {
            const resolved = new URL(href, currentUrl);
            if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
            if (/\.(pdf|png|jpg|jpeg|gif|svg|webp|zip|xml|css|js)$/i.test(resolved.pathname)) continue;
            if (getRegistrableDomain(resolved.hostname) !== siteRoot) continue;
            resolved.hash = '';
            uniqueUrls.add(resolved.toString());
        } catch {
            // Skip malformed links.
        }
    }

    const candidates = Array.from(uniqueUrls).filter((u) => u !== currentUrl);
    candidates.sort((a, b) => {
        const aScore = HIGH_VALUE_PATH_PATTERN.test(a) ? 0 : 1;
        const bScore = HIGH_VALUE_PATH_PATTERN.test(b) ? 0 : 1;
        return aScore - bScore;
    });

    return candidates.slice(0, limit);
}

/**
 * Read localStorage and sessionStorage keys safely from the active page.
 */
async function readBrowserStorageKeys(page) {
    try {
        return await page.evaluate(() => {
            const keys = new Set();
            try {
                for (let i = 0; i < window.localStorage.length; i += 1) {
                    const k = window.localStorage.key(i);
                    if (k) keys.add(k);
                }
            } catch {
                // Storage access restricted.
            }
            try {
                for (let i = 0; i < window.sessionStorage.length; i += 1) {
                    const k = window.sessionStorage.key(i);
                    if (k) keys.add(k);
                }
            } catch {
                // Storage access restricted.
            }
            return Array.from(keys);
        });
    } catch {
        return [];
    }
}

/**
 * Normalize and validate Actor input.
 */
async function resolveInput() {
    const rawInput = (await Actor.getInput()) || {};
    const cliUrlArg = process.argv.find((arg) => arg.startsWith('--url='))?.slice('--url='.length);

    const candidateUrls = [];
    if (Array.isArray(rawInput.startUrls)) {
        for (const entry of rawInput.startUrls) {
            if (typeof entry === 'string' && entry.trim()) {
                candidateUrls.push(entry.trim());
            } else if (entry && typeof entry.url === 'string' && entry.url.trim()) {
                candidateUrls.push(entry.url.trim());
            }
        }
    }

    const singleUrl = rawInput.targetUrl || process.env.TARGET_URL || cliUrlArg;
    if (typeof singleUrl === 'string' && singleUrl.trim()) {
        candidateUrls.unshift(singleUrl.trim());
    }

    if (candidateUrls.length === 0) {
        throw new Error('Provide at least one URL via "targetUrl" or "startUrls".');
    }

    const normalizedUrls = [];
    const seenUrls = new Set();

    for (const rawUrl of candidateUrls) {
        let parsedUrl;
        try {
            parsedUrl = new URL(rawUrl);
        } catch {
            throw new Error(`Invalid URL "${rawUrl}". Expected a full http:// or https:// URL.`);
        }
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
            throw new Error(`Unsupported protocol "${parsedUrl.protocol}" in "${rawUrl}". Only HTTP and HTTPS are supported.`);
        }
        const normalized = parsedUrl.toString();
        if (!seenUrls.has(normalized)) {
            seenUrls.add(normalized);
            normalizedUrls.push(normalized);
        }
    }

    const parsedWait = Number.isInteger(rawInput.waitSeconds)
        ? rawInput.waitSeconds
        : Number.parseInt(String(rawInput.waitSeconds ?? 3), 10);
    const waitSeconds = Number.isFinite(parsedWait) ? Math.min(Math.max(parsedWait, 0), 60) : 3;

    const parsedMaxPages = Number.isInteger(rawInput.maxPagesPerSite)
        ? rawInput.maxPagesPerSite
        : Number.parseInt(String(rawInput.maxPagesPerSite ?? 1), 10);
    const maxPagesPerSite = Number.isFinite(parsedMaxPages) ? Math.min(Math.max(parsedMaxPages, 1), 50) : 1;

    const testConsentFlows = rawInput.testRejectConsent !== false && rawInput.testConsentFlows !== false;
    const captureScreenshots = rawInput.captureScreenshots !== false;
    const proxyConfiguration = rawInput.proxyConfiguration
        ? await Actor.createProxyConfiguration(rawInput.proxyConfiguration)
        : undefined;

    return {
        seedUrls: normalizedUrls,
        waitSeconds,
        maxPagesPerSite,
        testConsentFlows,
        captureScreenshots,
        proxyConfiguration,
    };
}

await Actor.init();

try {
    const {
        seedUrls,
        waitSeconds,
        maxPagesPerSite,
        testConsentFlows,
        captureScreenshots,
        proxyConfiguration,
    } = await resolveInput();

    /** @type {Map<string, Map<string, { name: string, category: string, requestCount: number, domains: Set<string> }>>} */
    const requestTrackersByKey = new Map();
    /** @type {Map<string, number>} */
    const enqueuedCountBySite = new Map();
    /** @type {Array<Record<string, any>>} */
    const detailedAuditResults = [];
    let failedCount = 0;

    const initialRequests = seedUrls.map((url) => {
        const siteRoot = getRegistrableDomain(new URL(url).hostname);
        enqueuedCountBySite.set(siteRoot, (enqueuedCountBySite.get(siteRoot) ?? 0) + 1);
        return {
            url,
            userData: { siteRoot, isSeed: true },
        };
    });

    const maxTotalRequests = seedUrls.length * maxPagesPerSite;

    const crawler = new PlaywrightCrawler({
        proxyConfiguration,
        maxRequestsPerCrawl: maxTotalRequests,
        maxConcurrency: 3,
        maxRequestRetries: 1,
        navigationTimeoutSecs: 45,
        requestHandlerTimeoutSecs: Math.max(120, waitSeconds * 4 + 75),
        launchContext: {
            useIncognitoPages: true,
            launchOptions: {
                headless: true,
            },
        },
        preNavigationHooks: [
            async ({ page, request }, gotoOptions) => {
                gotoOptions.waitUntil = 'domcontentloaded';

                const trackerHits = new Map();
                requestTrackersByKey.set(request.uniqueKey, trackerHits);

                page.on('request', (interceptedRequest) => {
                    classifyRequestForTrackers(interceptedRequest.url(), trackerHits);
                });
            },
        ],
        async requestHandler({ page, request }) {
            log.info(`Auditing ${request.url} (waiting ${waitSeconds}s after DOMContentLoaded)...`);

            if (waitSeconds > 0) {
                await page.waitForTimeout(waitSeconds * 1000);
            }

            const finalUrl = page.url() || request.url;
            const initialHostname = new URL(request.url).hostname.toLowerCase();
            const finalHostname = new URL(finalUrl).hostname.toLowerCase();
            const firstPartyHosts = Array.from(new Set([initialHostname, finalHostname]));

            // Pass 1: Cold pre-consent inspection + screenshot.
            const rawCookies = await page.context().cookies();
            const cookieStats = analyzeCookies(rawCookies, firstPartyHosts);
            const storageKeys = await readBrowserStorageKeys(page);
            const detectedStorageKeys = detectStorageTrackers(storageKeys);

            const bannerInfo = await inspectConsentBanner(page);
            const hasPrivacyPolicyLink = await detectPrivacyPolicyLink(page);
            const consentModeV2 = await detectConsentModeV2(page);

            let screenshotBase64 = null;
            let screenshotKey = null;
            if (captureScreenshots) {
                try {
                    const screenshotBuffer = await page.screenshot({ type: 'jpeg', quality: 75, fullPage: false });
                    screenshotBase64 = screenshotBuffer.toString('base64');
                    screenshotKey = `SCREENSHOT_${detailedAuditResults.length + 1}.jpg`;
                    await Actor.setValue(screenshotKey, screenshotBuffer, { contentType: 'image/jpeg' });
                } catch {
                    // Non-fatal if screenshot capture fails on an edge page.
                }
            }

            const trackerHits = requestTrackersByKey.get(request.uniqueKey) ?? new Map();
            requestTrackersByKey.delete(request.uniqueKey);
            const detectedTrackers = serializeTrackers(trackerHits);

            // Queue additional same-site pages BEFORE interactive consent clicks mutate page state.
            const siteRoot = request.userData.siteRoot || getRegistrableDomain(finalHostname);
            const alreadyEnqueued = enqueuedCountBySite.get(siteRoot) ?? 1;
            const remainingBudget = maxPagesPerSite - alreadyEnqueued;

            if (remainingBudget > 0) {
                const sameSiteLinks = await collectSameSiteLinks(page, finalUrl, siteRoot, remainingBudget);
                if (sameSiteLinks.length > 0) {
                    enqueuedCountBySite.set(siteRoot, alreadyEnqueued + sameSiteLinks.length);
                    await crawler.addRequests(
                        sameSiteLinks.map((url) => ({
                            url,
                            userData: { siteRoot, isSeed: false },
                        }))
                    );
                }
            }

            // Pass 2 & Pass 3: 3-Way Consent Comparison (Reject All + Accept All) & India DPDP Withdrawal Check.
            let rejectCheck = {
                consentRespectStatus: bannerInfo.hasConsentBanner ? 'Not Tested' : 'No Banner',
                postRejectTrackers: [],
                postRejectThirdPartyCookiesCount: 0,
                withdrawalControlVisible: false,
            };

            let acceptCheck = {
                acceptConsentStatus: bannerInfo.hasConsentBanner ? 'Not Tested' : 'No Banner',
                postAcceptTrackers: [],
                postAcceptThirdPartyCookiesCount: 0,
                withdrawalControlVisible: false,
            };

            let hasConsentWithdrawalControl = null;

            if (testConsentFlows && bannerInfo.hasConsentBanner) {
                const browser = page.context().browser();
                const acceptPromise = browser
                    ? verifyAcceptConsentBehavior({
                          browser,
                          targetUrl: finalUrl,
                          waitSeconds,
                          firstPartyHosts,
                      })
                    : Promise.resolve(acceptCheck);

                const rejectPromise = verifyRejectConsentBehavior({
                    page,
                    waitSeconds,
                    firstPartyHosts,
                });

                [rejectCheck, acceptCheck] = await Promise.all([rejectPromise, acceptPromise]);
                hasConsentWithdrawalControl = Boolean(
                    rejectCheck.withdrawalControlVisible || acceptCheck.withdrawalControlVisible
                );
            }

            const { complianceRiskLevel, complianceScore, findings } = evaluateCompliance({
                hasConsentBanner: bannerInfo.hasConsentBanner,
                detectedCmp: bannerInfo.detectedCmp,
                hasFirstLayerRejectButton: bannerInfo.hasFirstLayerRejectButton,
                consentRespectStatus: rejectCheck.consentRespectStatus,
                postRejectTrackers: rejectCheck.postRejectTrackers,
                postRejectThirdPartyCookiesCount: rejectCheck.postRejectThirdPartyCookiesCount,
                acceptConsentStatus: acceptCheck.acceptConsentStatus,
                hasConsentWithdrawalControl,
                hasPrivacyPolicyLink,
                totalCookies: cookieStats.totalCookies,
                thirdPartyCookiesCount: cookieStats.thirdPartyCookiesCount,
                excessiveLifetimeCookiesCount: cookieStats.excessiveLifetimeCookiesCount,
                storageTrackingKeysCount: detectedStorageKeys.length,
                consentModeV2,
                detectedTrackers,
            });

            const detectedTrackersSummary =
                detectedTrackers.map((t) => `${t.name} (${t.requestCount})`).join(', ') || 'None';
            const postRejectTrackersSummary =
                rejectCheck.postRejectTrackers.map((t) => `${t.name} (${t.requestCount})`).join(', ') || 'None';
            const postAcceptTrackersSummary =
                acceptCheck.postAcceptTrackers.map((t) => `${t.name} (${t.requestCount})`).join(', ') || 'None';

            const threeWayComparison = formatThreeWayComparison({
                preConsentCount: detectedTrackers.length,
                postRejectCount: rejectCheck.postRejectTrackers.length,
                rejectConsentStatus: rejectCheck.consentRespectStatus,
                postAcceptCount: acceptCheck.postAcceptTrackers.length,
                acceptConsentStatus: acceptCheck.acceptConsentStatus,
            });

            // Flat, Excel-safe Dataset record (zero nested arrays that cause /0, /1 column sprawl!).
            const flatDatasetRecord = {
                scannedUrl: finalUrl,
                complianceRiskLevel,
                complianceScore,
                threeWayComparison,
                hasConsentBanner: bannerInfo.hasConsentBanner,
                detectedCmp: bannerInfo.detectedCmp || 'None',
                hasFirstLayerRejectButton: bannerInfo.hasFirstLayerRejectButton,
                consentRespectStatus: rejectCheck.consentRespectStatus,
                acceptConsentStatus: acceptCheck.acceptConsentStatus,
                hasConsentWithdrawalControl,
                hasPrivacyPolicyLink,
                consentModeV2,
                totalCookies: cookieStats.totalCookies,
                firstPartyCookiesCount: cookieStats.firstPartyCookiesCount,
                thirdPartyCookiesCount: cookieStats.thirdPartyCookiesCount,
                excessiveLifetimeCookiesCount: cookieStats.excessiveLifetimeCookiesCount,
                storageTrackingKeysCount: detectedStorageKeys.length,
                preConsentTrackersCount: detectedTrackers.length,
                postRejectTrackersCount: rejectCheck.postRejectTrackers.length,
                postRejectThirdPartyCookiesCount: rejectCheck.postRejectThirdPartyCookiesCount,
                postAcceptTrackersCount: acceptCheck.postAcceptTrackers.length,
                postAcceptThirdPartyCookiesCount: acceptCheck.postAcceptThirdPartyCookiesCount,
                detectedTrackersSummary,
                postRejectTrackersSummary,
                postAcceptTrackersSummary,
                findingsSummary: findings.map((f, idx) => `${idx + 1}. ${f}`).join(' | '),
                screenshotFile: screenshotKey || 'None',
                timestamp: new Date().toISOString(),
            };

            const detailedRecord = {
                ...flatDatasetRecord,
                detectedCmp: bannerInfo.detectedCmp,
                detectedTrackers,
                postRejectTrackers: rejectCheck.postRejectTrackers,
                postAcceptTrackers: acceptCheck.postAcceptTrackers,
                detectedStorageKeys,
                findings,
                cookies: cookieStats.cookies,
                screenshotBase64,
            };

            detailedAuditResults.push(detailedRecord);
            await Actor.pushData(flatDatasetRecord);
            log.info(`Audit complete for ${finalUrl} — Score: ${complianceScore}/100 (${complianceRiskLevel} Risk)`);
        },
        failedRequestHandler({ request, error }) {
            requestTrackersByKey.delete(request.uniqueKey);
            failedCount += 1;
            log.error(`Failed to audit ${request.url}: ${error.message}`);
        },
    });

    await crawler.run(initialRequests);

    const htmlReport = generateHtmlReport(detailedAuditResults);
    await Actor.setValue('REPORT.html', htmlReport, { contentType: 'text/html; charset=utf-8' });

    const excelBuffer = await generateExcelWorkbook(detailedAuditResults);
    await Actor.setValue('AUDIT_REPORT.xlsx', excelBuffer, {
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const jsonDetails = detailedAuditResults.map(({ screenshotBase64: _omit, ...rest }) => rest);
    await Actor.setValue('DETAILS.json', jsonDetails);
    await Actor.setValue('SUMMARY.json', {
        generatedAt: new Date().toISOString(),
        pagesAudited: detailedAuditResults.length,
        failedRequests: failedCount,
        highRiskPages: detailedAuditResults.filter((r) => r.complianceRiskLevel === 'High').length,
        mediumRiskPages: detailedAuditResults.filter((r) => r.complianceRiskLevel === 'Medium').length,
        lowRiskPages: detailedAuditResults.filter((r) => r.complianceRiskLevel === 'Low').length,
    });

    if (detailedAuditResults.length === 0 && failedCount > 0) {
        await Actor.fail('All target URLs failed to load during the privacy audit.');
    } else {
        await Actor.exit();
    }
} catch (error) {
    log.error(`Actor execution failed: ${error.message}`);
    await Actor.exit({ exitCode: 1 });
}
