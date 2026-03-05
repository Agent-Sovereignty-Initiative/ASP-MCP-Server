import type { AuditStore } from '../store/audit-store.js';

export const auditSummaryResourceDefinition = {
    uri: 'asp://audit/summary',
    name: 'ASP Audit Summary',
    description: '最近 7 天的技能调用审计摘要',
    mimeType: 'application/json',
};

export function handleAuditSummaryResource(
    auditStore: AuditStore,
): { contents: { uri: string; mimeType: string; text: string }[] } {
    const stats = auditStore.aggregate({ days: 7 });
    return {
        contents: [
            {
                uri: 'asp://audit/summary',
                mimeType: 'application/json',
                text: JSON.stringify(stats, null, 2),
            },
        ],
    };
}
