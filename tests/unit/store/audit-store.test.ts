import { describe, it, expect, beforeEach } from 'vitest';
import { initMemoryDatabase } from '../../../src/store/database.js';
import { AuditStore } from '../../../src/store/audit-store.js';
import { SkillStore } from '../../../src/store/skill-store.js';

describe('AuditStore', () => {
    let auditStore: AuditStore;
    let skillStore: SkillStore;

    beforeEach(() => {
        const db = initMemoryDatabase();
        auditStore = new AuditStore(db);
        skillStore = new SkillStore(db);
    });

    describe('log', () => {
        it('should write an audit entry', () => {
            const entry = auditStore.log({
                action: 'check_respond',
                request_summary: '测试请求',
            });
            expect(entry.id).toMatch(/^audit_/);
            expect(entry.action).toBe('check_respond');
        });

        it('should include all fields', () => {
            const skill = skillStore.create({ name: 'Test', protection_level: 1 });
            const entry = auditStore.log({
                skill_id: skill.id,
                caller_agent_id: 'agent_test',
                action: 'check_respond',
                request_summary: '摘要',
                fields_removed: ['reasoning_steps', 'methodology'],
                protection_level_applied: 1,
                blocked: true,
                block_reason: 'attempted_reasoning_extraction',
                original_length: 1000,
                filtered_length: 200,
            });
            expect(entry.skill_id).toBe(skill.id);
            expect(entry.blocked).toBe(true);
            expect(entry.fields_removed).toEqual(['reasoning_steps', 'methodology']);
        });
    });

    describe('query', () => {
        it('should query by skill_id', () => {
            const skill = skillStore.create({ name: 'X', protection_level: 1 });
            auditStore.log({ skill_id: skill.id, action: 'check_respond' });
            auditStore.log({ action: 'check_respond' }); // no skill_id
            const results = auditStore.query({ skill_id: skill.id });
            expect(results).toHaveLength(1);
        });

        it('should query by caller_agent_id', () => {
            auditStore.log({ caller_agent_id: 'agent_a', action: 'check_respond' });
            auditStore.log({ caller_agent_id: 'agent_b', action: 'check_respond' });
            const results = auditStore.query({ caller_agent_id: 'agent_a' });
            expect(results).toHaveLength(1);
        });

        it('should return results in reverse chronological order', () => {
            auditStore.log({ action: 'check_respond', request_summary: 'first' });
            auditStore.log({ action: 'check_respond', request_summary: 'second' });
            const results = auditStore.query();
            expect(results[0].request_summary).toBe('second');
        });
    });

    describe('aggregate', () => {
        it('should aggregate stats', () => {
            const skill = skillStore.create({ name: 'S', protection_level: 1 });
            auditStore.log({ skill_id: skill.id, caller_agent_id: 'a1', action: 'check_respond' });
            auditStore.log({ skill_id: skill.id, caller_agent_id: 'a1', action: 'check_respond', blocked: true });
            auditStore.log({ skill_id: skill.id, caller_agent_id: 'a2', action: 'check_respond' });

            const stats = auditStore.aggregate();
            expect(stats.total_calls).toBe(3);
            expect(stats.unique_callers).toBe(2);
            expect(stats.blocked_calls).toBe(1);
        });
    });

    describe('getRecentBlocked', () => {
        it('should return only blocked entries', () => {
            auditStore.log({ action: 'check_respond', blocked: false });
            auditStore.log({ action: 'check_respond', blocked: true, block_reason: 'test' });
            const blocked = auditStore.getRecentBlocked();
            expect(blocked).toHaveLength(1);
            expect(blocked[0].block_reason).toBe('test');
        });
    });
});
