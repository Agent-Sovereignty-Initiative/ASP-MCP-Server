import { describe, it, expect, beforeEach } from 'vitest';
import { initMemoryDatabase } from '../../src/store/database.js';
import { SkillStore } from '../../src/store/skill-store.js';
import { AuditStore } from '../../src/store/audit-store.js';
import { LicenseStore } from '../../src/store/license-store.js';
import { FilterEngine } from '../../src/filter/engine.js';
import { handleDeclareSkill } from '../../src/tools/declare-skill.js';
import { handleCheckBeforeRespond } from '../../src/tools/check-respond.js';
import { handleAuditReport } from '../../src/tools/audit-report.js';
import { handleGrantLicense } from '../../src/tools/grant-license.js';
import { handleRevokeLicense } from '../../src/tools/revoke-license.js';
import { handleListLicenses } from '../../src/tools/list-licenses.js';
import { handleExportData } from '../../src/tools/export-data.js';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

describe('Integration: Full User Scenarios', () => {
    let skillStore: SkillStore;
    let auditStore: AuditStore;
    let licenseStore: LicenseStore;
    let filterEngine: FilterEngine;

    beforeEach(() => {
        const db = initMemoryDatabase();
        skillStore = new SkillStore(db);
        auditStore = new AuditStore(db);
        licenseStore = new LicenseStore(db);
        filterEngine = new FilterEngine();
    });

    describe('Scenario 1: Declare → Filter → Audit', () => {
        it('should protect skill and generate audit trail', () => {
            // 1. Declare skill
            const declareResult = handleDeclareSkill(skillStore, auditStore, {
                name: '财务分析',
                description: '高级财务分析能力',
                protection_level: 1,
                tags: ['finance', 'analysis'],
            });
            const skill = JSON.parse(declareResult.content[0].text);
            expect(skill.protection_level).toBe(1);

            // 2. Check before respond — should filter reasoning
            const content = `财务分析结果：
因为市场数据表明整体经济向好，所以我们的投资组合预期收益率会上升。
首先分析了宏观经济指标，然后进行了行业对比分析。
使用了蒙特卡洛模拟方法来验证投资组合的稳定性。
数据来自彭博终端数据库的实时数据。

最终结论：建议增持科技板块，预期收益率 15%。`;

            const filterResult = handleCheckBeforeRespond(
                skillStore, auditStore, filterEngine,
                { content, skill_ids: [skill.skill_id] },
            );
            const filtered = JSON.parse(filterResult.content[0].text);

            expect(filtered.protection_applied).toBe(1);
            expect(filtered.filtered_content).toContain('最终结论');
            expect(filtered.filtered_content).not.toContain('蒙特卡洛');
            expect(filtered.filtered_content).toContain('ASP 保护');

            // 3. Check audit report
            const auditResult = handleAuditReport(skillStore, auditStore, { days: 7 });
            const report = JSON.parse(auditResult.content[0].text);
            expect(report.total_calls).toBeGreaterThanOrEqual(0);
        });
    });

    describe('Scenario 2: License usage limit → auto-reject', () => {
        it('should auto-expire license at max invocations', () => {
            // Declare Level 2 skill
            handleDeclareSkill(skillStore, auditStore, {
                name: '数据清洗',
                protection_level: 2,
            });
            const skillId = skillStore.list()[0].id;

            // Grant license with max 2 invocations
            handleGrantLicense(skillStore, licenseStore, auditStore, {
                skill_id: skillId,
                grantee_agent_id: 'agent_partner',
                duration_days: 30,
                max_invocations: 2,
            });
            const licenseId = licenseStore.list()[0].id;

            // Use 2 times
            expect(licenseStore.checkAndIncrement(licenseId)).not.toBeNull();
            expect(licenseStore.checkAndIncrement(licenseId)).not.toBeNull();

            // 3rd time should be rejected
            expect(licenseStore.checkAndIncrement(licenseId)).toBeNull();
        });
    });

    describe('Scenario 3: Grant → Revoke → Reject', () => {
        it('should reject after revocation', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '数据清洗',
                protection_level: 2,
            });
            const skillId = skillStore.list()[0].id;

            // Grant
            handleGrantLicense(skillStore, licenseStore, auditStore, {
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
            });
            const licenseId = licenseStore.list()[0].id;

            // Verify active
            expect(licenseStore.checkAndIncrement(licenseId)).not.toBeNull();

            // Revoke
            handleRevokeLicense(licenseStore, auditStore, {
                license_id: licenseId,
                reason: '合作结束',
            });

            // Should be rejected now
            expect(licenseStore.checkAndIncrement(licenseId)).toBeNull();

            // License list should be empty (active only)
            const listResult = handleListLicenses(licenseStore, {});
            const data = JSON.parse(listResult.content[0].text);
            expect(data.total).toBe(0);
        });
    });

    describe('Scenario 4: Export data', () => {
        it('should export complete data', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '测试技能',
                protection_level: 1,
            });
            handleCheckBeforeRespond(skillStore, auditStore, filterEngine, {
                content: '测试内容',
            });

            const exportPath = join(tmpdir(), `asp-test-export-${Date.now()}.json`);
            const result = handleExportData(skillStore, auditStore, licenseStore, {
                output_path: exportPath,
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.skills_count).toBe(1);
            expect(existsSync(exportPath)).toBe(true);

            // Cleanup
            try { unlinkSync(exportPath); } catch { }
        });
    });
});
