import type Database from 'better-sqlite3';
import type { AuditLog, AuditAction, ProtectionLevel } from '../core/types.js';
import { generateId } from '../utils/id.js';

export class AuditStore {
    private db: Database.Database;

    constructor(db: Database.Database) {
        this.db = db;
    }

    /**
     * Write an audit log entry.
     */
    log(entry: {
        skill_id?: string;
        caller_agent_id?: string;
        action: AuditAction;
        request_summary?: string;
        response_summary?: string;
        fields_removed?: string[];
        protection_level_applied?: ProtectionLevel;
        blocked?: boolean;
        block_reason?: string;
        original_length?: number;
        filtered_length?: number;
    }): AuditLog {
        const now = new Date().toISOString();
        const raw: RawAuditLog = {
            id: generateId('audit'),
            skill_id: entry.skill_id ?? null,
            caller_agent_id: entry.caller_agent_id ?? null,
            action: entry.action,
            request_summary: entry.request_summary ?? null,
            response_summary: entry.response_summary ?? null,
            fields_removed: JSON.stringify(entry.fields_removed ?? []),
            protection_level_applied: entry.protection_level_applied ?? null,
            blocked: entry.blocked ? 1 : 0,
            block_reason: entry.block_reason ?? null,
            original_length: entry.original_length ?? null,
            filtered_length: entry.filtered_length ?? null,
            created_at: now,
        };

        this.db
            .prepare(
                `INSERT INTO audit_logs
         (id, skill_id, caller_agent_id, action, request_summary, response_summary,
          fields_removed, protection_level_applied, blocked, block_reason,
          original_length, filtered_length, created_at)
         VALUES (@id, @skill_id, @caller_agent_id, @action, @request_summary, @response_summary,
                 @fields_removed, @protection_level_applied, @blocked, @block_reason,
                 @original_length, @filtered_length, @created_at)`,
            )
            .run(raw);

        return this.toAuditLog(raw);
    }

    /**
     * Query audit logs with filters.
     */
    query(filter?: {
        skill_id?: string;
        caller_agent_id?: string;
        days?: number;
        action?: AuditAction;
    }): AuditLog[] {
        let sql = 'SELECT * FROM audit_logs WHERE 1=1';
        const params: Record<string, unknown> = {};

        if (filter?.skill_id) {
            sql += ' AND skill_id = @skill_id';
            params.skill_id = filter.skill_id;
        }

        if (filter?.caller_agent_id) {
            sql += ' AND caller_agent_id = @caller_agent_id';
            params.caller_agent_id = filter.caller_agent_id;
        }

        if (filter?.days !== undefined) {
            const since = new Date();
            since.setDate(since.getDate() - filter.days);
            sql += ' AND created_at >= @since';
            params.since = since.toISOString();
        }

        if (filter?.action) {
            sql += ' AND action = @action';
            params.action = filter.action;
        }

        sql += ' ORDER BY created_at DESC';

        const rows = this.db.prepare(sql).all(params) as RawAuditLog[];
        return rows.map((r) => this.toAuditLog(r));
    }

    /**
     * Aggregate statistics for audit logs.
     */
    aggregate(filter?: {
        skill_id?: string;
        days?: number;
    }): {
        total_calls: number;
        unique_callers: number;
        blocked_calls: number;
        by_skill: {
            skill_id: string;
            calls: number;
            blocked: number;
            callers: { agent_id: string; calls: number; blocked: number }[];
        }[];
    } {
        let whereClause = ' WHERE action = \'check_respond\'';
        const params: Record<string, unknown> = {};

        if (filter?.skill_id) {
            whereClause += ' AND skill_id = @skill_id';
            params.skill_id = filter.skill_id;
        }

        if (filter?.days !== undefined) {
            const since = new Date();
            since.setDate(since.getDate() - filter.days);
            whereClause += ' AND created_at >= @since';
            params.since = since.toISOString();
        }

        // Total stats
        const totals = this.db
            .prepare(
                `SELECT
           COUNT(*) as total_calls,
           COUNT(DISTINCT caller_agent_id) as unique_callers,
           SUM(blocked) as blocked_calls
         FROM audit_logs ${whereClause}`,
            )
            .get(params) as { total_calls: number; unique_callers: number; blocked_calls: number };

        // Per-skill breakdown
        const skillRows = this.db
            .prepare(
                `SELECT
           skill_id,
           COUNT(*) as calls,
           SUM(blocked) as blocked
         FROM audit_logs ${whereClause} AND skill_id IS NOT NULL
         GROUP BY skill_id
         ORDER BY calls DESC`,
            )
            .all(params) as { skill_id: string; calls: number; blocked: number }[];

        const bySkill = skillRows.map((sr) => {
            const callerRows = this.db
                .prepare(
                    `SELECT
             caller_agent_id as agent_id,
             COUNT(*) as calls,
             SUM(blocked) as blocked
           FROM audit_logs ${whereClause} AND skill_id = @sid AND caller_agent_id IS NOT NULL
           GROUP BY caller_agent_id
           ORDER BY calls DESC
           LIMIT 10`,
                )
                .all({ ...params, sid: sr.skill_id }) as { agent_id: string; calls: number; blocked: number }[];

            return {
                skill_id: sr.skill_id,
                calls: sr.calls,
                blocked: sr.blocked ?? 0,
                callers: callerRows.map((c) => ({
                    agent_id: c.agent_id,
                    calls: c.calls,
                    blocked: c.blocked ?? 0,
                })),
            };
        });

        return {
            total_calls: totals.total_calls ?? 0,
            unique_callers: totals.unique_callers ?? 0,
            blocked_calls: totals.blocked_calls ?? 0,
            by_skill: bySkill,
        };
    }

    /**
     * Get recent blocked entries.
     */
    getRecentBlocked(limit: number = 10, filter?: { days?: number }): AuditLog[] {
        let sql = 'SELECT * FROM audit_logs WHERE blocked = 1';
        const params: Record<string, unknown> = {};

        if (filter?.days !== undefined) {
            const since = new Date();
            since.setDate(since.getDate() - filter.days);
            sql += ' AND created_at >= @since';
            params.since = since.toISOString();
        }

        sql += ' ORDER BY created_at DESC LIMIT @limit';
        params.limit = limit;

        const rows = this.db.prepare(sql).all(params) as RawAuditLog[];
        return rows.map((r) => this.toAuditLog(r));
    }

    private toAuditLog(raw: RawAuditLog): AuditLog {
        return {
            ...raw,
            fields_removed: JSON.parse(raw.fields_removed) as string[],
            blocked: raw.blocked === 1,
            protection_level_applied: raw.protection_level_applied as ProtectionLevel | null,
        };
    }
}

/** Raw row shape from SQLite */
interface RawAuditLog {
    id: string;
    skill_id: string | null;
    caller_agent_id: string | null;
    action: AuditAction;
    request_summary: string | null;
    response_summary: string | null;
    fields_removed: string; // JSON
    protection_level_applied: number | null;
    blocked: number; // 0 or 1
    block_reason: string | null;
    original_length: number | null;
    filtered_length: number | null;
    created_at: string;
}
