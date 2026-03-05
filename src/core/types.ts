// ============================================================
// ASP MCP Server — Core Type Definitions
// ============================================================

/** Protection level for skills */
export type ProtectionLevel = 1 | 2 | 3;

/** Skill status */
export type SkillStatus = 'active' | 'archived';

/** License status */
export type LicenseStatus = 'active' | 'expired' | 'revoked';

/** Audit action types */
export type AuditAction =
    | 'check_respond'
    | 'skill_invoked'
    | 'license_check'
    | 'license_granted'
    | 'license_revoked'
    | 'skill_declared'
    | 'skill_updated';

// ---- Database entity types ----

export interface Skill {
    id: string;
    name: string;
    description: string | null;
    protection_level: ProtectionLevel;
    tags: string[];  // stored as JSON in DB
    status: SkillStatus;
    created_at: string;  // ISO 8601
    updated_at: string;  // ISO 8601
}

export interface AuditLog {
    id: string;
    skill_id: string | null;
    caller_agent_id: string | null;
    action: AuditAction;
    request_summary: string | null;
    response_summary: string | null;
    fields_removed: string[];  // stored as JSON in DB
    protection_level_applied: ProtectionLevel | null;
    blocked: boolean;
    block_reason: string | null;
    original_length: number | null;
    filtered_length: number | null;
    created_at: string;
}

export interface License {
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

// ---- Filter types ----

export interface FilterRule {
    id: string;
    name: string;
    applies_to: ProtectionLevel[];
    type: 'pattern' | 'keyword' | 'structural';
    /** Regex pattern for 'pattern' type */
    pattern?: string;
    /** Keyword list for 'keyword' type */
    keywords?: string[];
    /** JSON field paths for 'structural' type */
    fields?: string[];
    action: 'remove' | 'redact' | 'summarize';
    replacement?: string;
}

export interface FilterResult {
    filtered_content: string;
    original_length: number;
    filtered_length: number;
    fields_removed: string[];
    protection_applied: ProtectionLevel;
}

// ---- Tool input types ----

export interface DeclareSkillInput {
    name: string;
    description?: string;
    protection_level: ProtectionLevel;
    tags?: string[];
}

export interface ListSkillsInput {
    protection_level?: ProtectionLevel;
}

export interface UpdateSkillInput {
    skill_id: string;
    name?: string;
    description?: string;
    protection_level?: ProtectionLevel;
}

export interface CheckBeforeRespondInput {
    content: string;
    skill_ids?: string[];
    caller_agent_id?: string;
}

export interface CheckBeforeRespondResult extends FilterResult {
    skills_matched: string[];
    audit_id: string;
}

export interface AuditReportInput {
    skill_id?: string;
    days?: number;
    caller_agent_id?: string;
}

export interface AuditReportResult {
    period: string;
    total_calls: number;
    unique_callers: number;
    blocked_calls: number;
    skills_summary: AuditSkillSummary[];
    recent_blocked: AuditBlockedEntry[];
}

export interface AuditSkillSummary {
    skill_id: string;
    skill_name: string;
    calls: number;
    blocked: number;
    top_callers: { agent_id: string; calls: number; blocked: number }[];
}

export interface AuditBlockedEntry {
    timestamp: string;
    caller: string;
    reason: string;
    skill: string;
}

export interface GrantLicenseInput {
    skill_id: string;
    grantee_agent_id: string;
    duration_days: number;
    max_invocations?: number;
    note?: string;
}

export interface RevokeLicenseInput {
    license_id: string;
    reason?: string;
}

export interface ListLicensesInput {
    skill_id?: string;
    include_expired?: boolean;
}

export interface ExportDataInput {
    include_audit_logs?: boolean;
    output_path?: string;
}

export interface ExportDataResult {
    skills: Skill[];
    licenses: License[];
    audit_logs?: AuditLog[];
    exported_at: string;
    output_path: string;
}

// ---- Config types ----

export interface ASPConfig {
    dataDir: string;
    dbPath: string;
    logLevel: 'debug' | 'info' | 'warn' | 'error';
    filterRulesPath: string;
}
