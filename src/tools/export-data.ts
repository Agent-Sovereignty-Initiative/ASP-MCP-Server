import type { SkillStore } from '../store/skill-store.js';
import type { AuditStore } from '../store/audit-store.js';
import type { LicenseStore } from '../store/license-store.js';
import type { ExportDataInput, ExportDataResult } from '../core/types.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';

export const exportDataDefinition = {
    name: 'asp_export_data',
    description:
        '导出所有 ASP 数据为 JSON 文件，包括技能声明、审计日志和授权记录。可用于备份或迁移到新设备。',
    inputSchema: {
        type: 'object' as const,
        properties: {
            include_audit_logs: {
                type: 'boolean',
                description: '是否包含审计日志，默认 true',
            },
            output_path: {
                type: 'string',
                description: '导出文件路径，默认 ~/.asp/export.json',
            },
        },
    },
};

export function handleExportData(
    skillStore: SkillStore,
    auditStore: AuditStore,
    licenseStore: LicenseStore,
    input: ExportDataInput,
): { content: { type: 'text'; text: string }[] } {
    const includeAudit = input.include_audit_logs !== false; // default true

    let outputPath = input.output_path ?? '~/.asp/export.json';
    if (outputPath.startsWith('~')) {
        outputPath = resolve(homedir(), outputPath.slice(2));
    }

    const skills = skillStore.list({ status: undefined as unknown as undefined });
    const licenses = licenseStore.list({ include_expired: true });
    const auditLogs = includeAudit ? auditStore.query() : undefined;

    const result: ExportDataResult = {
        skills,
        licenses,
        audit_logs: auditLogs,
        exported_at: new Date().toISOString(),
        output_path: outputPath,
    };

    // Write to file
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf-8');

    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify(
                    {
                        message: `数据已导出到 ${outputPath}`,
                        skills_count: skills.length,
                        licenses_count: licenses.length,
                        audit_logs_count: auditLogs?.length ?? 0,
                        exported_at: result.exported_at,
                        output_path: outputPath,
                    },
                    null,
                    2,
                ),
            },
        ],
    };
}
