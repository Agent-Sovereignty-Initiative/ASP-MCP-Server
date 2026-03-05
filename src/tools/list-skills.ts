import type { SkillStore } from '../store/skill-store.js';
import type { ListSkillsInput } from '../core/types.js';

export const listSkillsDefinition = {
    name: 'asp_list_skills',
    description: '列出所有已声明的受保护技能，包括每个技能的保护级别、调用统计和授权状态。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            protection_level: {
                type: 'number',
                enum: [1, 2, 3],
                description: '可选：只列出指定保护级别的技能',
            },
        },
    },
};

export function handleListSkills(
    skillStore: SkillStore,
    input: ListSkillsInput,
): { content: { type: 'text'; text: string }[] } {
    const skills = skillStore.list({
        protection_level: input.protection_level,
    });

    return {
        content: [{ type: 'text', text: JSON.stringify({ skills, total: skills.length }, null, 2) }],
    };
}
