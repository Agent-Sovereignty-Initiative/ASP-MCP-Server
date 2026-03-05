import { describe, it, expect, beforeEach } from 'vitest';
import { initMemoryDatabase } from '../../../src/store/database.js';
import { SkillStore } from '../../../src/store/skill-store.js';
import { AuditStore } from '../../../src/store/audit-store.js';
import { LicenseStore } from '../../../src/store/license-store.js';
import { FilterEngine } from '../../../src/filter/engine.js';
import { handleDeclareSkill } from '../../../src/tools/declare-skill.js';
import { handleListSkills } from '../../../src/tools/list-skills.js';
import { handleUpdateSkill } from '../../../src/tools/update-skill.js';
import { handleCheckBeforeRespond } from '../../../src/tools/check-respond.js';
import { handleAuditReport } from '../../../src/tools/audit-report.js';
import { handleGrantLicense } from '../../../src/tools/grant-license.js';
import { handleRevokeLicense } from '../../../src/tools/revoke-license.js';
import { handleListLicenses } from '../../../src/tools/list-licenses.js';

describe('MCP Tools', () => {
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

    describe('asp_declare_skill', () => {
        it('should declare a skill and return structured result', () => {
            const result = handleDeclareSkill(skillStore, auditStore, {
                name: '财务分析',
                protection_level: 1,
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.skill_id).toMatch(/^skill_/);
            expect(data.name).toBe('财务分析');
            expect(data.message).toContain('完全私有');
        });
    });

    describe('asp_list_skills', () => {
        it('should list declared skills', () => {
            handleDeclareSkill(skillStore, auditStore, { name: 'A', protection_level: 1 });
            handleDeclareSkill(skillStore, auditStore, { name: 'B', protection_level: 2 });
            const result = handleListSkills(skillStore, {});
            const data = JSON.parse(result.content[0].text);
            expect(data.total).toBe(2);
        });
    });

    describe('asp_update_skill', () => {
        it('should update a skill', () => {
            const declared = handleDeclareSkill(skillStore, auditStore, {
                name: 'A',
                protection_level: 1,
            });
            const skillId = JSON.parse(declared.content[0].text).skill_id;
            const result = handleUpdateSkill(skillStore, auditStore, {
                skill_id: skillId,
                protection_level: 3,
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.protection_level).toBe(3);
        });
    });

    describe('asp_check_before_respond', () => {
        it('should filter Level 1 content', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '财务分析',
                protection_level: 1,
                tags: ['finance'],
            });
            const result = handleCheckBeforeRespond(skillStore, auditStore, filterEngine, {
                content: '财务分析的结论：因为数据显示增长趋势，所以建议增持。',
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.protection_applied).toBe(1);
            expect(data.skills_matched.length).toBeGreaterThan(0);
        });

        it('should not filter Level 3 content', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '公开报告',
                protection_level: 3,
            });
            const original = '公开报告：因为数据好，所以加仓。';
            const result = handleCheckBeforeRespond(skillStore, auditStore, filterEngine, {
                content: original,
                skill_ids: [skillStore.list()[0].id],
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.filtered_content).toBe(original);
        });
    });

    describe('asp_audit_report', () => {
        it('should generate audit report', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '测试',
                protection_level: 1,
            });
            handleCheckBeforeRespond(skillStore, auditStore, filterEngine, {
                content: '测试内容因为分析所以结论。',
                caller_agent_id: 'agent_test',
            });
            const result = handleAuditReport(skillStore, auditStore, { days: 7 });
            const data = JSON.parse(result.content[0].text);
            expect(data.period).toBeDefined();
            expect(data.total_calls).toBeGreaterThanOrEqual(0);
        });
    });

    describe('asp_grant_license', () => {
        it('should grant license for Level 2 skill', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '数据清洗',
                protection_level: 2,
            });
            const skillId = skillStore.list()[0].id;
            const result = handleGrantLicense(skillStore, licenseStore, auditStore, {
                skill_id: skillId,
                grantee_agent_id: 'agent_partner',
                duration_days: 30,
                max_invocations: 100,
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.status).toBe('active');
            expect(data.message).toContain('已授权');
        });

        it('should reject license for Level 1 skill', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '私有技能',
                protection_level: 1,
            });
            const skillId = skillStore.list()[0].id;
            expect(() =>
                handleGrantLicense(skillStore, licenseStore, auditStore, {
                    skill_id: skillId,
                    grantee_agent_id: 'agent_x',
                    duration_days: 30,
                }),
            ).toThrow();
        });
    });

    describe('asp_revoke_license', () => {
        it('should revoke a license', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '数据清洗',
                protection_level: 2,
            });
            const skillId = skillStore.list()[0].id;
            handleGrantLicense(skillStore, licenseStore, auditStore, {
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
            });
            const licenseId = licenseStore.list()[0].id;
            const result = handleRevokeLicense(licenseStore, auditStore, {
                license_id: licenseId,
                reason: '项目结束',
            });
            const data = JSON.parse(result.content[0].text);
            expect(data.status).toBe('revoked');
        });
    });

    describe('asp_list_licenses', () => {
        it('should list active licenses', () => {
            handleDeclareSkill(skillStore, auditStore, {
                name: '数据清洗',
                protection_level: 2,
            });
            const skillId = skillStore.list()[0].id;
            handleGrantLicense(skillStore, licenseStore, auditStore, {
                skill_id: skillId,
                grantee_agent_id: 'agent_a',
                duration_days: 30,
                max_invocations: 50,
            });
            const result = handleListLicenses(licenseStore, {});
            const data = JSON.parse(result.content[0].text);
            expect(data.total).toBe(1);
            expect(data.licenses[0].remaining_invocations).toBe(50);
        });
    });
});
