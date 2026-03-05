import type { LicenseStore } from '../store/license-store.js';
import type { ListLicensesInput } from '../core/types.js';

export const listLicensesDefinition = {
    name: 'asp_list_licenses',
    description:
        '列出所有活跃的技能授权，包括每个授权的剩余调用次数、到期时间和使用情况。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            skill_id: {
                type: 'string',
                description: '可选：只查看特定技能的授权',
            },
            include_expired: {
                type: 'boolean',
                description: '是否包含已过期的授权，默认 false',
            },
        },
    },
};

export function handleListLicenses(
    licenseStore: LicenseStore,
    input: ListLicensesInput,
): { content: { type: 'text'; text: string }[] } {
    const licenses = licenseStore.list({
        skill_id: input.skill_id,
        include_expired: input.include_expired,
    });

    const enriched = licenses.map((l) => ({
        ...l,
        remaining_invocations:
            l.max_invocations !== null
                ? Math.max(0, l.max_invocations - l.invocations_used)
                : null,
    }));

    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify({ licenses: enriched, total: enriched.length }, null, 2),
            },
        ],
    };
}
