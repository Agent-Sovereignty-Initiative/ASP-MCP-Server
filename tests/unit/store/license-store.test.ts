import { describe, it, expect, beforeEach } from 'vitest';
import { initMemoryDatabase } from '../../../src/store/database.js';
import { LicenseStore } from '../../../src/store/license-store.js';
import { SkillStore } from '../../../src/store/skill-store.js';

describe('LicenseStore', () => {
    let licenseStore: LicenseStore;
    let skillStore: SkillStore;
    let skillId: string;

    beforeEach(() => {
        const db = initMemoryDatabase();
        skillStore = new SkillStore(db);
        licenseStore = new LicenseStore(db);
        const skill = skillStore.create({ name: 'TestSkill', protection_level: 2 });
        skillId = skill.id;
    });

    describe('create', () => {
        it('should create a license', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_partner',
                duration_days: 30,
                max_invocations: 100,
            });
            expect(license.id).toMatch(/^license_/);
            expect(license.status).toBe('active');
            expect(license.invocations_used).toBe(0);
            expect(license.max_invocations).toBe(100);
        });

        it('should set correct expiry date', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_partner',
                duration_days: 7,
            });
            const granted = new Date(license.granted_at);
            const expires = new Date(license.expires_at);
            const diffDays = (expires.getTime() - granted.getTime()) / (1000 * 60 * 60 * 24);
            expect(Math.round(diffDays)).toBe(7);
        });
    });

    describe('revoke', () => {
        it('should revoke an active license', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
            });
            const revoked = licenseStore.revoke(license.id, '不再需要');
            expect(revoked.status).toBe('revoked');
            expect(revoked.revoke_reason).toBe('不再需要');
        });

        it('should be idempotent (revoking twice is safe)', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
            });
            licenseStore.revoke(license.id);
            const second = licenseStore.revoke(license.id); // no throw
            expect(second.status).toBe('revoked');
        });
    });

    describe('checkAndIncrement', () => {
        it('should increment usage counter', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
                max_invocations: 10,
            });
            const updated = licenseStore.checkAndIncrement(license.id);
            expect(updated).not.toBeNull();
            expect(updated!.invocations_used).toBe(1);
        });

        it('should return null when max invocations reached', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
                max_invocations: 2,
            });
            licenseStore.checkAndIncrement(license.id);
            licenseStore.checkAndIncrement(license.id);
            const result = licenseStore.checkAndIncrement(license.id);
            expect(result).toBeNull();
        });

        it('should return null for revoked license', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_x',
                duration_days: 30,
            });
            licenseStore.revoke(license.id);
            const result = licenseStore.checkAndIncrement(license.id);
            expect(result).toBeNull();
        });
    });

    describe('list', () => {
        it('should list active licenses', () => {
            licenseStore.create({ skill_id: skillId, grantee_agent_id: 'a1', duration_days: 30 });
            licenseStore.create({ skill_id: skillId, grantee_agent_id: 'a2', duration_days: 30 });
            const licenses = licenseStore.list();
            expect(licenses).toHaveLength(2);
        });

        it('should filter by skill_id', () => {
            const skill2 = skillStore.create({ name: 'Other', protection_level: 2 });
            licenseStore.create({ skill_id: skillId, grantee_agent_id: 'a1', duration_days: 30 });
            licenseStore.create({ skill_id: skill2.id, grantee_agent_id: 'a1', duration_days: 30 });
            const filtered = licenseStore.list({ skill_id: skillId });
            expect(filtered).toHaveLength(1);
        });

        it('should exclude expired/revoked by default', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'a1',
                duration_days: 30,
            });
            licenseStore.revoke(license.id);
            const active = licenseStore.list();
            expect(active).toHaveLength(0);
        });

        it('should include expired when requested', () => {
            const license = licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'a1',
                duration_days: 30,
            });
            licenseStore.revoke(license.id);
            const all = licenseStore.list({ include_expired: true });
            expect(all).toHaveLength(1);
        });
    });

    describe('hasActiveLicense', () => {
        it('should find active license', () => {
            licenseStore.create({
                skill_id: skillId,
                grantee_agent_id: 'agent_partner',
                duration_days: 30,
            });
            const found = licenseStore.hasActiveLicense(skillId, 'agent_partner');
            expect(found).not.toBeNull();
        });

        it('should return null for no license', () => {
            const found = licenseStore.hasActiveLicense(skillId, 'agent_unknown');
            expect(found).toBeNull();
        });
    });
});
