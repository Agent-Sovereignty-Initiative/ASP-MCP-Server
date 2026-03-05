import type { SkillStore } from '../store/skill-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { UpdateSkillInput } from '../core/types.js';

export const updateSkillDefinition = {
    name: 'asp_update_skill',
    description:
        "修改一个已声明技能的保护级别或描述信息。例如将一个技能从'开放共享'升级为'完全私有'。",
    inputSchema: {
        type: 'object' as const,
        properties: {
            skill_id: { type: 'string', description: '技能 ID' },
            name: { type: 'string' },
            description: { type: 'string' },
            protection_level: {
                type: 'number',
                enum: [1, 2, 3],
            },
        },
        required: ['skill_id'],
    },
};

export function handleUpdateSkill(
    skillStore: SkillStore,
    auditStore: AuditStore,
    input: UpdateSkillInput,
): { content: { type: 'text'; text: string }[] } {
    const updated = skillStore.update(input.skill_id, {
        name: input.name,
        description: input.description,
        protection_level: input.protection_level,
    });

    auditStore.log({
        skill_id: updated.id,
        action: 'skill_updated',
        request_summary: `更新技能: ${updated.name}`,
        protection_level_applied: updated.protection_level,
    });

    return {
        content: [{ type: 'text', text: JSON.stringify(updated, null, 2) }],
    };
}
