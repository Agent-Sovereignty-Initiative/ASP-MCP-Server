import type { LicenseStore } from '../store/license-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { RevokeLicenseInput } from '../core/types.js';

export const revokeLicenseDefinition = {
    name: 'asp_revoke_license',
    description: '立即撤销一个已授予的技能使用授权。撤销后对方将无法继续调用该技能。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            license_id: { type: 'string', description: '授权 ID' },
            reason: { type: 'string', description: '撤销原因' },
        },
        required: ['license_id'],
    },
};

export function handleRevokeLicense(
    licenseStore: LicenseStore,
    auditStore: AuditStore,
    input: RevokeLicenseInput,
): { content: { type: 'text'; text: string }[] } {
    const license = licenseStore.revoke(input.license_id, input.reason);

    auditStore.log({
        skill_id: license.skill_id,
        caller_agent_id: license.grantee_agent_id,
        action: 'license_revoked',
        request_summary: `撤销授权 ${input.license_id}${input.reason ? `，原因: ${input.reason}` : ''}`,
    });

    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify(
                    { ...license, message: '授权已撤销。对方将无法继续调用该技能。' },
                    null,
                    2,
                ),
            },
        ],
    };
}
