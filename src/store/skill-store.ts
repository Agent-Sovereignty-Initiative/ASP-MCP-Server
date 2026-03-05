import type Database from 'better-sqlite3';
import type { Skill, ProtectionLevel, SkillStatus } from '../core/types.js';
import { SkillNotFoundError, InvalidProtectionLevelError } from '../core/errors.js';
import { generateId } from '../utils/id.js';

export class SkillStore {
    private db: Database.Database;

    constructor(db: Database.Database) {
        this.db = db;
    }

    /**
     * Create a new skill. If a skill with the same name already exists (and is active),
     * update it instead (idempotent behavior).
     */
    create(input: {
        name: string;
        description?: string;
        protection_level: ProtectionLevel;
        tags?: string[];
    }): Skill {
        this.validateProtectionLevel(input.protection_level);

        const now = new Date().toISOString();

        // Check for existing skill with same name (idempotent)
        const existing = this.db
            .prepare('SELECT * FROM skills WHERE name = ? AND status = ?')
            .get(input.name, 'active') as RawSkill | undefined;

        if (existing) {
            return this.update(existing.id, {
                description: input.description,
                protection_level: input.protection_level,
                tags: input.tags,
            });
        }

        const skill: RawSkill = {
            id: generateId('skill'),
            name: input.name,
            description: input.description ?? null,
            protection_level: input.protection_level,
            tags: JSON.stringify(input.tags ?? []),
            status: 'active',
            created_at: now,
            updated_at: now,
        };

        this.db
            .prepare(
                `INSERT INTO skills (id, name, description, protection_level, tags, status, created_at, updated_at)
         VALUES (@id, @name, @description, @protection_level, @tags, @status, @created_at, @updated_at)`,
            )
            .run(skill);

        return this.toSkill(skill);
    }

    /**
     * Get a skill by ID.
     */
    getById(id: string): Skill {
        const row = this.db.prepare('SELECT * FROM skills WHERE id = ?').get(id) as RawSkill | undefined;
        if (!row) throw new SkillNotFoundError(id);
        return this.toSkill(row);
    }

    /**
     * List skills with optional filters.
     */
    list(filter?: { protection_level?: ProtectionLevel; status?: SkillStatus }): Skill[] {
        let sql = 'SELECT * FROM skills WHERE 1=1';
        const params: Record<string, unknown> = {};

        if (filter?.protection_level !== undefined) {
            sql += ' AND protection_level = @protection_level';
            params.protection_level = filter.protection_level;
        }

        if (filter?.status !== undefined) {
            sql += ' AND status = @status';
            params.status = filter.status;
        } else {
            // Default: only active skills
            sql += ' AND status = @status';
            params.status = 'active';
        }

        sql += ' ORDER BY created_at DESC';

        const rows = this.db.prepare(sql).all(params) as RawSkill[];
        return rows.map((r) => this.toSkill(r));
    }

    /**
     * Update an existing skill.
     */
    update(
        id: string,
        data: {
            name?: string;
            description?: string;
            protection_level?: ProtectionLevel;
            tags?: string[];
        },
    ): Skill {
        // Ensure skill exists
        this.getById(id);

        if (data.protection_level !== undefined) {
            this.validateProtectionLevel(data.protection_level);
        }

        const now = new Date().toISOString();
        const sets: string[] = ['updated_at = @updated_at'];
        const params: Record<string, unknown> = { id, updated_at: now };

        if (data.name !== undefined) {
            sets.push('name = @name');
            params.name = data.name;
        }
        if (data.description !== undefined) {
            sets.push('description = @description');
            params.description = data.description;
        }
        if (data.protection_level !== undefined) {
            sets.push('protection_level = @protection_level');
            params.protection_level = data.protection_level;
        }
        if (data.tags !== undefined) {
            sets.push('tags = @tags');
            params.tags = JSON.stringify(data.tags);
        }

        this.db.prepare(`UPDATE skills SET ${sets.join(', ')} WHERE id = @id`).run(params);

        return this.getById(id);
    }

    /**
     * Archive (soft-delete) a skill.
     */
    archive(id: string): void {
        const skill = this.getById(id);
        if (skill.status === 'archived') return; // idempotent
        this.db
            .prepare('UPDATE skills SET status = ?, updated_at = ? WHERE id = ?')
            .run('archived', new Date().toISOString(), id);
    }

    /**
     * Find skills by name (for auto-matching in check_before_respond).
     */
    findByName(name: string): Skill | undefined {
        const row = this.db
            .prepare('SELECT * FROM skills WHERE name = ? AND status = ?')
            .get(name, 'active') as RawSkill | undefined;
        return row ? this.toSkill(row) : undefined;
    }

    /**
     * Get all active skills (for content matching).
     */
    getAllActive(): Skill[] {
        return this.list({ status: 'active' });
    }

    private validateProtectionLevel(level: number): asserts level is ProtectionLevel {
        if (level !== 1 && level !== 2 && level !== 3) {
            throw new InvalidProtectionLevelError(level);
        }
    }

    private toSkill(raw: RawSkill): Skill {
        return {
            ...raw,
            tags: JSON.parse(raw.tags) as string[],
        };
    }
}

/** Raw row shape from SQLite (tags stored as JSON string) */
interface RawSkill {
    id: string;
    name: string;
    description: string | null;
    protection_level: ProtectionLevel;
    tags: string; // JSON string
    status: SkillStatus;
    created_at: string;
    updated_at: string;
}
