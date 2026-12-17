import { Actor, log } from 'apify';
import { PlaywrightCrawler } from 'crawlee';
import {
    classifyRequestForTrackers,
    evaluateCompliance,
    isThirdPartyCookie,
} from './auditor.js';

/**
 * Inspect the live DOM and frames for known CMPs or generic visible cookie consent banners before any user click.
 * @param {import('playwright').Page} page
 * @returns {Promise<{ hasConsentBanner: boolean, detectedCmp: string | null }>}
 */
async function detectConsentBanner(page) {
    const checkDocument = async (frameOrPage) => frameOrPage.evaluate(() => {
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
                    return { hasConsentBanner: true, detectedCmp: cmp.name };
                }
            }
        }

        // Check open shadow roots of known CMP hosts (e.g., Usercentrics / modern web-component CMPs).
        const shadowHosts = document.querySelectorAll('*');
        for (const host of shadowHosts) {
            if (!host.shadowRoot) continue;
            const shadowText = (host.shadowRoot.textContent || '').trim();
            if (
                shadowText &&
                shadowText.length <= 3000 &&
                /\bcookie(s)?\b/i.test(shadowText) &&
                /\b(accept|agree|consent|allow|reject|decline|manage preferences|cookie settings)\b/i.test(shadowText)
            ) {
                return { hasConsentBanner: true, detectedCmp: 'Shadow DOM Cookie Banner' };
            }
        }

        // Generic heuristic: look for visible banner/dialog containers mentioning cookie + consent/accept action.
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
                    return { hasConsentBanner: true, detectedCmp: 'Generic Cookie Banner' };
                }
            }
        }

        return { hasConsentBanner: false, detectedCmp: null };
    });

    const mainResult = await checkDocument(page);
    if (mainResult.hasConsentBanner) {
        return mainResult;
    }

    // Check same/cross-origin child iframes (some CMPs render banners inside dedicated iframes).
    for (const frame of page.frames()) {
        if (frame === page.mainFrame()) continue;
        try {
            const frameResult = await checkDocument(frame);
            if (frameResult.hasConsentBanner) {
                return frameResult;
            }
        } catch {
            // Detached or restricted frame; skip safely.
        }
    }

    return { hasConsentBanner: false, detectedCmp: null };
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
 * Resolve and validate Actor input, supporting local CLI/env fallback if no INPUT.json is present.
 * @returns {Promise<{ targetUrl: string, waitSeconds: number }>}
 */
async function resolveInput() {
    const rawInput = (await Actor.getInput()) || {};
    const cliUrlArg = process.argv.find((arg) => arg.startsWith('--url='))?.slice('--url='.length);
    const targetUrlRaw = rawInput.targetUrl || process.env.TARGET_URL || cliUrlArg;

    if (!targetUrlRaw || typeof targetUrlRaw !== 'string') {
        throw new Error('Missing required input "targetUrl". Provide a valid http:// or https:// URL.');
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(targetUrlRaw.trim());
    } catch {
        throw new Error(`Invalid "targetUrl": "${targetUrlRaw}". Expected a full URL such as "https://example.com".`);
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error(`Unsupported protocol "${parsedUrl.protocol}" in "targetUrl". Only HTTP and HTTPS are supported.`);
    }

    const parsedWait = Number.isInteger(rawInput.waitSeconds)
        ? rawInput.waitSeconds
        : Number.parseInt(String(rawInput.waitSeconds ?? 3), 10);
    const waitSeconds = Number.isFinite(parsedWait) ? Math.min(Math.max(parsedWait, 0), 60) : 3;

    return {
        targetUrl: parsedUrl.toString(),
        waitSeconds,
    };
}

await Actor.init();

try {
    const { targetUrl, waitSeconds } = await resolveInput();
    const targetHostname = new URL(targetUrl).hostname.toLowerCase();

    /** @type {Map<string, Map<string, { name: string, category: string, requestCount: number, domains: Set<string> }>>} */
    const requestTrackersByKey = new Map();
    let crawlError = null;

    const crawler = new PlaywrightCrawler({
        maxRequestsPerCrawl: 1,
        maxRequestRetries: 1,
        navigationTimeoutSecs: 45,
        requestHandlerTimeoutSecs: Math.max(60, waitSeconds + 45),
        launchContext: {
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
            const finalHostname = new URL(finalUrl).hostname.toLowerCase();
            const firstPartyHosts = Array.from(new Set([targetHostname, finalHostname]));

            const cookies = await page.context().cookies();
            const totalCookies = cookies.length;
            const thirdPartyCookiesCount = cookies.filter((cookie) =>
                isThirdPartyCookie(cookie.domain, firstPartyHosts)
            ).length;

            const { hasConsentBanner, detectedCmp } = await detectConsentBanner(page);
            const hasPrivacyPolicyLink = await detectPrivacyPolicyLink(page);

            const trackerHits = requestTrackersByKey.get(request.uniqueKey) ?? new Map();
            requestTrackersByKey.delete(request.uniqueKey);

            const detectedTrackers = Array.from(trackerHits.values()).map((hit) => ({
                name: hit.name,
                category: hit.category,
                requestCount: hit.requestCount,
                domains: Array.from(hit.domains),
            }));

            const { complianceRiskLevel, findings } = evaluateCompliance({
                hasConsentBanner,
                detectedCmp,
                hasPrivacyPolicyLink,
                totalCookies,
                thirdPartyCookiesCount,
                detectedTrackers,
            });

            const auditResult = {
                scannedUrl: finalUrl,
                timestamp: new Date().toISOString(),
                hasConsentBanner,
                hasPrivacyPolicyLink,
                totalCookies,
                thirdPartyCookiesCount,
                detectedTrackers,
                complianceRiskLevel,
                findings,
            };

            await Actor.pushData(auditResult);
            log.info(`Audit complete for ${finalUrl} — Risk Level: ${complianceRiskLevel}`);
        },
        failedRequestHandler({ request, error }) {
            requestTrackersByKey.delete(request.uniqueKey);
            crawlError = error;
            log.error(`Failed to audit ${request.url}: ${error.message}`);
        },
    });

    await crawler.run([targetUrl]);

    if (crawlError) {
        await Actor.fail(`Audit failed for ${targetUrl}: ${crawlError.message}`);
    } else {
        await Actor.exit();
    }
} catch (error) {
    log.error(`Actor execution failed: ${error.message}`);
    await Actor.exit({ exitCode: 1 });
}
