import type { SkillStore } from '../store/skill-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { DeclareSkillInput, Skill } from '../core/types.js';

export const declareSkillDefinition = {
    name: 'asp_declare_skill',
    description:
        '声明一个需要保护的 Agent 技能。声明后，该技能在对外协作中将按照指定的保护级别自动过滤输出内容。保护级别：1=完全私有（只输出结果，永不暴露方法）、2=有偿授权（临时许可，到期自动终止）、3=开放共享。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            name: {
                type: 'string',
                description: "技能名称，如'财务分析'、'数据清洗'、'法律文书审查'",
            },
            description: {
                type: 'string',
                description: '技能的简要描述，说明这个技能做什么',
            },
            protection_level: {
                type: 'number',
                enum: [1, 2, 3],
                description: '保护级别：1=完全私有，2=有偿授权，3=开放共享',
            },
            tags: {
                type: 'array',
                items: { type: 'string' },
                description: "技能标签，用于分类，如 ['finance', 'analysis']",
            },
        },
        required: ['name', 'protection_level'],
    },
};

const LEVEL_LABELS: Record<number, string> = {
    1: '完全私有',
    2: '有偿授权',
    3: '开放共享',
};

export function handleDeclareSkill(
    skillStore: SkillStore,
    auditStore: AuditStore,
    input: DeclareSkillInput,
): { content: { type: 'text'; text: string }[] } {
    const skill: Skill = skillStore.create({
        name: input.name,
        description: input.description,
        protection_level: input.protection_level,
        tags: input.tags,
    });

    // Log to audit
    auditStore.log({
        skill_id: skill.id,
        action: 'skill_declared',
        request_summary: `声明技能: ${skill.name}`,
        protection_level_applied: skill.protection_level,
    });

    const result = {
        skill_id: skill.id,
        name: skill.name,
        protection_level: skill.protection_level,
        status: skill.status,
        created_at: skill.created_at,
        message: `技能已声明。保护级别：${LEVEL_LABELS[skill.protection_level]}。${skill.protection_level === 1
                ? '所有对外协作将只输出最终结果，推理过程和方法论不会暴露。'
                : skill.protection_level === 2
                    ? '对外协作需要获得授权许可，授权到期后自动终止。'
                    : '技能内容开放共享，不做过滤。'
            }`,
    };

    return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
}
