import ExcelJS from 'exceljs';

/**
 * Style a risk badge cell with readable fill and font colors.
 * @param {import('exceljs').Cell} cell
 * @param {'Low' | 'Medium' | 'High'} level
 */
function styleRiskCell(cell, level) {
    cell.font = { bold: true, size: 11 };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };

    if (level === 'High') {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        cell.font = { bold: true, color: { argb: 'FF991B1B' } };
    } else if (level === 'Medium') {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
        cell.font = { bold: true, color: { argb: 'FF92400E' } };
    } else {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        cell.font = { bold: true, color: { argb: 'FF166534' } };
    }
}

/**
 * Apply consistent dark header styling and freeze top row on a worksheet.
 * @param {import('exceljs').Worksheet} sheet
 */
function styleHeaderRow(sheet) {
    const headerRow = sheet.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    });
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
}

/**
 * Generate a clean, multi-tab styled Microsoft Excel workbook (.xlsx) buffer from audit results.
 * @param {Array<Record<string, any>>} detailedResults
 * @returns {Promise<Buffer>}
 */
export async function generateExcelWorkbook(detailedResults) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Website Privacy, Cookie & DPDP/GDPR Tracker Auditor';
    workbook.created = new Date();

    const totalPages = detailedResults.length;
    const highRisk = detailedResults.filter((r) => r.complianceRiskLevel === 'High').length;
    const mediumRisk = detailedResults.filter((r) => r.complianceRiskLevel === 'Medium').length;
    const lowRisk = detailedResults.filter((r) => r.complianceRiskLevel === 'Low').length;
    const avgScore = totalPages > 0
        ? Math.round(detailedResults.reduce((s, r) => s + (Number(r.complianceScore) || 0), 0) / totalPages)
        : 0;
    const rejectFailures = detailedResults.filter((r) => r.consentRespectStatus === 'Violated').length;
    const missingWithdrawal = detailedResults.filter((r) => r.hasConsentWithdrawalControl === false).length;

    // Sheet 1: Executive Summary
    const summarySheet = workbook.addWorksheet('Executive Summary');
    summarySheet.columns = [
        { header: 'Metric', key: 'metric', width: 38 },
        { header: 'Value', key: 'value', width: 28 },
    ];
    styleHeaderRow(summarySheet);

    const summaryRows = [
        { metric: 'Generated At (UTC)', value: new Date().toISOString() },
        { metric: 'Total Pages Audited', value: totalPages },
        { metric: 'Average Privacy Score (0-100)', value: avgScore },
        { metric: 'High Risk Pages', value: highRisk },
        { metric: 'Medium Risk Pages', value: mediumRisk },
        { metric: 'Low Risk Pages', value: lowRisk },
        { metric: 'Pages Ignoring Reject All', value: rejectFailures },
        { metric: 'Pages Missing DPDP Withdrawal Control', value: missingWithdrawal },
    ];
    for (const row of summaryRows) {
        const added = summarySheet.addRow(row);
        added.getCell('metric').font = { bold: true };
    }

    // Sheet 2: Site Audits
    const auditSheet = workbook.addWorksheet('Site Audits');
    auditSheet.columns = [
        { header: 'Website URL', key: 'scannedUrl', width: 36 },
        { header: 'Risk Level', key: 'complianceRiskLevel', width: 13 },
        { header: 'Score (/100)', key: 'complianceScore', width: 13 },
        { header: '3-Way Comparison (Pre / Reject / Accept)', key: 'threeWayComparison', width: 44 },
        { header: 'Consent Banner', key: 'hasConsentBanner', width: 15 },
        { header: 'CMP Detected', key: 'detectedCmp', width: 18 },
        { header: 'First-Layer Reject', key: 'hasFirstLayerRejectButton', width: 18 },
        { header: 'Reject-All Status', key: 'consentRespectStatus', width: 18 },
        { header: 'Accept-All Status', key: 'acceptConsentStatus', width: 20 },
        { header: 'DPDP Withdrawal Control', key: 'hasConsentWithdrawalControl', width: 22 },
        { header: 'Privacy Policy', key: 'hasPrivacyPolicyLink', width: 14 },
        { header: 'Consent Mode v2', key: 'consentModeV2', width: 17 },
        { header: 'Total Cookies', key: 'totalCookies', width: 14 },
        { header: '3rd-Party Cookies', key: 'thirdPartyCookiesCount', width: 17 },
        { header: 'Storage Tracking Keys', key: 'storageTrackingKeysCount', width: 20 },
        { header: 'Pre-Consent Trackers', key: 'detectedTrackersSummary', width: 32 },
        { header: 'Post-Reject Trackers', key: 'postRejectTrackersSummary', width: 28 },
        { header: 'Post-Accept Trackers', key: 'postAcceptTrackersSummary', width: 28 },
        { header: 'Key Findings & Recommendations', key: 'findingsText', width: 65 },
        { header: 'Audited At (UTC)', key: 'timestamp', width: 24 },
    ];
    styleHeaderRow(auditSheet);

    for (const item of detailedResults) {
        const row = auditSheet.addRow({
            scannedUrl: item.scannedUrl,
            complianceRiskLevel: item.complianceRiskLevel,
            complianceScore: item.complianceScore,
            threeWayComparison: item.threeWayComparison,
            hasConsentBanner: item.hasConsentBanner ? 'Yes' : 'No',
            detectedCmp: item.detectedCmp || 'None',
            hasFirstLayerRejectButton:
                item.hasFirstLayerRejectButton === null ? 'N/A' : item.hasFirstLayerRejectButton ? 'Yes' : 'Missing',
            consentRespectStatus: item.consentRespectStatus,
            acceptConsentStatus: item.acceptConsentStatus,
            hasConsentWithdrawalControl:
                item.hasConsentWithdrawalControl === null ? 'N/A' : item.hasConsentWithdrawalControl ? 'Present' : 'Missing',
            hasPrivacyPolicyLink: item.hasPrivacyPolicyLink ? 'Found' : 'Missing',
            consentModeV2: item.consentModeV2,
            totalCookies: item.totalCookies,
            thirdPartyCookiesCount: item.thirdPartyCookiesCount,
            storageTrackingKeysCount: item.storageTrackingKeysCount,
            detectedTrackersSummary: item.detectedTrackersSummary || 'None',
            postRejectTrackersSummary: item.postRejectTrackersSummary || 'None',
            postAcceptTrackersSummary: item.postAcceptTrackersSummary || 'None',
            findingsText: (item.findings || []).map((f, idx) => `${idx + 1}. ${f}`).join('\n'),
            timestamp: item.timestamp,
        });

        row.alignment = { vertical: 'top', wrapText: true };
        styleRiskCell(row.getCell('complianceRiskLevel'), item.complianceRiskLevel);
        row.getCell('complianceScore').alignment = { vertical: 'top', horizontal: 'center' };
    }

    // Sheet 3: Detected Trackers (Pre-Consent, Post-Reject, Post-Accept)
    const trackerSheet = workbook.addWorksheet('Detected Trackers');
    trackerSheet.columns = [
        { header: 'Website URL', key: 'url', width: 34 },
        { header: 'Consent Phase', key: 'phase', width: 16 },
        { header: 'Tracker Name', key: 'name', width: 28 },
        { header: 'Category', key: 'category', width: 30 },
        { header: 'Requests', key: 'requestCount', width: 12 },
        { header: 'Domains', key: 'domains', width: 42 },
    ];
    styleHeaderRow(trackerSheet);

    for (const item of detailedResults) {
        const phases = [
            { label: 'Pre-Consent', list: item.detectedTrackers || [] },
            { label: 'Post-Reject', list: item.postRejectTrackers || [] },
            { label: 'Post-Accept', list: item.postAcceptTrackers || [] },
        ];
        for (const phase of phases) {
            for (const tracker of phase.list) {
                const row = trackerSheet.addRow({
                    url: item.scannedUrl,
                    phase: phase.label,
                    name: tracker.name,
                    category: tracker.category,
                    requestCount: tracker.requestCount,
                    domains: (tracker.domains || []).join(', '),
                });
                row.alignment = { vertical: 'top', wrapText: true };
            }
        }
    }

    // Sheet 4: Cookie Inventory
    const cookieSheet = workbook.addWorksheet('Cookie Inventory');
    cookieSheet.columns = [
        { header: 'Website URL', key: 'url', width: 34 },
        { header: 'Cookie Name', key: 'name', width: 24 },
        { header: 'Domain', key: 'domain', width: 28 },
        { header: 'Party', key: 'party', width: 14 },
        { header: 'Expires (Days)', key: 'expiresDays', width: 15 },
        { header: '>365 Days Flag', key: 'excessiveLifetime', width: 16 },
        { header: 'Secure', key: 'secure', width: 10 },
        { header: 'HttpOnly', key: 'httpOnly', width: 10 },
        { header: 'SameSite', key: 'sameSite', width: 12 },
    ];
    styleHeaderRow(cookieSheet);

    for (const item of detailedResults) {
        for (const cookie of item.cookies || []) {
            cookieSheet.addRow({
                url: item.scannedUrl,
                name: cookie.name,
                domain: cookie.domain,
                party: cookie.isThirdParty ? 'Third-Party' : 'First-Party',
                expiresDays: cookie.expiresDays === 0 ? 'Session' : cookie.expiresDays,
                excessiveLifetime: cookie.excessiveLifetime ? 'Yes' : 'No',
                secure: cookie.secure ? 'Yes' : 'No',
                httpOnly: cookie.httpOnly ? 'Yes' : 'No',
                sameSite: cookie.sameSite,
            });
        }
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
}
