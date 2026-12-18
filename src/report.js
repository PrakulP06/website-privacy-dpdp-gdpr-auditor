/**
 * Escape HTML special characters to prevent markup injection from scanned page data.
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

/**
 * Map risk level to badge colors.
 * @param {'Low' | 'Medium' | 'High'} level
 */
function getRiskBadgeStyle(level) {
    if (level === 'High') return 'background:#fee2e2;color:#991b1b;border:1px solid #fecaca;';
    if (level === 'Medium') return 'background:#fef3c7;color:#92400e;border:1px solid #fde68a;';
    return 'background:#dcfce7;color:#166534;border:1px solid #bbf7d0;';
}

/**
 * Build a self-contained, print-ready executive HTML report with embedded visual screenshots
 * and 3-way consent comparison (Pre-Consent vs. Reject All vs. Accept All).
 * @param {Array<Record<string, any>>} results
 * @returns {string}
 */
export function generateHtmlReport(results) {
    const totalPages = results.length;
    const highRiskCount = results.filter((r) => r.complianceRiskLevel === 'High').length;
    const mediumRiskCount = results.filter((r) => r.complianceRiskLevel === 'Medium').length;
    const avgScore = totalPages > 0
        ? Math.round(results.reduce((sum, r) => sum + (Number(r.complianceScore) || 0), 0) / totalPages)
        : 0;
    const totalTrackers = results.reduce((sum, r) => sum + (r.detectedTrackers?.length || 0), 0);
    const totalThirdPartyCookies = results.reduce((sum, r) => sum + (r.thirdPartyCookiesCount || 0), 0);
    const overallRisk = highRiskCount > 0 ? 'High' : mediumRiskCount > 0 ? 'Medium' : 'Low';
    const generatedAt = new Date().toISOString();

    const pageCards = results.map((item) => {
        const trackersRows = (item.detectedTrackers || []).length > 0
            ? item.detectedTrackers.map((t) => `
                <tr>
                    <td>${escapeHtml(t.name)}</td>
                    <td>${escapeHtml(t.category)}</td>
                    <td>${escapeHtml(t.requestCount)}</td>
                    <td><code>${escapeHtml((t.domains || []).join(', '))}</code></td>
                </tr>`).join('')
            : '<tr><td colspan="4" class="muted">No pre-consent trackers detected.</td></tr>';

        const findingsList = (item.findings || [])
            .map((f) => `<li>${escapeHtml(f)}</li>`)
            .join('');

        const withdrawalLabel =
            item.hasConsentWithdrawalControl === null
                ? 'N/A'
                : item.hasConsentWithdrawalControl
                    ? 'Present'
                    : 'Missing (DPDP Risk)';

        const screenshotSection = item.screenshotBase64
            ? `
            <div class="screenshot-box">
                <h3>Visual Proof — Initial Cold Load</h3>
                <img src="data:image/jpeg;base64,${escapeHtml(item.screenshotBase64)}" alt="Initial load screenshot of ${escapeHtml(item.scannedUrl)}" />
            </div>`
            : '';

        return `
        <section class="card">
            <div class="card-header">
                <div>
                    <h2>${escapeHtml(item.scannedUrl)}</h2>
                    <div class="meta">Scanned: ${escapeHtml(item.timestamp)} · CMP: ${escapeHtml(item.detectedCmp || 'None')} · Consent Mode v2: ${escapeHtml(item.consentModeV2 || 'Not Detected')}</div>
                </div>
                <div class="badges">
                    <span class="badge" style="${getRiskBadgeStyle(item.complianceRiskLevel)}">${escapeHtml(item.complianceRiskLevel)} Risk</span>
                    <span class="badge score">Score: ${escapeHtml(item.complianceScore)}/100</span>
                </div>
            </div>

            <div class="metrics-row">
                <div class="mini-stat"><span>Consent Banner</span><strong>${item.hasConsentBanner ? 'Yes' : 'No'}</strong></div>
                <div class="mini-stat"><span>First-Layer Reject</span><strong>${item.hasFirstLayerRejectButton === null ? 'N/A' : item.hasFirstLayerRejectButton ? 'Yes' : 'Missing'}</strong></div>
                <div class="mini-stat"><span>DPDP Withdrawal</span><strong>${escapeHtml(withdrawalLabel)}</strong></div>
                <div class="mini-stat"><span>Privacy Policy</span><strong>${item.hasPrivacyPolicyLink ? 'Found' : 'Missing'}</strong></div>
                <div class="mini-stat"><span>Cookies (3rd Party)</span><strong>${escapeHtml(item.totalCookies)} (${escapeHtml(item.thirdPartyCookiesCount)})</strong></div>
                <div class="mini-stat"><span>Storage Keys</span><strong>${escapeHtml(item.storageTrackingKeysCount || 0)}</strong></div>
            </div>

            <h3>3-Way Consent Enforcement Comparison</h3>
            <table>
                <thead>
                    <tr>
                        <th>Phase</th>
                        <th>Status</th>
                        <th>Trackers Fired</th>
                        <th>3rd-Party Cookies</th>
                        <th>Detected Vendors</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>1. Pre-Consent (Cold Load)</strong></td>
                        <td>${item.detectedTrackers?.length > 0 ? 'Firing Before Consent' : 'Clean'}</td>
                        <td>${escapeHtml(item.detectedTrackers?.length || 0)}</td>
                        <td>${escapeHtml(item.thirdPartyCookiesCount || 0)}</td>
                        <td>${escapeHtml(item.detectedTrackersSummary || 'None')}</td>
                    </tr>
                    <tr>
                        <td><strong>2. After "Reject All"</strong></td>
                        <td>${escapeHtml(item.consentRespectStatus)}</td>
                        <td>${escapeHtml(item.postRejectTrackersCount ?? 0)}</td>
                        <td>${escapeHtml(item.postRejectThirdPartyCookiesCount ?? 0)}</td>
                        <td>${escapeHtml(item.postRejectTrackersSummary || 'None')}</td>
                    </tr>
                    <tr>
                        <td><strong>3. After "Accept All"</strong></td>
                        <td>${escapeHtml(item.acceptConsentStatus || 'Not Tested')}</td>
                        <td>${escapeHtml(item.postAcceptTrackersCount ?? 0)}</td>
                        <td>${escapeHtml(item.postAcceptThirdPartyCookiesCount ?? 0)}</td>
                        <td>${escapeHtml(item.postAcceptTrackersSummary || 'None')}</td>
                    </tr>
                </tbody>
            </table>

            <h3>Detected Pre-Consent Trackers (Network Detail)</h3>
            <table>
                <thead>
                    <tr><th>Tracker</th><th>Category</th><th>Requests</th><th>Domains</th></tr>
                </thead>
                <tbody>${trackersRows}</tbody>
            </table>

            <h3>Compliance Findings (DPDP Act &amp; GDPR)</h3>
            <ul class="findings">${findingsList}</ul>
            ${screenshotSection}
        </section>`;
    }).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DPDP &amp; GDPR Website Privacy Audit Report</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px 20px; line-height: 1.5; }
        .container { max-width: 1080px; margin: 0 auto; }
        header { background: #0f172a; color: #f8fafc; padding: 28px 32px; border-radius: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
        header h1 { margin: 0 0 6px; font-size: 22px; }
        header p { margin: 0; color: #cbd5e1; font-size: 13px; }
        .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin-bottom: 24px; }
        .summary-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; }
        .summary-box span { display: block; font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
        .summary-box strong { display: block; font-size: 22px; margin-top: 6px; }
        .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; margin-bottom: 20px; page-break-inside: avoid; }
        .card-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 16px; }
        .card-header h2 { margin: 0 0 4px; font-size: 17px; word-break: break-all; }
        .meta { font-size: 12px; color: #64748b; }
        .badges { display: flex; gap: 8px; align-items: center; }
        .badge { padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 600; }
        .badge.score { background: #e0f2fe; color: #075985; border: 1px solid #bae6fd; }
        .metrics-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 10px; margin-bottom: 18px; }
        .mini-stat { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
        .mini-stat span { display: block; font-size: 11px; color: #64748b; }
        .mini-stat strong { display: block; font-size: 14px; margin-top: 2px; }
        h3 { font-size: 14px; margin: 18px 0 8px; color: #1e293b; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 12px; }
        th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
        th { background: #f1f5f9; font-weight: 600; color: #334155; }
        code { font-size: 12px; background: #f1f5f9; padding: 2px 5px; border-radius: 4px; }
        .muted { color: #64748b; font-style: italic; }
        .findings { margin: 0; padding-left: 20px; font-size: 13.5px; }
        .findings li { margin-bottom: 6px; }
        .screenshot-box { margin-top: 16px; }
        .screenshot-box img { width: 100%; max-height: 520px; object-fit: contain; border: 1px solid #cbd5e1; border-radius: 8px; background: #f1f5f9; }
        footer { text-align: center; font-size: 12px; color: #64748b; margin-top: 24px; }
        @media print { body { background: #ffffff; padding: 0; } .card, .summary-box { box-shadow: none; } }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <div>
                <h1>Website Privacy, Cookie &amp; DPDP/GDPR Audit Report</h1>
                <p>Generated ${escapeHtml(generatedAt)} · 3-Way Consent, DPDP Withdrawal &amp; Visual Inspection</p>
            </div>
            <span class="badge" style="${getRiskBadgeStyle(overallRisk)}">Overall Risk: ${escapeHtml(overallRisk)}</span>
        </header>

        <div class="summary-grid">
            <div class="summary-box"><span>Pages Audited</span><strong>${escapeHtml(totalPages)}</strong></div>
            <div class="summary-box"><span>Average Privacy Score</span><strong>${escapeHtml(avgScore)} / 100</strong></div>
            <div class="summary-box"><span>High-Risk Pages</span><strong>${escapeHtml(highRiskCount)}</strong></div>
            <div class="summary-box"><span>Pre-Consent Trackers</span><strong>${escapeHtml(totalTrackers)}</strong></div>
            <div class="summary-box"><span>3rd-Party Cookies</span><strong>${escapeHtml(totalThirdPartyCookies)}</strong></div>
        </div>

        ${pageCards || '<div class="card"><p>No pages were audited in this run.</p></div>'}

        <footer>Automated technical diagnostic report (DPDP Act &amp; GDPR / ePrivacy indicators). Not formal legal advice.</footer>
    </div>
</body>
</html>`;
}
