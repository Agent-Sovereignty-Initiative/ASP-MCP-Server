import type Database from 'better-sqlite3';
import type { License, LicenseStatus } from '../core/types.js';
import { LicenseNotFoundError } from '../core/errors.js';
import { generateId } from '../utils/id.js';

export class LicenseStore {
    private db: Database.Database;

    constructor(db: Database.Database) {
        this.db = db;
    }

    /**
     * Create a new license.
     */
    create(input: {
        skill_id: string;
        grantee_agent_id: string;
        duration_days: number;
        max_invocations?: number;
        note?: string;
    }): License {
        const now = new Date();
        const expiresAt = new Date(now);
        expiresAt.setDate(expiresAt.getDate() + input.duration_days);

        const raw: RawLicense = {
            id: generateId('license'),
            skill_id: input.skill_id,
            grantee_agent_id: input.grantee_agent_id,
            duration_days: input.duration_days,
            max_invocations: input.max_invocations ?? null,
            invocations_used: 0,
            note: input.note ?? null,
            status: 'active',
            granted_at: now.toISOString(),
            expires_at: expiresAt.toISOString(),
            revoked_at: null,
            revoke_reason: null,
        };

        this.db
            .prepare(
                `INSERT INTO licenses
         (id, skill_id, grantee_agent_id, duration_days, max_invocations, invocations_used,
          note, status, granted_at, expires_at, revoked_at, revoke_reason)
         VALUES (@id, @skill_id, @grantee_agent_id, @duration_days, @max_invocations,
                 @invocations_used, @note, @status, @granted_at, @expires_at,
                 @revoked_at, @revoke_reason)`,
            )
            .run(raw);

        return this.toLicense(raw);
    }

    /**
     * Get a license by ID. Automatically marks expired licenses.
     */
    getById(id: string): License {
        this.expireOutdated();
        const row = this.db.prepare('SELECT * FROM licenses WHERE id = ?').get(id) as RawLicense | undefined;
        if (!row) throw new LicenseNotFoundError(id);
        return this.toLicense(row);
    }

    /**
     * List licenses with optional filters.
     */
    list(filter?: {
        skill_id?: string;
        include_expired?: boolean;
        grantee_agent_id?: string;
    }): License[] {
        this.expireOutdated();

        let sql = 'SELECT * FROM licenses WHERE 1=1';
        const params: Record<string, unknown> = {};

        if (filter?.skill_id) {
            sql += ' AND skill_id = @skill_id';
            params.skill_id = filter.skill_id;
        }

        if (filter?.grantee_agent_id) {
            sql += ' AND grantee_agent_id = @grantee_agent_id';
            params.grantee_agent_id = filter.grantee_agent_id;
        }

        if (!filter?.include_expired) {
            sql += ' AND status = @status';
            params.status = 'active';
        }

        sql += ' ORDER BY granted_at DESC';

        const rows = this.db.prepare(sql).all(params) as RawLicense[];
        return rows.map((r) => this.toLicense(r));
    }

    /**
     * Revoke a license. Idempotent — revoking an already revoked/expired license is a no-op.
     */
    revoke(id: string, reason?: string): License {
        const license = this.getById(id);

        // Idempotent: already revoked or expired
        if (license.status === 'revoked' || license.status === 'expired') {
            return license;
        }

        const now = new Date().toISOString();
        this.db
            .prepare(
                'UPDATE licenses SET status = ?, revoked_at = ?, revoke_reason = ? WHERE id = ?',
            )
            .run('revoked', now, reason ?? null, id);

        return this.getById(id);
    }

    /**
     * Check if a license is valid and increment its usage counter.
     * Returns the updated license if valid, null if not valid.
     */
    checkAndIncrement(licenseId: string): License | null {
        this.expireOutdated();

        const row = this.db.prepare('SELECT * FROM licenses WHERE id = ?').get(licenseId) as
            | RawLicense
            | undefined;
        if (!row) return null;

        const license = this.toLicense(row);

        // Check status
        if (license.status !== 'active') return null;

        // Check max invocations
        if (
            license.max_invocations !== null &&
            license.invocations_used >= license.max_invocations
        ) {
            // Mark as expired due to usage limit
            this.db
                .prepare('UPDATE licenses SET status = ? WHERE id = ?')
                .run('expired', licenseId);
            return null;
        }

        // Increment usage
        this.db
            .prepare('UPDATE licenses SET invocations_used = invocations_used + 1 WHERE id = ?')
            .run(licenseId);

        return this.getById(licenseId);
    }

    /**
     * Check if a specific grantee has an active license for a skill.
     */
    hasActiveLicense(skillId: string, granteeAgentId: string): License | null {
        this.expireOutdated();
        const row = this.db
            .prepare(
                'SELECT * FROM licenses WHERE skill_id = ? AND grantee_agent_id = ? AND status = ?',
            )
            .get(skillId, granteeAgentId, 'active') as RawLicense | undefined;
        return row ? this.toLicense(row) : null;
    }

    /**
     * Mark all past-expiry licenses as 'expired'.
     */
    expireOutdated(): void {
        const now = new Date().toISOString();
        this.db
            .prepare(
                'UPDATE licenses SET status = ? WHERE status = ? AND expires_at <= ?',
            )
            .run('expired', 'active', now);
    }

    private toLicense(raw: RawLicense): License {
        return { ...raw };
    }
}

interface RawLicense {
    id: string;
    skill_id: string;
    grantee_agent_id: string;
    duration_days: number;
    max_invocations: number | null;
    invocations_used: number;
    note: string | null;
    status: LicenseStatus;
    granted_at: string;
    expires_at: string;
    revoked_at: string | null;
    revoke_reason: string | null;
}
