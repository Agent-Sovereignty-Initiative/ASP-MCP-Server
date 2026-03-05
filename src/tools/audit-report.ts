import type { SkillStore } from '../store/skill-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { AuditReportInput, AuditReportResult, AuditSkillSummary, AuditBlockedEntry } from '../core/types.js';

export const auditReportDefinition = {
    name: 'asp_audit_report',
    description:
        '生成技能调用的审计报告。可以查看指定时间范围内，哪些外部 Agent 调用了你的技能、调用了多少次、有多少次被拦截等信息。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            skill_id: {
                type: 'string',
                description: '可选：只查看特定技能的审计记录',
            },
            days: {
                type: 'number',
                description: '查看最近 N 天的记录，默认 7',
            },
            caller_agent_id: {
                type: 'string',
                description: '可选：只查看特定调用方的记录',
            },
        },
    },
};

export function handleAuditReport(
    skillStore: SkillStore,
    auditStore: AuditStore,
    input: AuditReportInput,
): { content: { type: 'text'; text: string }[] } {
    const days = input.days ?? 7;

    // Date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const period = `${startDate.toISOString().split('T')[0]} ~ ${endDate.toISOString().split('T')[0]}`;

    // Aggregate stats
    const stats = auditStore.aggregate({
        skill_id: input.skill_id,
        days,
    });

    // Build skills summary
    const skillsSummary: AuditSkillSummary[] = stats.by_skill.map((s) => {
        let skillName = s.skill_id;
        try {
            const skill = skillStore.getById(s.skill_id);
            skillName = skill.name;
        } catch {
            // Skill may have been deleted
        }

        return {
            skill_id: s.skill_id,
            skill_name: skillName,
            calls: s.calls,
            blocked: s.blocked,
            top_callers: s.callers.map((c) => ({
                agent_id: c.agent_id,
                calls: c.calls,
                blocked: c.blocked,
            })),
        };
    });

    // Recent blocked entries
    const blockedLogs = auditStore.getRecentBlocked(10, { days });
    const recentBlocked: AuditBlockedEntry[] = blockedLogs.map((log) => {
        let skillName = log.skill_id ?? 'unknown';
        if (log.skill_id) {
            try {
                const skill = skillStore.getById(log.skill_id);
                skillName = skill.name;
            } catch {
                // ignore
            }
        }
        return {
            timestamp: log.created_at,
            caller: log.caller_agent_id ?? 'unknown',
            reason: log.block_reason ?? 'unknown',
            skill: skillName,
        };
    });

    const result: AuditReportResult = {
        period,
        total_calls: stats.total_calls,
        unique_callers: stats.unique_callers,
        blocked_calls: stats.blocked_calls,
        skills_summary: skillsSummary,
        recent_blocked: recentBlocked,
    };

    return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
}
