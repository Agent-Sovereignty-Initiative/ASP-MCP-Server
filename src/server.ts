import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
    ListResourcesRequestSchema,
    ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import type { ASPConfig } from './core/types.js';
import { ASPError } from './core/errors.js';
import { initDatabase, initMemoryDatabase } from './store/database.js';
import { SkillStore } from './store/skill-store.js';
import { AuditStore } from './store/audit-store.js';
import { LicenseStore } from './store/license-store.js';
import { FilterEngine } from './filter/engine.js';

// Tool definitions and handlers
import { declareSkillDefinition, handleDeclareSkill } from './tools/declare-skill.js';
import { listSkillsDefinition, handleListSkills } from './tools/list-skills.js';
import { updateSkillDefinition, handleUpdateSkill } from './tools/update-skill.js';
import { checkBeforeRespondDefinition, handleCheckBeforeRespond } from './tools/check-respond.js';
import { auditReportDefinition, handleAuditReport } from './tools/audit-report.js';
import { grantLicenseDefinition, handleGrantLicense } from './tools/grant-license.js';
import { revokeLicenseDefinition, handleRevokeLicense } from './tools/revoke-license.js';
import { listLicensesDefinition, handleListLicenses } from './tools/list-licenses.js';
import { exportDataDefinition, handleExportData } from './tools/export-data.js';

// Resource definitions and handlers
import { skillsResourceDefinition, handleSkillsResource } from './resources/skills.js';
import { auditSummaryResourceDefinition, handleAuditSummaryResource } from './resources/audit-summary.js';
import { licensesResourceDefinition, handleLicensesResource } from './resources/licenses.js';

export interface CreateServerOptions {
    config: ASPConfig;
    /** Use in-memory database (for testing) */
    inMemory?: boolean;
}

export function createServer(options: CreateServerOptions): {
    server: Server;
    db: ReturnType<typeof initDatabase>;
    skillStore: SkillStore;
    auditStore: AuditStore;
    licenseStore: LicenseStore;
    filterEngine: FilterEngine;
} {
    const { config, inMemory } = options;

    // Initialize database
    const db = inMemory ? initMemoryDatabase() : initDatabase(config.dbPath);

    // Initialize stores
    const skillStore = new SkillStore(db);
    const auditStore = new AuditStore(db);
    const licenseStore = new LicenseStore(db);

    // Initialize filter engine
    const filterEngine = new FilterEngine(config.filterRulesPath);

    // Create MCP Server
    const server = new Server(
        { name: 'asp-mcp-server', version: '0.1.0' },
        { capabilities: { tools: {}, resources: {} } },
    );

    // ---- Register Tools ----

    const allTools = [
        declareSkillDefinition,
        listSkillsDefinition,
        updateSkillDefinition,
        checkBeforeRespondDefinition,
        auditReportDefinition,
        grantLicenseDefinition,
        revokeLicenseDefinition,
        listLicensesDefinition,
        exportDataDefinition,
    ];

    server.setRequestHandler(ListToolsRequestSchema, async () => ({
        tools: allTools,
    }));

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;

        try {
            switch (name) {
                case 'asp_declare_skill':
                    return handleDeclareSkill(skillStore, auditStore, args as any);

                case 'asp_list_skills':
                    return handleListSkills(skillStore, args as any);

                case 'asp_update_skill':
                    return handleUpdateSkill(skillStore, auditStore, args as any);

                case 'asp_check_before_respond':
                    return handleCheckBeforeRespond(skillStore, auditStore, filterEngine, args as any);

                case 'asp_audit_report':
                    return handleAuditReport(skillStore, auditStore, args as any);

                case 'asp_grant_license':
                    return handleGrantLicense(skillStore, licenseStore, auditStore, args as any);

                case 'asp_revoke_license':
                    return handleRevokeLicense(licenseStore, auditStore, args as any);

                case 'asp_list_licenses':
                    return handleListLicenses(licenseStore, args as any);

                case 'asp_export_data':
                    return handleExportData(skillStore, auditStore, licenseStore, args as any);

                default:
                    return {
                        content: [{ type: 'text' as const, text: `未知工具: ${name}` }],
                        isError: true,
                    };
            }
        } catch (error) {
            if (error instanceof ASPError) {
                return {
                    content: [{ type: 'text' as const, text: JSON.stringify({ error: error.code, message: error.message }) }],
                    isError: true,
                };
            }
            const message = error instanceof Error ? error.message : String(error);
            return {
                content: [{ type: 'text' as const, text: JSON.stringify({ error: 'INTERNAL_ERROR', message }) }],
                isError: true,
            };
        }
    });

    // ---- Register Resources ----

    const allResources = [
        skillsResourceDefinition,
        auditSummaryResourceDefinition,
        licensesResourceDefinition,
    ];

    server.setRequestHandler(ListResourcesRequestSchema, async () => ({
        resources: allResources,
    }));

    server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
        const { uri } = request.params;

        switch (uri) {
            case 'asp://skills':
                return handleSkillsResource(skillStore);

            case 'asp://audit/summary':
                return handleAuditSummaryResource(auditStore);

            case 'asp://licenses/active':
                return handleLicensesResource(licenseStore);

            default:
                return {
                    contents: [
                        {
                            uri,
                            mimeType: 'text/plain',
                            text: `未知资源: ${uri}`,
                        },
                    ],
                };
        }
    });

    return { server, db, skillStore, auditStore, licenseStore, filterEngine };
}
