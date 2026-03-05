import type { SkillStore } from '../store/skill-store.js';
import type { LicenseStore } from '../store/license-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { GrantLicenseInput } from '../core/types.js';
import { ProtectionLevelMismatchError } from '../core/errors.js';

export const grantLicenseDefinition = {
    name: 'asp_grant_license',
    description:
        '为一个受保护的技能创建临时使用授权。指定被授权方、有效期和最大调用次数。到期或达到上限后自动终止。仅适用于 Level 2（有偿授权）技能。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            skill_id: {
                type: 'string',
                description: '要授权的技能 ID',
            },
            grantee_agent_id: {
                type: 'string',
                description: '被授权方的 Agent 标识',
            },
            duration_days: {
                type: 'number',
                description: '授权有效天数',
            },
            max_invocations: {
                type: 'number',
                description: '最大调用次数',
            },
            note: {
                type: 'string',
                description: '备注信息，如授权原因、价格约定等',
            },
        },
        required: ['skill_id', 'grantee_agent_id', 'duration_days'],
    },
};

export function handleGrantLicense(
    skillStore: SkillStore,
    licenseStore: LicenseStore,
    auditStore: AuditStore,
    input: GrantLicenseInput,
): { content: { type: 'text'; text: string }[] } {
    // Validate skill exists and is Level 2
    const skill = skillStore.getById(input.skill_id);
    if (skill.protection_level !== 2) {
        throw new ProtectionLevelMismatchError(input.skill_id, 2, skill.protection_level);
    }

    const license = licenseStore.create({
        skill_id: input.skill_id,
        grantee_agent_id: input.grantee_agent_id,
        duration_days: input.duration_days,
        max_invocations: input.max_invocations,
        note: input.note,
    });

    auditStore.log({
        skill_id: input.skill_id,
        caller_agent_id: input.grantee_agent_id,
        action: 'license_granted',
        request_summary: `授权 ${input.grantee_agent_id} 使用技能 ${skill.name}，有效期 ${input.duration_days} 天`,
        protection_level_applied: skill.protection_level,
    });

    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify(
                    {
                        ...license,
                        message: `已授权。有效期到 ${license.expires_at.split('T')[0]}${license.max_invocations
                                ? `，最多 ${license.max_invocations} 次调用`
                                : ''
                            }。到期会自动终止，你也可以随时让我撤销。`,
                    },
                    null,
                    2,
                ),
            },
        ],
    };
}
