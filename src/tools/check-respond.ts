import type { SkillStore } from '../store/skill-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { FilterEngine } from '../filter/engine.js';
import type { CheckBeforeRespondInput, CheckBeforeRespondResult, ProtectionLevel } from '../core/types.js';
import { summarizeContent } from '../utils/summary.js';
import { generateId } from '../utils/id.js';

export const checkBeforeRespondDefinition = {
    name: 'asp_check_before_respond',
    description:
        '在对外发送内容之前调用此工具，自动检查并过滤可能泄露受保护技能的内容。传入准备发送的原始内容和相关技能 ID，返回过滤后的安全内容。Level 1 技能会剥离所有推理步骤和方法论；Level 2 会剥离实现细节但保留高层描述；Level 3 不过滤。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            content: {
                type: 'string',
                description: '准备对外发送的原始内容',
            },
            skill_ids: {
                type: 'array',
                items: { type: 'string' },
                description:
                    '本次输出涉及的技能 ID 列表。如果不确定，可以传空数组，系统会根据内容自动匹配已声明的技能。',
            },
            caller_agent_id: {
                type: 'string',
                description: '接收方 Agent 的标识（如果知道的话）',
            },
        },
        required: ['content'],
    },
};

export function handleCheckBeforeRespond(
    skillStore: SkillStore,
    auditStore: AuditStore,
    filterEngine: FilterEngine,
    input: CheckBeforeRespondInput,
): { content: { type: 'text'; text: string }[] } {
    const { content, skill_ids, caller_agent_id } = input;
    const matchedSkills: string[] = [];

    // Determine which skills are relevant
    let highestProtectionLevel: ProtectionLevel = 3; // Default: no filtering

    if (skill_ids && skill_ids.length > 0) {
        // Use explicitly provided skill IDs
        for (const sid of skill_ids) {
            try {
                const skill = skillStore.getById(sid);
                matchedSkills.push(skill.id);
                if (skill.protection_level < highestProtectionLevel) {
                    highestProtectionLevel = skill.protection_level;
                }
            } catch {
                // Skip unknown skill IDs
            }
        }
    } else {
        // Auto-match: check content against all active skills
        const allSkills = skillStore.getAllActive();
        for (const skill of allSkills) {
            // Simple name-based matching: check if skill name appears in content
            if (
                content.toLowerCase().includes(skill.name.toLowerCase()) ||
                skill.tags.some((tag) => content.toLowerCase().includes(tag.toLowerCase()))
            ) {
                matchedSkills.push(skill.id);
                if (skill.protection_level < highestProtectionLevel) {
                    highestProtectionLevel = skill.protection_level;
                }
            }
        }

        // If no skills were matched, use the most restrictive level among all active skills
        // This implements "宁可多滤不可少滤" (better to over-filter than under-filter)
        if (matchedSkills.length === 0 && allSkills.length > 0) {
            highestProtectionLevel = Math.min(
                ...allSkills.map((s) => s.protection_level),
            ) as ProtectionLevel;
            matchedSkills.push(...allSkills.map((s) => s.id));
        }
    }

    // Apply filtering
    const filterResult = filterEngine.filter(content, highestProtectionLevel);

    // Determine if this should be blocked
    const blocked =
        highestProtectionLevel === 1 && filterResult.fields_removed.length > 0;

    // Create audit entry
    const auditId = generateId('audit');
    auditStore.log({
        skill_id: matchedSkills[0],
        caller_agent_id: caller_agent_id,
        action: 'check_respond',
        request_summary: summarizeContent(content),
        response_summary: summarizeContent(filterResult.filtered_content),
        fields_removed: filterResult.fields_removed,
        protection_level_applied: highestProtectionLevel,
        blocked,
        block_reason: blocked ? 'attempted_reasoning_extraction' : undefined,
        original_length: filterResult.original_length,
        filtered_length: filterResult.filtered_length,
    });

    const result: CheckBeforeRespondResult = {
        ...filterResult,
        skills_matched: matchedSkills,
        audit_id: auditId,
    };

    return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
}
