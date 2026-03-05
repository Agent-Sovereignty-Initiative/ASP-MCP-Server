import { describe, it, expect, beforeEach } from 'vitest';
import { initMemoryDatabase } from '../../../src/store/database.js';
import { SkillStore } from '../../../src/store/skill-store.js';
import type { ProtectionLevel } from '../../../src/core/types.js';

describe('SkillStore', () => {
    let store: SkillStore;

    beforeEach(() => {
        const db = initMemoryDatabase();
        store = new SkillStore(db);
    });

    describe('create', () => {
        it('should create a skill with required fields', () => {
            const skill = store.create({ name: '财务分析', protection_level: 1 });
            expect(skill.id).toMatch(/^skill_/);
            expect(skill.name).toBe('财务分析');
            expect(skill.protection_level).toBe(1);
            expect(skill.status).toBe('active');
            expect(skill.tags).toEqual([]);
        });

        it('should create a skill with all fields', () => {
            const skill = store.create({
                name: '数据清洗',
                description: '清洗和标准化数据',
                protection_level: 2,
                tags: ['data', 'cleaning'],
            });
            expect(skill.description).toBe('清洗和标准化数据');
            expect(skill.tags).toEqual(['data', 'cleaning']);
        });

        it('should update existing skill with same name (idempotent)', () => {
            const first = store.create({ name: '财务分析', protection_level: 1 });
            const second = store.create({ name: '财务分析', protection_level: 2 });
            expect(second.id).toBe(first.id);
            expect(second.protection_level).toBe(2);
        });

        it('should reject invalid protection level', () => {
            expect(() =>
                store.create({ name: 'test', protection_level: 5 as ProtectionLevel }),
            ).toThrow('无效的保护级别');
        });
    });

    describe('getById', () => {
        it('should return a skill by ID', () => {
            const created = store.create({ name: '测试', protection_level: 1 });
            const found = store.getById(created.id);
            expect(found.name).toBe('测试');
        });

        it('should throw for non-existent ID', () => {
            expect(() => store.getById('skill_nonexistent')).toThrow('技能不存在');
        });
    });

    describe('list', () => {
        it('should list all active skills', () => {
            store.create({ name: 'A', protection_level: 1 });
            store.create({ name: 'B', protection_level: 2 });
            store.create({ name: 'C', protection_level: 3 });
            const skills = store.list();
            expect(skills).toHaveLength(3);
        });

        it('should filter by protection level', () => {
            store.create({ name: 'A', protection_level: 1 });
            store.create({ name: 'B', protection_level: 2 });
            store.create({ name: 'C', protection_level: 1 });
            const level1 = store.list({ protection_level: 1 });
            expect(level1).toHaveLength(2);
        });

        it('should not list archived skills by default', () => {
            const skill = store.create({ name: 'A', protection_level: 1 });
            store.archive(skill.id);
            const skills = store.list();
            expect(skills).toHaveLength(0);
        });
    });

    describe('update', () => {
        it('should update skill fields', () => {
            const skill = store.create({ name: 'A', protection_level: 1 });
            const updated = store.update(skill.id, {
                name: 'B',
                protection_level: 3,
            });
            expect(updated.name).toBe('B');
            expect(updated.protection_level).toBe(3);
        });

        it('should throw for non-existent skill', () => {
            expect(() => store.update('skill_nope', { name: 'X' })).toThrow('技能不存在');
        });
    });

    describe('archive', () => {
        it('should archive a skill', () => {
            const skill = store.create({ name: 'A', protection_level: 1 });
            store.archive(skill.id);
            const found = store.getById(skill.id);
            expect(found.status).toBe('archived');
        });

        it('should be idempotent', () => {
            const skill = store.create({ name: 'A', protection_level: 1 });
            store.archive(skill.id);
            store.archive(skill.id); // second call should not throw
            expect(store.getById(skill.id).status).toBe('archived');
        });
    });
});
